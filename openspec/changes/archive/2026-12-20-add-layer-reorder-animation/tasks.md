# Tasks

## 1. 动画基础与同列表 FLIP（js/ui.js + style.css）

- [x] 1.1 在 `style.css` 新增 `.layer-row.flip-play { transition: transform 0.15s ease; will-change: transform; }` 与跨列表淡入类 `.layer-row.fade-in { animation: layer-fade-in 0.15s ease; }`（`@keyframes layer-fade-in { from { opacity: 0; } to { opacity: 1; } }`）；确认全局 `prefers-reduced-motion` 兜底已覆盖（`style.css:1826`），无需额外媒体查询；浏览器 DevTools 核对两类样式生效
- [x] 1.2 在 `js/ui.js` 新增模块级 FLIP 工具：`captureLayerRowPositions()`（重渲染前遍历 `.layer-row`，按 `data-layer-id`/`data-bg-item` 记录 `rect.top` 到 Map）、`playFlipAnim(oldPos, opts)`（重渲染后按 id 配对计算 `delta = oldTop - newTop`，对 `delta !== 0` 的行施加内联 `transform: translateY(delta)` → `requestAnimationFrame` 强制 reflow → 加 `.flip-play` → 下一帧移除 transform 归零；`transitionend` 或 0.16s 定时清理类与内联 transform）；用 `matchMedia('(prefers-reduced-motion: reduce)').matches` 在播放前判断，命中则直接返回不跑动画
- [x] 1.3 新增重入清理：模块级 `activeFlipCleanup` 引用上一次未完成的清理函数，`playFlipAnim`/`captureLayerRowPositions` 入口处先调用它，保证快速连续拖拽时 transform 不叠加错乱；浏览器连续快速拖拽三行验证无错位残留

## 2. 动画触发标记与接入（js/ui.js）

- [x] 2.1 给 `renderLayerPanel` 增加可选动画参数或模块级标志 `pendingReorderAnim`（默认 null）；`renderAll` 调用 `renderLayerPanel()` 时不置位 → 撤销/切页/增删页/首次加载自然不播放；`renderLayerPanel` 内部在 `innerHTML` 重建**前**调用 `captureLayerRowPositions()`（若标志置位）、重建**后**调用 `playFlipAnim(...)`；验证 `renderAll` 常规路径（改属性、切页、撤销）不触发动画
- [x] 2.2 在 drop 处理（`js/ui.js:1010-1040`）成功落位路径上置位动画标志：同列表换序（`moveLayerTo`/`moveBackgroundItemTo`）标记为 `'same-list'`，跨层移动（`moveLayerToBackground`/`moveBackgroundItemToContent` 及带 anchor 的跨层）标记为 `'cross-layer'`；落回原位（`plan` 为 null / 顺序未变）不置位、不播放；验证拖回原位无动画且无撤销记录

## 3. 跨列表动画（js/ui.js + style.css）

- [x] 3.1 实现跨层分支：源列表中其余行 FLIP 补位（被拖行已不在源列表，不参与配对）；目标列表中被拖行加 `.fade-in` 淡入、其余行 FLIP 补位（位置未变则 delta≈0 自然静止）；两段并行播放总时长 0.15s；验证内容行拖入背景层、背景条目拖出到内容层两个方向均播放正确的淡入+补位
- [x] 3.2 确认跨层动画与 `.dragging` 态衔接：drop 里 `clearLayerDragState()` 先移除半透明，再采集 Y、再重渲染、再播放——被拖行动画起始帧不透明；浏览器走查跨层落位起始帧无半透明残留

## 4. 集成验证

- [x] 4.1 浏览器完整走查：同列表内容行换序（FLIP 平滑、无空位帧）→ 背景条目换序（FLIP）→ 内容行拖入背景层（跨列表淡入+补位）→ 背景条目拖出（跨列表）→ 拖回原位（无动画无撤销）→ 撤销/重做（无动画）→ 切页/增删页（无动画）→ 快速连续拖拽（无 transform 叠加错乱）
- [x] 4.2 `prefers-reduced-motion: reduce` 模拟下重复 4.1 的拖拽场景，确认动画瞬时完成、最终顺序与正常模式一致；`node --test scripts/checks/*.test.js` 全绿（模型逻辑未改，回归应不受影响）；`./build.sh` 构建成功且 dist 无动画相关报错
- [x] 4.3 `openspec validate add-layer-reorder-animation --strict` 通过

## Workflow follow-up

- 实施完成并验证后，按 `openspec-archive-change` 流程归档本变更（同步 delta 到主规格）