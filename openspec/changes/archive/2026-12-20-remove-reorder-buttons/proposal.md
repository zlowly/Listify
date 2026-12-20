# Proposal

## Why

图层面板行内上移/下移箭头与属性面板「上移一层/下移一层」按钮和图层面板拖拽完全冗余——拖拽已覆盖同列表任意位置换序与跨层移动。项目主力输入是鼠标+键盘，无鼠标时大量操作本就无法进行，箭头作为「键盘/触屏兜底路径」的价值归零；而其边界禁用状态渲染、事件绑定、规格条款与测试断言构成纯维护成本。删除冗余入口、只保留拖拽一条换序路径，同步清理随之失效的死代码。

## What Changes

- 移除图层面板内容行与背景条目子行的行内上移/下移图标按钮（`data-layer-move` / `data-bg-move`）及其事件绑定。
- 移除属性面板背景图动作分组中的「上移一层/下移一层」按钮（`prop-bg-move-up` / `prop-bg-move-down`）及其绑定；同分组的「替换图片」「删除图片」保留。
- 删除仅被上述按钮使用的死代码：`app.moveLayer`、`app-backgrounds.moveBackgroundItem`、`moveBackgroundImage` 包装（已无调用方）、`model.planStepMove`，以及对应的导出与 Node 测试断言。
- 换序唯一路径 = 图层面板拖拽（同列表插入线 + 跨层落点，行为与撤销语义完全不变）。
- **BREAKING**（仅 API 表面）：`L.app.moveLayer` / `L.app.moveBackgroundItem` 从导出表面移除；项目为零构建单页应用，无外部消费者。

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `editor-shell`：「左侧歌单素材栏」删除背景图片子行上移/下移图标按钮条款与对应场景；「可操作行的原生语义」删除行内动作按钮兄弟节点条款及「图标按钮有名称」「动作按钮不触发拖动」场景（图标按钮可访问名称的通用要求保留）；「图层列表拖拽换序」将「键盘与触屏用户的换序路径是行内上移/下移按钮」改为 MUST NOT 提供行内换序按钮，换序仅由拖拽承载。
- `background-layer`：「背景图片编辑」中条目顺序的三处发起入口（属性面板按钮、图层子行按钮、拖拽）收敛为仅图层面板拖拽；「背景文字条目」通用行为列表删除「上移/下移换序」；删除「从图层子行换序」「换序边界」场景，「调整图片顺序」等入口无关表述改为拖拽措辞。

## Impact

- `js/ui.js`：图层行渲染（删除 row-actions 按钮段）与两处事件绑定块。
- `js/ui-property-panel.js`：背景图动作分组两个按钮及绑定。
- `js/app.js` / `js/app-backgrounds.js`：删除 `moveLayer`、`moveBackgroundItem`、`moveBackgroundImage` 及导出项。
- `js/model.js`：删除 `planStepMove` 及导出。
- `scripts/checks/model.test.js`：删除 `planStepMove` 测试与相关断言行。
- `js/dev-checks.js`：现有「图层拖拽与跨层按钮移除一致」检查扩展为同时断言 `[data-layer-move]`、`[data-bg-move]`、`#prop-bg-move-up/down` 不存在（防回归）。
- 不受影响：拖拽换序/跨层逻辑（`layerDropTargetId`、`moveLayerTo` 等意图方法）、撤销语义、`.row-actions`/`.icon-btn` 样式（全局背景行 `→` 指示与属性面板其它图标按钮仍在使用）、歌单分类区块的拖拽限制规则。