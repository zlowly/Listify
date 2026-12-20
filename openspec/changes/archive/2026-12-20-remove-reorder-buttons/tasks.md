# Tasks

## 1. 引用清单确认

- [x] 1.1 全仓 grep `moveLayer|moveBackgroundItem|moveBackgroundImage|planStepMove|data-layer-move|data-bg-move|prop-bg-move`，确认引用清单与 design.md 决策一致（特别核实 `moveBackgroundImageTo` 是否有调用方，决定删或留），输出确认结果后再动代码

## 2. 图层面板箭头删除（js/ui.js）

- [x] 2.1 删除内容行渲染中的 `row-actions` 按钮段（`data-layer-move` 两个按钮）与背景条目子行的 `row-actions` 按钮段（`data-bg-move` 两个按钮），保留 `bgGlobal` 行的装饰 `→`；清理因此不再使用的局部变量（如 `realIndex` 若仅服务于禁用判断）；浏览器打开图层视图核对行高/悬停/选中样式无回归、行尾无空白动作位
- [x] 2.2 删除 `[data-layer-move]` 与 `[data-bg-move]` 两处事件绑定块；确认拖拽换序、跨层落位、点击选中行为不变（浏览器手动验证：同列表拖拽、跨层拖到组头行、拖回原位不产生撤销）

## 3. 属性面板按钮删除（js/ui-property-panel.js）

- [x] 3.1 删除背景图动作分组中 `prop-bg-move-up` / `prop-bg-move-down` 两个按钮及对应 `bind` 两行，保留「替换图片」「删除图片」；选中背景图时核对动作分组只剩替换/删除、布局无塌陷

## 4. 死代码清理（app.js / app-backgrounds.js / model.js）

- [x] 4.1 删除 `app.js` 的 `moveLayer` 函数及两处导出（约 1595、1724 行）；删除 `app-backgrounds.js` 的 `moveBackgroundItem`、`moveBackgroundImage`（若 1.1 确认 `moveBackgroundImageTo` 无调用方则一并删除）及导出项；删除 `model.js` 的 `planStepMove` 及导出；grep 确认无残留引用

## 5. 测试与自检同步

- [x] 5.1 删除 `scripts/checks/model.test.js` 中 `planStepMove` 专项测试（约 467-482 行）与「单元素与空列表」测试里的 `planStepMove` 断言行（约 417-418、420 行），保留 `planDisplayMove` / `moveItem` 全部测试；运行 `node --test scripts/checks/*.test.js` 全绿
- [x] 5.2 扩展 `js/dev-checks.js`「图层拖拽与跨层按钮移除一致」检查：追加断言 `[data-layer-move]`、`[data-bg-move]`、`#prop-bg-move-up`、`#prop-bg-move-down` 均不存在，调整检查名涵盖新范围；浏览器控制台运行 `L.devChecks()` 全部 pass

## 6. 集成验证

- [x] 6.1 `./build.sh` 构建 dist 成功，grep dist 产物确认无 `moveLayer`/`planStepMove`/`data-layer-move` 残留符号，且 `js/dev-checks.js` 未被打进 dist
- [x] 6.2 浏览器完整走查：导入歌单 → 内容行拖拽换序 → 背景条目拖拽换序 → 跨层拖入/拖出 → 被全局背景覆盖页跨层被拒 → 撤销/重做换序 → 刷新草稿恢复顺序一致；`openspec validate remove-reorder-buttons --strict` 通过

## Workflow follow-up

- 实施完成并验证后，按 `openspec-archive-change` 流程归档本变更（同步 delta 到主规格）