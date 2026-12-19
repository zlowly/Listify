# Tasks

## 1. Model 层字段（js/model.js）

- [x] 1.1 `createBackgroundImage` / `DEFAULT_BACKGROUND_IMAGE` 默认字段加入 `flipH: false, flipV: false`。验证：Node 回归断言新建背景图片条目两字段为 false。
- [x] 1.2 跨层转换 `elementToBackgroundItem` / `backgroundItemToElement` 的 `copyCrossLayerFields` 字段清单加入 `'flipH', 'flipV'`。验证：Node 回归断言背景图片跨层移动后翻转字段保留、互转往返一致。
- [x] 1.3 读取/normalize 处用 `=== true` 判定翻转（缺字段兜底 false），确保旧项目文件与旧草稿零迁移。验证：Node 回归用无翻转字段的旧背景条目断言视为未翻转。

## 2. 渲染镜像（js/render.js）

- [x] 2.1 `paintBackground` 图片分支在 `ctx.rotate(...)` 后、`globalAlpha`/绘制前叠加 `ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1)`（原点已在 rect 中心）。验证：浏览器手动开启水平/垂直/双向翻转，画布镜像正确且与旋转叠加。
- [x] 2.2 确认画布、PNG 全层导出、背景缩略图（`paintBackgroundPreviews`）同走 `paintBackground`，镜像三处自动生效，无需额外改动。验证：PNG 导出与背景缩略图均反映翻转，与画布观感一致。

## 3. 属性面板控件（js/ui-property-panel.js）

- [x] 3.1 `renderBackgroundImageProperties` 的「定位」分组 `custom`（`fit === 'none'`）条件块在「旋转」行后新增「翻转」行：两个 `<button class="icon-btn flip-btn" aria-pressed>`（水平/垂直），内联 SVG 镜像箭头图标（与自由图片翻转控件同款），`aria-label` 与浮动提示同文案。验证：选中 `none` 背景图片显示翻转行，响应式模式与图形/文字条目不显示。
- [x] 3.2 按钮点击切换布尔值走 `L.app.setBackgroundImageValue(image.id, 'flipH'|'flipV')`（方法内部已 scheduleRedraw）；按下态复用 `.icon-btn.is-active`，`aria-pressed` 同步。验证：点击切换镜像、再按取消；与属性面板其它字段一致不进撤销栈。
- [x] 3.3 键盘可聚焦，Enter/Space 触发，`aria-pressed` 状态同步。验证：Tab 聚焦 + Enter 触发与指针点击一致。

## 4. 持久化字段（js/project-io.js）

- [x] 4.1 `serializeBackgroundImage` 导出 `flipH: image.flipH === true` / `flipV: image.flipV === true`；`buildProject` 背景图片重建点用 `element.flipH === true` 兜底重建。验证：`io.test.js` 新增序列化导出、反序列化重建、旧文件缺字段合法、buildProject 往返用例，全绿。

## 5. Node 回归（scripts/checks/）

- [x] 5.1 在 `model.test.js`（或新增用例）补齐：背景图片默认字段、旧条目缺字段兜底、跨层转换翻转保留。验证：`node --test scripts/checks/*.test.js` 全绿。

## 6. 集成验证

- [x] 6.1 浏览器手动流程（`file://` 打开 index.html）：背景加入图片 → 切自定义模式 → 水平翻转 → 垂直翻转 → 双向 → 叠加旋转与裁剪 → 取消翻转 → 刷新恢复草稿后翻转状态一致 → 背景缩略图反映翻转。
- [x] 6.2 跨层与导出验证：背景图片移入内容层翻转保留、移回保留；PNG 全层导出含翻转；仅歌单导出不受背景图片翻转影响；导出的项目 JSON 重导入后翻转状态保留。
- [x] 6.3 全局背景只读验证：被覆盖页背景图片翻转控件随既有只读约束不可用；取消全局后正常。
