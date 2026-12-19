# Tasks

## 1. Model 层转换纯函数（js/model.js）

- [x] 1.1 实现 `elementToBackgroundItem(element, page)`：自由图片 → `none` 自定义矩形背景条目（含旋转、keepRatio、全部效果字段同拷，保留 id）；图形/文字字段直拷。返回 `{ ok, value }`。验证：`node --test scripts/checks/` 新增用例通过。
- [x] 1.2 实现 `backgroundItemToElement(item, page)`：`none` 条目 ↔ 固定矩形一一对应；`original/fill-width/fill-height/cover` 在当前页面尺寸下计算实际呈现矩形并固化为自由图片；效果全保留，保留 id。验证：Node 回归覆盖四种 fit 模式与 none 互转往返。
- [x] 1.3 转换函数在 `scripts/checks/model.test.js`（或新增 `cross-layer.test.js`）补齐规格场景：效果保留、裁切语义为渲染职责不在断言内、歌单区块入参直接返回不转换。验证：`node --test scripts/checks/*.test.js` 全绿。
- [x] 1.4 覆盖页拦截：转换入口复用 `canEditPageBackground(project, page)`，失败返回 `{ ok: false, reason }`，reason 文案为「全局背景生效中，请先取消全局背景。」。验证：Node 回归用例覆盖被覆盖页双向拦截。

## 2. 意图方法（js/app.js）

- [x] 2.1 新增 `L.app.moveLayerToBackground(elementId)`：入口处查拦截 → `pushUndo('移动图层到背景层')` → 调 model 转换 → 追加到 `page.background.items` 末尾 → `ui.renderAll()`。验证：浏览器手动拖拽后一次撤销回到原层。
- [x] 2.2 新增 `L.app.moveBackgroundItemToContent(itemId)`：对称实现，追加到 `page.elements` 末尾（内容层最上层），撤销文案「移出背景层」。验证：同上，双向各一条撤销记录。
- [x] 2.3 拦截失败路径：返回 false 并 `ui.toast(reason)`，不产生撤销记录。验证：被覆盖页上操作 toast 出现、数据不变。

## 3. 图层面板拖拽与按钮（js/ui.js）

- [x] 3.1 `layerDropTargetId` 放行跨层：拖拽载荷增加来源层标识，内容行可落到背景层组头行、背景条目子行可落到内容层组头行；背景条目子行、内容行、同层组头行继续拒绝跨列表。验证：Node 检查或手动拖拽边界（子行/同层头）不高亮。
- [x] 3.2 新增 `.drop-into` 高亮类并纳入 `clearLayerDropCues` 清理；drop 事件在组头行 `stopPropagation`，不触发组头行既有选中行为。验证：拖拽中断后无残留高亮；点击组头行选中行为不变。
- [x] 3.3 歌单分类区块行不设 `draggable`、不渲染跨层按钮（白名单判定 image/text/shape）。验证：手动拖动歌单区块行无拖拽状态。
- [x] 3.4 行内跨层按钮：内容行「移入背景层」、背景条目子行「移出背景层」，`data-cross-move` 属性分发到 2.x 意图方法；被覆盖页禁用并带提示；`aria-label` 与浮动提示一致。验证：键盘 Tab + Enter 触发，行为与拖拽一致。
- [x] 3.5 `dev-checks.js`（`js/dev-checks.js`，仅开发）补一组图层行断言：歌单区块行无跨层按钮、被覆盖页按钮禁用。验证：浏览器 console 运行 `L.devChecks()` 通过。

## 4. 集成验证

- [x] 4.1 `node --test scripts/checks/*.test.js` 全绿（含新增转换用例）。
- [ ] 4.2 浏览器手动流程（`file://` 打开 index.html）：导入歌单 → 添加图片/图形/自由文字 → 拖入背景层（确认被页面边界裁切）→ 拖回内容层（确认视觉还原、可继续编辑）→ 每步一条撤销 → 刷新恢复草稿后层级一致。
- [ ] 4.3 全局背景流程：设置第 2 页为全局 → 在第 1 页（被覆盖）尝试双向跨层被拦截 → 取消全局后正常；来源页（第 2 页）跨层正常。
- [ ] 4.4 仅歌单导出不含已移入背景层的元素；PNG 全层导出包含；导出的项目 JSON 重新导入后层级与转换结果一致（旧 schema 无需迁移）。