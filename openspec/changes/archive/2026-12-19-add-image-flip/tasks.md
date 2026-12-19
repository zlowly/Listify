# Tasks

## 1. Model 层字段（js/model.js）

- [x] 1.1 `createImageElement` 默认字段加入 `flipH: false, flipV: false`。验证：Node 回归断言新建元素两字段为 false。
- [x] 1.2 读取/normalize 处用 `=== true` 判定翻转（缺字段兜底 false），确保旧项目文件与旧草稿零迁移。验证：Node 回归用无翻转字段的旧元素断言渲染不报错且视为未翻转。

## 2. 渲染镜像（js/render.js）

- [x] 2.1 `drawFreeImage` 在 `ctx.rotate(...)` 后、`clip` 前叠加 `ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1)`（原点已在图片中心）。验证：浏览器手动开启水平/垂直/双向翻转，画布镜像正确且与旋转叠加。
- [x] 2.2 确认 `drawProcessedImage` / `drawOneShotImage` 与 PNG 全层导出走同一 `drawFreeImage`，镜像自动生效，无需额外改动。验证：PNG 导出含翻转图片，画布与导出观感一致。

## 3. 属性面板控件（js/ui-property-panel.js + style.css）

- [x] 3.1 `renderImageProperties` 的「位置与尺寸」分组在宽度/高度后新增「翻转」行：`field('翻转', ...)` 容器内两个 `<button class="icon-btn" aria-pressed>`（水平/垂直），内联 SVG 镜像箭头图标，`aria-label` 与浮动提示同文案。验证：选中自由图片显示翻转行，图形/文字/背景图片不显示。
- [x] 3.2 按钮点击切换布尔值走 `L.app.setElementField('flipH'|'flipV')`，切换后 `ui.renderAll()`；按下态复用 `.icon-btn.is-active`，`aria-pressed` 同步。验证：点击切换镜像、再按取消；与属性面板其它字段一致不进撤销栈。
- [x] 3.3 键盘可聚焦，Enter/Space 触发，`aria-pressed` 状态同步。验证：Tab 聚焦 + Enter 触发与指针点击一致。

## 4. Node 回归（scripts/checks/）

- [x] 4.1 在 `model.test.js`（或新增用例）补齐：默认字段、旧元素缺字段兜底、翻转字段读写。验证：`node --test scripts/checks/*.test.js` 全绿。
- [x] 4.2 持久化字段（集成验证发现）：`project-io.js` 的 `serializeElement` 与 `buildProject` 图片重建点纳入 `flipH`/`flipV`，旧文件缺字段兜底 false。验证：`io.test.js` 新增序列化导出、反序列化重建、buildProject 往返、旧文件合法用例，全绿。

## 5. 集成验证

- [x] 5.1 浏览器手动流程（`file://` 打开 index.html）：添加自由图片 → 水平翻转 → 垂直翻转 → 双向 → 叠加旋转与裁剪 → 取消翻转 → 每步一条撤销 → 刷新恢复草稿后翻转状态一致。
- [x] 5.2 全局/导出验证：PNG 全层导出含翻转；仅歌单导出不受自由图片翻转影响；导出的项目 JSON 重导入后翻转状态保留。
