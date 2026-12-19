# Design

## Context

数据模型上两层是两个独立列表：内容层 `page.elements[]`（`type: image|text|shape`，自由图片为固定矩形 + 变换），背景层 `page.background.items[]`（`kind: image|shape|text`，图片带 `original|fill-width|fill-height|cover|none` 适配模式）。z 序由数组下标决定（下标 0 最底）。

图层面板已有按 `layerDrag = { kind, id }` 的 HTML5 拖拽：`layerDropTargetId`（js/ui.js）刻意要求 `row.kind === drag.kind`，跨列表与分组头行一律拒绝落点。动作入口走 `L.app.moveLayerTo` / `moveBackgroundItemTo`（js/app.js），符合「UI 不直接改模型」。覆盖判定已有纯逻辑 `model.canEditPageBackground` / `model.insertTarget`（js/model.js，Node 可测）。

约束（AGENTS.md）：零构建、经典 `<script defer>`、`snap.js` 式纯逻辑分层、旧项目文件保持合法、仅歌单导出跳过背景层。

## Goals / Non-Goals

**Goals:**

- 跨层拖拽 + 行内按钮两条路径，行为与撤销语义一致。
- 转换逻辑为 model 层纯函数，进 `scripts/checks/` Node 回归。
- 被覆盖页拦截复用 `canEditPageBackground`，不新增判定分支。

**Non-Goals:**

- 不改数据格式、不升 schema 版本（跨层只是会话内编辑操作，两个列表结构不变）。
- 不做画布侧跨层拖拽（拖入背景区域）、不调整画布命中规则（背景仍不可画布直选）。
- 不做歌单分类区块的任何跨层能力。

## Decisions

1. **跨层落点 = 对侧分组头行高亮，不用插入线。** 分组头行无序位语义，插入线无法表达「进入列表顶层」；组头行高亮（复用 `.drop-before/.drop-after` 同级的视觉通道，新增 `.drop-into`）更直接。背景条目子行、内容行继续拒绝跨列表落点，避免「拖到某行上方到底进哪一层」的歧义。

2. **转换函数放 model.js，成对纯函数。** `elementToBackgroundItem(element, page)` / `backgroundItemToElement(item, page)`：保留原 `id` 与选中态；返回 `{ ok, value | reason }`，`reason` 供覆盖页拦截复用为提示文案。备选方案是放 ui/app 层做字段拷贝——放弃，因为转换规则含几何换算，必须可 Node 回归。

3. **图片适配映射：`none` ↔ 固定矩形；其余 fit 固化为等价矩形。**
   - 背景条目 → 内容：`none` 直接取其页面坐标矩形与旋转；`original/fill-width/fill-height/cover` 在当前页面尺寸下计算出实际呈现矩形（宽高 + 位置），固化为自由图片的固定矩形。效果字段（opacity/blur/brightness/hue/fade）同名字段直拷。
   - 内容 → 背景条目：统一转 `none` 自定义矩形（取元素矩形 + 旋转），`keepRatio` 保留在值里。**不**尝试猜测合适的响应式 fit 模式——猜测必然改变视觉，违反 spec 的「当前呈现不变」。

4. **图形与文字字段直拷。** 两层条目结构本就同构（`shape.js` 的形状字段、文字样式字段共用），转换只改容器与 id 前缀语义，字段原样保留。

5. **覆盖页拦截在意图方法入口一次完成。** `moveLayerToBackground` / `moveBackgroundItemToContent` 先查 `canEditPageBackground`，失败则 `ui.toast` 提示并返回 false，不 `pushUndo`。不把拦截散到 dragenter/drop 两处——落点高亮仍会显示（保持拖拽反馈简单），拦截只发生在提交时。

6. **键盘路径 = 行内跨层图标按钮。** 与既有 `[data-layer-move]` / `[data-bg-move]` 按钮同区，新增 `data-cross-move="to-background|to-content"`；歌单区块行不渲染。备选「属性面板加按钮」放弃：图层面板是换序操作的既有归属地，同一处出现才符合心智模型。

7. **歌单区块判定。** 内容层元素中的歌单分类区块类型（playlist block）在 ui.js 渲染行时不加 `draggable`、不渲染跨层按钮；以元素类型白名单（image/text/shape）作为拖拽来源判定，而非黑名单。

## Risks / Trade-offs

- [fit 固化改变响应行为：cover/占满条目转入内容层后页面缩放不再重排] → spec 已明示「固化为等价矩形」；图层行 toast 一次性提示「已固定为当前大小」，不做更多引导。
- [背景裁切语义差异让用户意外：越界元素入背景层后被裁] → spec 的「裁切随层生效」场景；toast 提示随移动一并出现。
- [拖拽高亮通道与既有插入线样式冲突] → `.drop-into` 为独立类名，`clearLayerDropCues` 一并清理，防止残留高亮。
- [撤销合并语义] → 跨层 + 置顶是一次数据变更，单条 `pushUndo('移动图层到背景层' / '移出背景层')`，不做合并。
- [组头行现有行为是选中整层（内容层头）/背景集（背景组头）] → drop 事件 stopPropagation，点击选中路径不变。

## Migration Plan

纯增量特性，无数据迁移。回滚 = 还原 ui.js/app.js/model.js 的对应改动，旧草稿天然兼容。转换函数入库 `scripts/checks/`（`model` 纯逻辑，无 canvas/DOM）。

## Open Questions

（无）
