# Tasks

## 1. 背景命中门槛放宽（js/app-interactions.js）

- [x] 1.1 把 `onPointerDown` 背景命中分支的门槛从 `actions.editingBackground()`（约 `:750`）改为页面可编辑背景（`model.canEditPageBackground(state.project, page)` 或等价的 `appCtx.actions.canEditPageBackground(page)`）；分支位置保持不变（仍在内容 `hitTest` 之后、页边距之前），确认「内容命中优先」与「已选中条目优先」两条既有顺序未被改动；浏览器验证：未选中任何背景时点击背景条目露出区一次即选中并显示选择框

## 2. 点选与改数据分离（js/app-interactions.js + js/app.js）

- [x] 2.1 在背景移动路径（`:705` 已选中条目拖动、`:754` 背景模式内命中）把 `ensureCustomBackgroundImage(item)` 与 `pushUndo(...)` 从「命中即调用」改为记入 `surface.drag` 的待处理字段（如 `pendingFixFit` / `pendingUndoLabel`）；`onPointerMove` 首次确认确实移动（复用既有 `>6px` 阈值语义，与 `shape-draw` 的 `moved` 判定一致）时才调用 `ensureCustomBackgroundImage` 并压栈，随后清标志；`beginPointer` 保持 pointerdown 即时调用不变
- [x] 2.2 确认旋转手柄（`:566`）与缩放手柄（`:592`）两条路径**保持原样立即固化**（手柄操作即明确改数据意图，无误点风险）；grep 全部 `ensureCustomBackgroundImage` 调用点，核对 4 处处置符合预期（2 处延后、2 处保持），无遗漏
- [x] 2.3 验证「单击选中不固化」：单击一张 `cover` 背景图 → 选中但 `fit` 仍为 `cover`，改页面尺寸后仍自适应重排；验证「拖动才固化」：拖动同一张图 → `fit` 变 `none` 且保留当前呈现矩形，此后不再自适应；验证「按下未移动松手」不产生撤销记录（撤销栈长度不变）

## 3. 覆盖页只读与边界回归

- [x] 3.1 浏览器验证覆盖页只读：设第 1 页为全局背景来源，切到第 2 页，点击背景条目可见区域 → 不选中、不可编辑、跨层移动落点仍被拒绝并提示先取消全局背景
- [x] 3.2 浏览器验证优先级边界：内容元素与背景条目重叠处点击 → 选中内容元素；已选中背景条目后在其可见范围（同时有内容元素覆盖）按下拖动 → 拖动的是背景条目、内容元素不动
- [x] 3.3 浏览器验证 Escape 取消选择：`cover` 铺满背景图下选中该图后按 Escape → 选择清除、属性面板回到页面属性；确认图层面板选择背景行/条目子行的路径行为未变

## 4. 集成验证

- [x] 4.1 `node --test scripts/checks/*.test.js` 全绿（模型与命中几何未改，回归应不受影响）；`./build.sh` 构建成功且 dist 无报错、`js/dev-checks.js` 未被打进
- [x] 4.2 浏览器完整走查：导入歌单 → 点选分类块/自由图片（行为不变）→ 点选背景图露出区（一次即中）→ 拖动背景图（fit 固化）→ 缩放/旋转背景图手柄（立即固化）→ 覆盖页只读 → Escape 取消选择 → 撤销/重做背景移动
- [x] 4.3 `openspec validate simplify-canvas-hit-selection --strict` 通过

## Workflow follow-up

- 实施完成并验证后，按 `openspec-archive-change` 流程归档本变更（同步 delta 到主规格）