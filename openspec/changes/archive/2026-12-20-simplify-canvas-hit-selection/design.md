# Design

## Context

见 proposal.md「Why」。现状关键事实（已核实）：

- 画布点击判定在 `onPointerDown`（`js/app-interactions.js:525-798`），顺序为：页面尺寸手柄 → 元素/背景手柄 → 表格分隔线 → 已选中内容元素优先拖动 → **已选中背景条目优先拖动（:701-727）** → `hitTest` 内容层（:729）→ **`if (actions.editingBackground())` 才试 `hitTestBackground`（:750-781）** → 页边距 → `selectPage()`（:797）。
- `editingBackground()`（`js/app.js:210-215`）要求选中类型为 background/backgroundItem/backgroundImage **且** `canEditPageBackground`——所以未选中任何背景时该分支永不进入，第一次点击背景区域直落 `selectPage()`。
- `renderer.hitTestBackground`（`js/render.js:1049-1098`）**首行即** `if (!model.canEditPageBackground(project, page) return null)`——覆盖页只读已由命中函数自身保证。
- `canEditPageBackground = !!page && !!page.background && !isBackgroundCovered(...)`（`js/model.js:728-730`）。
- `ensureCustomBackgroundImage(image)`（`js/app.js:1405-1414`）把任意 fit 烘焙成 `fit:'none'` + 当前呈现矩形；现有调用点共 4 处：`app-interactions.js:566`（旋转手柄）、`:592`（缩放手柄）、`:705`（已选中条目拖动）、`:754`（背景模式内命中拖动）。
- `Escape → selectPage()` 已实现（`js/ui.js:383-385`）。
- 规格 `page-editor`「背景层与内容层」现有条款：「正常内容编辑时点击画布空白处 MUST NOT 选中背景；选中背景或背景条目后 SHALL 进入背景编辑状态」，场景「背景不可直接选中」。

## Goals / Non-Goals

**Goals:**
- 背景条目命中去掉「背景编辑状态」前置：可编辑背景的页面上，点中可见区域即选中并进入背景编辑。
- 点选与改数据分离：单击选中不固化 fit，仅真正拖动/缩放时固化。
- 保持既有优先级不变：内容命中 > 背景命中；已选中背景条目在其可见范围内 > 内容命中。
- 覆盖页背景保持只读（不写新代码，依赖 `hitTestBackground` 自身门槛）。

**Non-Goals:**
- 不取消「背景编辑状态」概念（手柄显示、方向键微调、属性面板切换仍以选中类型为判据，全部不动）。
- 不改 `hitTestBackground` / `hitTest` 的几何命中实现。
- 不改图层面板选择路径、跨层移动拦截规则、撤销语义。
- 不为「点空白取消选择」新增替代入口（Escape 已是正路，已确认接受 `cover` 铺满图下空白难点）。
- 不动被覆盖页的只读语义（已确认保持）。

## Decisions

1. **放宽分支门槛而非重排判定顺序**：把 `:750` 的 `if (actions.editingBackground())` 改为 `if (model.canEditPageBackground(state.project, page))`（或等价的 `appCtx.actions.canEditPageBackground(page)`）。分支位置不变——仍在内容 `hitTest` 之后，因此「内容命中优先于背景」自动成立；`:701` 的「已选中条目优先」分支仍在其前，也自动成立。备选「把背景命中提到内容命中之前」被否：会破坏背景层恒在内容层之下的 z 序语义，且让内容元素点不中。

2. **覆盖页只读零成本保留**：`hitTestBackground` 首行的 `canEditPageBackground` 判断已在，放宽外层门槛不会让覆盖页可命中——`hitTestBackground` 直接返回 null，随后仍走 `selectPage()`。无需额外代码，规格用场景「覆盖页背景仍只读」显式固化该预期。

3. **fit 固化时机后移（B1）——只在 drag 真正产生时**：把 `ensureCustomBackgroundImage` 从「命中即调用」移到「指针确实移动后」。实现取最小侵入方案：在 `:754` 与 `:705` 两条背景移动路径中，**保留** `surface.drag` 的创建与 `beginPointer`，但把 `ensureCustomBackgroundImage(item)` 改为记在 `surface.drag.pendingFixFit = item`（或等价字段），由 `onPointerMove` 在首次判定「确实移动」（复用既有 `> 6px` 阈值语义，与画布 `shape-draw` 的 `moved` 判定一致）时才调用 `ensureCustomBackgroundImage` 并清标志。手柄路径（`:566` 旋转、`:592` 缩放）**保持原样立即固化**——手柄操作本身就是明确的改数据意图，不存在「误点」问题。备选「全部延后到手柄路径」被否：旋转/缩放手柄没有误点风险，延后只增加状态机复杂度。

4. **单击选中不进入拖动**：`:754` 分支现在同时做「选中 + 建立 drag」。改后仍是「选中 + 建立 drag（但未固化 fit）」——**单次点击（无移动）不产生位移、不产生撤销记录**，因为 `pushUndo` 在 `:775` 调用。这带来一个必须处理的细节：**`pushUndo` 也需延后到确实移动时**，否则「点一下背景图」会压入一条空撤销记录。决策：把 `:775` 的 `pushUndo` 与 `ensureCustomBackgroundImage` 一并延后到 `onPointerMove` 首次确认移动；`:701` 的已选中条目路径同理。备选「保留 pushUndo 即时调用」被否：违反「点选不改数据」，且污染撤销栈。

5. **`beginPointer` 与 pointer capture 保持即时**：`beginPointer`（设置 `setPointerCapture`、冻结模糊缓存）在 pointerdown 时调用无害——它只是登记拖拽意图与捕获指针，不写项目数据。保持即时可确保「按下即拖」的手感不丢，也避免 capture 时序问题。

6. **规格措辞用 SHALL/MUST 固化三条边界**：内容命中优先、已选中条目优先、覆盖页只读；并把旧场景「背景不可直接选中」改写为「覆盖页或空白处不选中背景，可编辑页的条目可见区按新规则选中」，避免归档时场景丢失。

## Risks / Trade-offs

- [`cover` 铺满背景图使「点空白取消选择」几乎不可达] → 已确认接受（A1）；Escape 兜底，规格场景「铺满背景图下 Escape 取消选择」固化预期。
- [延后 `pushUndo` 后「按下未移动就松手」不留记录，但若移动了 1px 才固化，撤销点位置可能与预期差一帧] → `onPointerMove` 首次确认移动时统一压栈，此时元素坐标仍是起点坐标，撤销语义与现状一致。
- [`ensureCustomBackgroundImage` 延后到移动时，若移动过程中页面尺寸变化，烘焙的矩形基于变化后的 pageSize] → 极端边界；实现时在固化前用**拖拽开始时**的 pageSize 快照或在 `ensureCustomBackgroundImage` 内取当前值（与现状一致），不额外处理。
- [忘记覆盖某条固化路径导致响应式图拖不动] → tasks 中显式列出 4 个调用点的处置（2 处延后、2 处保持），并要求浏览器验证「cover 图可直接拖动且拖动后 fit 变 none」。
- [放宽门槛后，背景图形/文字也被一次点中——与图片行为一致，但用户可能误选] → 这是「所见即所得」的预期结果；已选中条目优先分支保证误选后可立即改选内容元素。
- [dev-checks 无画布命中断言，回归靠手工] → tasks 要求浏览器走查覆盖页只读、内容优先、已选中优先三条边界。

## Migration Plan

单次提交：`js/app-interactions.js`（+ 可能的 `js/app.js` 小改）+ openspec 变更目录。回滚 = revert（无数据/存储/schema 变化；已固化为 `none` 的 fit 不回退，与现状一致）。无灰度需求。