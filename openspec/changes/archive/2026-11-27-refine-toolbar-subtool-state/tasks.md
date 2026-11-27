# Tasks

## 1. 子工具图标同步（js/ui.js）

- [x] 1.1 在 `js/ui.js` 新增内部图标同步：按 `kind`（rect/circle/line）与来源 key（local/paste/preset）从对应 `.tool-flyout .menu-item .glyph svg` 克隆图标到主按钮，按 key 缓存克隆节点，克隆统一 16×16 并保留 `aria-hidden`；glyph 缺失时保留现有图标且不抛错。验证：浏览器控制台检查两个主按钮内只有一个可见 svg，尺寸 16×16，工具条宽度不变。
- [x] 1.2 暴露 `ui.syncToolIcons()`：读取 `L.app.state.shapeTool.kind` 与 `currentImageLayer()` 对应的 `imageSourceMemory`，分别同步 `#btn-add-image` / `#btn-add-shape`。验证：控制台修改来源记忆或图形 kind 后调用该函数，主按钮图标即时切换。
- [x] 1.3 在图片菜单 `choose` 完成记忆更新后调用图标同步（可随 `updateInsertButtons` 一起触发）。验证：依次选择三个来源，主按钮图标分别变为文件、剪贴板、九宫格；`file://` 下粘贴降级提示后图标仍更新。

## 2. 标签与图标单点刷新（js/app.js）

- [x] 2.1 把图形按钮的 `aria-label` 并入 `updateInsertButtons()`，文案包含当前类型、落点与“拖拽绘制 / 单击插入”；删除 `updateShapeToolButton()` 中的 `aria-label` 写入，仅保留 `aria-pressed`、`is-active` 与光标类。验证：激活圆形工具后触发一次 `ui.renderAll()`，悬停提示仍为圆形而不是“单击插入方形”。
- [x] 2.2 在 `updateInsertButtons()` 与 `updateShapeToolButton()` 中调用 `ui.syncToolIcons()`，保证图标、标签、浮动提示在同一次更新中刷新。验证：切换落点到背景层、切换图形类型、切换图片来源后，图标与提示同时变化，无只变其一的中间态。
- [x] 2.3 图片主按钮标签沿用 `ui.currentImageSource()` 的按层记忆，并在标签中保留落点与 Ctrl+V 说明。验证：内容层与背景层分别设不同来源，切换图层选中后标签与图标同步切换。

## 3. 图形菜单选择即进入绘制（js/app.js + js/ui.js）

- [x] 3.1 从 `toggleShapeTool()` 抽出 `activateShapeTool()`：已在本页激活时直接返回（不改落点、不退出）；否则解析 `insertTarget`、处理禁用提示、锁定 target/pageId、清预览、选区转 page、更新按下态与光标、给出落点提示。`toggleShapeTool()` 改为“本页已激活则退出，否则调用激活”。验证：主按钮点击仍能进入与退出；激活后切换图层选中再绘制，落点不变。
- [x] 3.2 新增 app 动作 `startShapeTool(kind)`：校验 kind 后写入 `state.shapeTool.kind`，再调用 `activateShapeTool()`；在 `L.app` 导出。验证：控制台调用 `L.app.startShapeTool('circle')` 后工具激活、按钮为圆形图标与按下态，单击页面创建正圆。
- [x] 3.3 把 `js/ui.js` 图形菜单 `choose` 改为调用 `startShapeTool(item.dataset.kind)`，替换仅 `setShapeToolKind` 的路径。验证：菜单选择「直线」后无需再点主按钮即可拖拽画线；工具已激活时选择另一类型只换图标与类型、保持按下态与原有落点；`Esc` 退出。
- [x] 3.4 覆盖禁用路径：被全局背景覆盖的页面从菜单选类型时给出与主按钮相同的提示，不进入绘制态、不创建图形；类型记忆可更新但图标/标签保持一致。验证：在覆盖页复现，观察 toast 与按钮状态。

## 4. 集成验证

- [x] 4.1 跑零依赖回归 `node --test scripts/checks/*.test.js`，确认退出码 0 且无用例受影响。验证：命令输出全绿。
- [x] 4.2 用 `agent-browser` 以 `file://` 打开页面走查：三来源图标与提示一致、按层记忆切换、三图形图标切换、菜单选择即激活并完成一次绘制、已激活切换类型不退出、禁用页提示、导出 PNG 不含工具条。验证：逐项断言通过并保留截图/日志。
- [x] 4.3 运行 `graphify update .` 保持知识图谱最新。验证：命令成功退出。
