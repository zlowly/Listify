# Design

## Context

见 proposal.md 的 Why。当前吸附体系：`js/snap.js` 是纯几何模块（阈值、优先级、choose、宽度换算），不依赖 DOM；`js/app-interactions.js` 负责候选线收集、参考线绘制与模型写入；`js/app-chrome.js` 负责交互层绘制（页边距虚线 `drawMarginGuides`、对齐参考线 `drawSnapGuides`）。分类块吸附通过 `attachSnap` 挂载，`buildSnapContext` 收集目标集；自由文字/图片/图形当前不走吸附路径。工具条已有两个分裂按钮（图片、图形）共用 `tool-split` / `tool-flyout` 结构与 `ui.js` 的 `bindFlyout` 机制，图标随子工具状态变化（11-27 变更）。

约束（来自 AGENTS.md）：零构建、经典 `<script>` 标签、UI 不直接改模型、吸附几何保持纯模块可被 Node 回归装载、`js/snap.js` 不依赖 DOM/canvas/layout/render。

## Goals / Non-Goals

**Goals:**
- 引入会话内辅助线档位状态（无/低/中），默认低档。
- 无档短路全部吸附与常驻辅助线显示；低/中档保留现有目标集，中档增加中线常驻显示。
- 自由文字移动接入与分类块一致的吸附规则。
- 工具条最底部新增辅助线分裂按钮，复用现有分裂按钮机制。

**Non-Goals:**
- 不持久化档位（不写 localStorage、不写项目 JSON、不跨会话记忆）。
- 不改动自由图片/图形的吸附（维持不吸附）。
- 不改动 `js/snap.js` 纯几何算法（阈值/优先级/choose 逻辑不变）。
- 不新增可吸附目标类型（如吸附到自由图片边线）。
- 不改动导出 PNG 语义（辅助线一律不导出，沿用既有规则）。

## Decisions

### D1. 档位状态放在 `app.js` 的 state，会话内内存

档位是视图偏好而非项目数据，与 `shapeTool` 状态同级。在 `state` 增加 `guideDensity: 'low'`（取值 `'none' | 'low' | 'medium'`）与 `guideDensityPrev: 'low'`（记录主按钮"恢复上次非无档"用）。不引入新存储机制——与 11-27 变更"来源记忆仅会话内存"的既定口径一致。

备选：写 localStorage 跨会话记忆。否决：用户明确选择"会话内即可"，且项目无 UI 偏好持久化先例，避免引入新存储键。

### D2. 目标集裁剪在 `buildSnapContext` 内按档位分支

`buildSnapContext(page, element, options)` 增加档位参数（或读 state）。无档：直接返回空目标集（`targets = { x: [], y: [], divider: [] }`）且 `movingTables: []`，使 `applyMoveSnap` / `applyWidthSnap` / `dividerDrag` 自然短路（choose 对空目标返回 null）。低/中档：保持现有完整目标集不变。中线目标（`size.width/2`、`size.height/2`）在低/中档均已存在，无需增删——中档只是"把线画出来"，吸附集不变。

这样 `snap.js` 完全不用动，档位逻辑集中在 interactions 层。

备选：在 `snap.choose` 内加档位开关。否决：破坏纯模块职责，且档位是"收集哪些候选线"而非"如何选线"的问题。

### D3. 自由文字吸附：放行 `text` 类型 + 专属锚点

`attachSnap(drag, page, element, options)` 当前 `element.type !== 'category'` 直接返回。改为放行 `text`。`buildSnapContext` 对 text 元素：目标集与分类块一致（页面级 + 其它分类块/表格/分隔线），但 `movingTables` 为空（文字无表格）。

`applyMoveSnap` 的锚点构造当前依赖 `drag.startBounds` 与 `context.movingTables`。对 text：x 轴锚点 = 左/水平中线/右（`rawX`、`rawX + w/2`、`rawX + w`），y 轴锚点 = 上/垂直中线/下。文字高度自适应，`start.height` 取 `renderer.elementBounds` 返回的实际高度，中线与下边随之计算。表格锚点分支（`context.movingTables.forEach`）对 text 自然为空，无需特判。

改宽吸附（`applyWidthSnap`）对 text 暂不接入——用户只要求"拖拉时"的边线与中线吸附，文字改宽是单维度且无表格联动，保持现状（不吸附）以降低风险。若后续需要可单独追加。

### D4. 常驻中线画在 `drawChrome`，与页边距虚线同层同风格

`app-chrome.js` 的 `drawChrome(page)` 当前无条件调 `drawMarginGuides(ctx, rect)`。改为按档位：
- 无档：跳过 `drawMarginGuides`（含虚线与手柄）。
- 低档：`drawMarginGuides` 照旧。
- 中档：`drawMarginGuides` + 新增 `drawCenterGuides(ctx, rect)`（水平/垂直中线，蓝色虚线，与页边距虚线同 `rgba(37,99,235,0.48)` + `[5,5]` 风格，但画在内容区中心而非边距位置）。

中线坐标：水平中线 `y = rect.y + (pageSize.height/2)*scale`，垂直中线 `x = rect.x + (pageSize.width/2)*scale`。不画手柄（中线不可拖动调整，仅参考）。

备选：中线的吸附参考线用实线区分。否决：常驻中线是"静态参考"而非"吸附结果"，用虚线与页边距线统一为"静态辅助线"语汇；吸附时的实线参考线（`drawSnapGuides`）保持不变，两者语义不同。

### D5. 辅助线按钮复用 `tool-split` / `bindFlyout`

`index.html` 在缩放组（`canvas-zoom-controls`）之后新增一个 `tool-split[data-split="guide"]`：主按钮 `btn-guide-toggle` + 箭头 `btn-guide-more` + `tool-flyout` 菜单（三项 `menuitemradio`：无/低/中）。`ui.js` 新增 `initGuideMenu()`，复用 `bindFlyout`，`sync` 回调按当前档位设置 `aria-checked` 与主按钮图标/`aria-label`/浮动提示。图标克隆机制参考 11-27 的 `toolIconCache`（从菜单 glyph 克隆主按钮图标）。

主按钮点击 = 快速开关（无↔上次非无档）；箭头 = 打开菜单选档。两入口共用 `setGuideDensity(value)` 动作（在 `app.js` 抽出），保证状态双向同步。图标三态：关闭态（无档）、页边距示意（低）、页边距+中线示意（中）。

### D6. 撤销与取整沿用既有规则

档位切换不产生撤销记录（非元素操作）。自由文字吸附后的坐标取整沿用 `drag.element.x = Math.round(x)` 既有路径；一次拖动一条撤销由 `actions.pushUndo('移动元素')` 在 pointerdown 时已记录，吸附不额外增加。方向键微调本就不吸附，不变。

## Risks / Trade-offs

- [自由文字吸附可能干扰双击编辑] → 双击编辑走 `type === 'text'` 的 dblclick 分支，与 pointermove 吸附路径分离；吸附只在拖动（pointerdown+move）时生效，单击/双击不触发。实现时验证双击命中不被吸附位移干扰。
- [无档隐藏页边距手柄可能让用户找不到改边距入口] → 规格已明确"属性面板数值输入仍可用"；浮动提示/帮助文案可提示。风险低，属性面板入口始终存在。
- [中档中线与页边距虚线视觉混淆] → 两者同为蓝色虚线但位置不同（边距 vs 中心）；若混淆可在实现时微调中线透明度或虚实比例，属样式微调不改语义。
- [档位状态在 `app.js` 但 `app-chrome.js` / `app-interactions.js` 都需读取] → 三者共享 `appCtx.state`，无跨模块耦合新增；保持单向依赖（interactions/chrome → state）。
- [自由文字高度自适应导致下边锚点随内容变化] → 拖动时高度不变（内容未改），`start.height` 为拖动起始实际高度，锚点稳定；松手后高度不变。无风险。

## Migration Plan

纯增量功能，无数据迁移。默认低档 = 现状行为，现有用户无感知直到主动切换档位。回滚：删除新增按钮 DOM 与 state 字段即可恢复原状，`buildSnapContext` 去掉档位分支即回到无条件全目标集。

## Open Questions

（无——所有影响规格/方案/任务拆解的决策已在探索阶段与用户确认：密度管辖范围、术语、显示形态、持久化、按钮形态均已定。）