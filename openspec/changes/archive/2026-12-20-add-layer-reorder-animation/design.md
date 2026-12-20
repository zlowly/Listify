# Design

## Context

见 proposal.md「Why」。现状关键事实（已核实）：

- 落位链路：drop 事件 → `L.app.moveLayerTo` / `moveBackgroundItemTo` / `moveLayerToBackground` / `moveBackgroundItemToContent`（`js/ui.js:1010-1040`）→ 各方法内部 `pushUndo` + `model.moveItem` + `ui.renderAll()`。
- `ui.renderAll`（`js/ui.js:614`）同步调用 `ui.renderLayerPanel`，后者以 `layerPanel.innerHTML = rows.join('')` **全量重建**所有行——落位后无任何 DOM 复用，行节点全部销毁重建。
- 行已有稳定身份标识：内容行 `data-layer-id`、背景条目子行 `data-bg-item`（`data-layer-kind` 区分 element/bgItem/contentLayer/bgSet/bgGlobal）。
- 拖拽态：拖中原行带 `.dragging { opacity: 0.5 }`，drop 里先 `clearLayerDragState()` 再调移动方法。
- 动效约束：DESIGN.md 只允许 0.12–0.16s 淡入与位移；`style.css:1826` 已有全局 `prefers-reduced-motion` 把 `transition/animation-duration` 压到 0.01ms。
- 零构建硬约束：唯一运行时依赖是 vendored leafer，不得新增包；规格要求避开 newer-than-Baseline API（View Transitions 因此排除）。

## Goals / Non-Goals

**Goals:**
- 同列表换序落位后播放 FLIP 重排动画：各行（含被拖行）从原位置平滑滑向新位置，无空位帧。
- 跨层移动落位后播放跨列表动画：被拖行源列表淡出、目标列表淡入，两侧其余行各自补位。
- 时长 0.15s、缓动 ease；reduced-motion 时 JS 侧显式跳过动画逻辑（不依赖仅 CSS 兜底）。
- 仅拖拽落位触发；撤销/重做、页面切换、增删页等其它 `renderAll` 路径不播放。

**Non-Goals:**
- 不给撤销/重做、页面切换、增删页、首次加载、草稿恢复加动画。
- 不改拖拽落点规则、插入线、撤销语义、模型纯逻辑。
- 不引入动画库、View Transitions API 或任何新依赖。
- 不做画布（canvas）上元素的移动动画——只针对图层面板 DOM 列表。
- 不改编制 `.dragging` 拖拽中的视觉（半透明保持）。

## Decisions

1. **FLIP 而非保留旧节点**：`renderLayerPanel` 全量 `innerHTML` 重建，保留旧 DOM 跨重渲染需要行级 diff/复用，改造面大且脆弱。FLIP 只需「重渲染前缓存 Y、重渲染后按 id 配对加反向 transform 再过渡归零」，天然适配全量重建，不触碰渲染结构。备选「虚拟列表/行复用」被否：过度工程。

2. **动画触发标记而非全局钩子**：给 `renderLayerPanel`（或新的 `renderLayerPanelAnimated(mode)`）加一个可选参数/模块级标志 `pendingReorderAnim`，只在 drop 成功落位路径上置位。`renderAll` 默认不置位 → 撤销/切页/增删页自然不播放。备选「拦截所有 renderAll 判断是否换序」被否：会误伤其它重渲染。

3. **同列表 FLIP 配对键 = 行 id**：重渲染前遍历 `.layer-row`，按 `data-layer-id`（内容）/`data-bg-item`（背景）记录 `rect.top`；重渲染后对同 id 行计算 `delta = oldTop - newTop`，施加 `transform: translateY(delta)`（无过渡）→ 强制 reflow → 加 `.flip-play` 类（`transition: transform 0.15s ease`）→ 下一帧移除 transform 归零。动画结束（`transitionend` 或定时 0.16s）清理类与内联 transform。

4. **跨层移动 = 源列表 FLIP + 被拖行淡出 + 目标列表淡入 + 目标列表 FLIP**：跨层时被拖行的 id 在源列表消失、在目标列表出现，无法用同列表 FLIP 配对。拆两段：
   - 源列表：其余行做 FLIP 补位；被拖行不参与（它已不在源列表）。
   - 目标列表：被拖行以 `.fade-in`（opacity 0→1，0.15s）出现；其余行 FLIP 补位（它们位置未变则 delta≈0，自然静止）。
   - 视觉时序：两段并行播放（源补位 + 目标淡入同时），总时长仍 0.15s，符合「跨列表动画」语义。
   - 备选「纯淡出+淡入无补位」被否：其余行瞬间跳变会突兀。

5. **`.dragging` 与动画起始帧衔接**：drop 里 `clearLayerDragState()` 已先移除 `.dragging`（opacity 回到 1），再触发移动方法 → 重渲染 → FLIP。被拖行动画起始帧不透明，无半透明残留。需验证：FLIP 缓存 Y 应在 `clearLayerDragState` 之后、`innerHTML` 重建之前采集。

6. **reduced-motion 双保险**：JS 侧在播放前 `matchMedia('(prefers-reduced-motion: reduce)').matches` 判断，命中则直接 `renderAll` 不跑 FLIP/fade 逻辑；CSS 全局兜底作为第二层。避免 reduced-motion 下白跑缓存/配对/定时器。

7. **被拖行自身也参与 FLIP（同列表）**：同列表换序时被拖行 id 在新旧列表都存在，正常参与 FLIP——它从旧位置滑到新位置，正是用户要的「被移动层在腾出的空间上出现」的平滑版（无空位帧）。不单独做「消失→出现」三段式（会产生列表塌缩感，探索阶段已排除）。

8. **动画期间禁止重入**：FLIP 播放期间（~0.15s）若再次触发 `renderAll`（如快速连续拖拽），先清理上一次未完成的动画类与 transform 再开始新的，避免 transform 叠加错乱。用模块级 `activeFlipCleanup` 函数引用保证可重入清理。

## Risks / Trade-offs

- [FLIP 与 innerHTML 重渲染时序] → 缓存 Y 必须在重建前、配对在重建后；用 `requestAnimationFrame` 保证「施加反向 transform → reflow → 加过渡」三步在同一帧内不被浏览器合并优化掉。
- [跨层两列表 DOM 结构不同] → 不强行跨列表配对，改用「源 FLIP + 目标淡入 + 目标 FLIP」分段（决策 4），回避结构差异。
- [.dragging 半透明残留] → `clearLayerDragState` 先行（决策 5），浏览器走查确认起始帧不透明。
- [reduced-motion 白跑逻辑] → JS 显式判断跳过（决策 6）。
- [快速连续拖拽 transform 叠加] → 重入清理（决策 8）。
- [动画与画布重绘竞争] → 图层面板动画纯 CSS transform，不阻塞 canvas redraw；`renderAll` 内 `L.app.redraw()` 照常执行，互不干扰。
- [撤销动画噪音] → 明确 Non-Goal，撤销不播放（规格场景「非拖拽重渲染不播放动画」约束）。

## Migration Plan

单次提交：`js/ui.js` + `style.css` + openspec 变更目录。回滚 = revert（无数据/存储/schema 变化）。无灰度需求（纯前端动效，reduced-motion 自动兜底）。