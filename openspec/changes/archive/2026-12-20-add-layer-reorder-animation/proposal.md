# Proposal

## Why

图层面板拖拽落位后，列表顺序瞬间跳变——被拖行从旧位置消失、其余行瞬间补位，缺乏因果动效，用户需要额外认知才能确认落点。加入 FLIP 重排动画（同列表换序平滑滑动 + 跨层移动旧列表淡出/新列表淡入）后，落位结果一目了然，且与现有 0.12–0.16s 动效节奏和 `prefers-reduced-motion` 兜底一致。

## What Changes

- 图层面板同列表拖拽落位后，播放 FLIP 重排动画：重渲染前缓存各行的 Y 坐标，重渲染后按行 id 配对，给每行施加反向 `translateY` 偏移再过渡归零，使所有行（含被拖行）平滑滑向新位置，无空位帧。
- 跨层移动（内容行 ↔ 背景条目）落位后播放跨列表动画：源列表中其余行 FLIP 补位、被拖行在源列表淡出，目标列表中被拖行淡入、其余行 FLIP 补位。
- 动画时长 0.15s、缓动 `ease`，遵循 DESIGN.md 动效区间；`prefers-reduced-motion: reduce` 时动画瞬时完成（JS 侧显式判断，不依赖仅 CSS 兜底）。
- 撤销/重做、页面切换、新增/删除页等其它 `renderAll` 路径**不**播放动画（避免撤销栈每次重绘都动）。
- 不新增运行时依赖，纯 CSS transform + 少量 JS，零构建语义不变。

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `editor-shell`：「图层列表拖拽换序」需求新增动画行为条款——同列表换序落位后播放 FLIP 重排动画、跨层移动落位后播放跨列表淡入淡出动画、时长与缓动约定、reduced-motion 瞬时完成、非拖拽路径不播放；并新增对应场景。

## Impact

- `js/ui.js`：`renderLayerPanel` 增加重渲染前 Y 缓存与重渲染后 FLIP 播放钩子；drop 处理里包裹 `moveLayerTo`/`moveBackgroundItemTo`/跨层移动调用以传入「本次为拖拽落位」标记。
- `style.css`：新增 `.layer-row` 的 FLIP 过渡类与跨列表淡入淡出关键帧/类；reduced-motion 兜底确认。
- 不受影响：模型纯逻辑、撤销语义、拖拽落点规则、`.dragging` 态、dev-checks 现有断言、构建脚本。
- 风险：FLIP 与全量 `innerHTML` 重渲染的时序衔接（重渲染前缓存、重渲染后播放）、跨层移动两列表 DOM 结构不同的配对、`.dragging` 半透明态与动画起始帧的衔接——均在 design.md 给出决策。