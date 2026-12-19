# Design

## Context

见 `proposal.md`。现状的跨层落点判定在 `js/ui.js` 的 `layerDropTargetId(row, drag)`：只有内容行拖到 `bgSet`（背景层组头行）和背景条目拖到 `contentLayer`（内容层组头行）返回 `{ type: 'layer', layer }`，随后分别调用 `L.app.moveLayerToBackground(id)` / `L.app.moveBackgroundItemToContent(itemId)`，两者都固定追加到列表末尾（显示序最上层）。同列表换序使用 `model.planDisplayMove` + `model.moveItem`，显示序与模型序相反（模型下标 0 = 最底层）。

## Goals / Non-Goals

**Goals:**
- 跨层落点可通过任意目标行的上半/下半插入，与同列表换序使用同一套插入线指示。
- 分组头行仍作为「放到该列表最上层」的跨层落点（空列表时唯一落点）。
- 分类块行可发起同列表拖拽换序，但任何入口都不能进入背景层。
- 删除行内 `data-cross-move` 按钮及对应事件处理与 dev-checks 断言。
- 背景文字在画布上可命中、显示选择框、拖动与改宽，几何由文字布局实时推导。

**Non-Goals:**
- 不改变跨层字段转换规则（`model.elementToBackgroundItem` / `backgroundItemToElement` 的语义保持不变）。
- 不引入新的键盘/触屏跨层入口；同列表上移/下移按钮保持原样。
- 不调整 `planDisplayMove` / `planStepMove` 对同列表的既有契约。

## Decisions

### 1. 落点解析统一返回 `{ layer }` 或 `{ id, placement, cross }`

扩展 `layerDropTargetId(row, drag)`：

- 组头行：`element` → `bgSet` 且不是分类块且当前页可编辑背景时返回 `{ type: 'layer', layer: 'background' }`；`bgItem` → `contentLayer` 返回 `{ type: 'layer', layer: 'content' }`。其余（同侧组头、被覆盖页跨层、分类块拖到 `bgSet`）返回 `null`。
- 行：`element` 行与 `element` 拖拽（含分类块）返回 `{ type: 'item', id, placement }`（同列表）；`bgItem` 行与 `bgItem` 拖拽同理。
- 跨列表行：`element`（非分类块）落到 `bgItem` 行、`bgItem` 落到 `element` 行，在双方都可编辑背景时返回 `{ type: 'item', id, placement, cross: true }`；被覆盖页或分类块跨向背景时返回 `null`。
- `placement` 仍由指针在目标行上半/下半决定；跨层与同列表共用插入线 CSS 类（`drop-before` / `drop-after`），组头行仍用 `drop-into` 高亮。

这样 dragover 只需按 `target.type` 切换插入线/高亮，drop 时按 `cross` 分流到同列表或跨层动作；分类块被拒绝时既无落点指示也不会进入数据层。

### 2. 跨层插入位置由目标列表的显示序换算

新增纯逻辑 `model.planDisplayInsert(list, targetId, placement)` 返回目标模型下标（`before` = 显示序在目标之上 = 模型下标 targetIndex + 1；`after` = targetIndex；列表为空或目标缺失返回 `null`）。理由：源对象不在目标列表里，无法复用 `planDisplayMove` 的 from/to 计划；单独用下标函数更小且可直接 Node 测试。

`app.js` 的 `moveLayerToBackground(id, anchor)` 与 `moveBackgroundItemToContent(itemId, anchor)` 增加可选 `anchor`（省略 = 追加列表末尾，即组头行行为）：

1. 用现有 `model.elementToBackgroundItem` / `model.backgroundItemToElement` 转换（保持分类块、被覆盖页拒绝）。
2. 从源列表移除；目标列表按 `planDisplayInsert(targetList, anchor.id, anchor.placement)` 得到插入下标并 splice 插入，缺省则 push。
3. 一次 `pushUndo`，选中新落位对象，`renderAll`，保留现有 toast 文案。

备选方案：复用 `planDisplayMove` 先把转换对象虚拟加入目标列表再移动——需要构造临时对象，抽象更绕，故选新增纯函数。

### 3. 分类块拖拽与按钮移除

- `js/ui.js` 渲染层：分类块行移除 `canCrossLayer` 对 `draggable` 的判断，所有内容行 `draggable="true"`；仅在跨层落点判定里用 `element.type === 'category'` 拒绝进入背景侧（包括 `bgSet` 组头行）。`aria-label` 文案改为表达“拖动可调整层级”。
- 删除行内 `data-cross-move` 按钮渲染和 `querySelectorAll('[data-cross-move]')` 绑定；`moveLayerToBackground` / `moveBackgroundItemToContent` 的公开动作保留（拖拽使用）。
- `js/dev-checks.js` 将跨层按钮断言替换为：内容行与背景条目行都不出现 `[data-cross-move]`，且分类块行 `draggable="true"`。

### 4. 背景文字几何统一由文字布局推导

现状 `layout.layoutText(item).height` 只在内容文字渲染与 `renderer.elementBounds` 中使用；背景文字的 `backgroundItemBounds`（`app.js`）、`renderer.hitTestBackground`、`app-chrome` 的选择框与 `handleAt` 都直接读 `item.height`，而文字条目从不保存 `height`，导致背景文字选中框不显示、无法命中拖动。设计：

- 在 `renderer` 暴露统一的 `backgroundItemBounds(item)`（或 `backgroundItemGeometry(item)`）：`kind === 'text'` 返回 `{ x, y, width, height: layout.layoutText(item).height }`，`kind === 'shape'` 与图片沿用现有逻辑；`app.backgroundItemBounds` 改为委托该函数，`hitTestBackground`、`drawBackgroundSelection`、`handleAt`、`resizeDrag` 均复用，避免三处各自推导。
- 背景文字不写入/不读取持久化的 `height`（旧数据里的 `height` 忽略），属性面板提示“高度随文字自动增长”保持不变。
- 背景文字手柄与内容自由文字一致：仅左/右宽度手柄（`w`/`e`），不画旋转手柄；`resizeDrag` 背景分支对 `kind === 'text'` 走宽度专用分支（只改 `x`/`width`，上限同内容文字），撤销与提示文案用“背景文字”。
- 备选方案：跨层转换时把布局高度写入 `item.height`。会在文字/宽度/字体变化后变得过期，且与属性面板“高度随文字自动增长”的承诺冲突，不采用。

## Risks / Trade-offs

- [键盘/触屏失去跨层移动路径] → 已由用户确认接受：移除「跨层移动键盘路径」需求，键盘/触屏保留同列表上移/下移。
- [被覆盖页或分类块的拖动仍触发浏览器原生拖放光标] → 落点返回 `null`、不 `preventDefault`，且 drop 不被接受；模型侧转换入口保留拒绝作为兜底。
- [显示序换算方向写反导致插入位置错位] → 用 `planDisplayInsert` 纯函数配 Node 用例覆盖 `before`/`after`、空列表与首尾行。
- [旧规格/检查脚本引用跨层按钮] → proposal 已列出需同步的规格与 `dev-checks` 更新任务。
- [背景文字遇到已保存的旧 `height` 字段或未布局缓存] → 统一几何函数始终以 `layoutText(item).height` 为准；`layoutText` 自带按内容签名缓存的失效逻辑，内容/宽度/字号变化后自动重算。
