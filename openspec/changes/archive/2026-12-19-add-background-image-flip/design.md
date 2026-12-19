# Design

## Context

背景图片条目结构（`js/model.js` `createBackgroundImage` → `DEFAULT_BACKGROUND_IMAGE`）：`kind: 'image'`、`assetId`、`fit`（5 模式）、`x/y/width/height`、`rotation`、`keepRatio`、效果字段（opacity/blur/brightness/hue/fade*）、`crop`。绘制走 `js/render.js` `paintBackground` 图片分支：`translate(rect 中心) → rotate → drawProcessedImage/drawOneShotImage`，与自由图片 `drawFreeImage` 同构。属性面板 `js/ui-property-panel.js` `renderBackgroundImageProperties` 的「定位」分组：响应式模式只显示 fit 下拉；`none` 自定义模式额外显示 X/Y/宽/高/旋转/保持比例（`custom` 条件块，第 503-516 行）。字段写入走 `js/app-backgrounds.js` `setBackgroundImageValue(imageId, key, value)`——无字段白名单，`image[key] = value` 直接赋值，经 `currentEditablePage` 受全局背景只读约束保护。跨层转换 `js/model.js` `elementToBackgroundItem` / `backgroundItemToElement` 用 `copyCrossLayerFields` 显式字段清单拷贝。持久化 `js/project-io.js` `serializeBackgroundImage` 与反序列化重建点用显式字段列表。背景缩略图 `paintBackgroundPreviews` 同走 `paintBackground`。

约束（AGENTS.md）：零构建、经典 `<script defer>`、UI 不直接改模型、图标按钮 `aria-pressed` 开关态、工具函数单一实现。

## Goals / Non-Goals

**Goals:**

- 背景图片条目新增 `flipH` / `flipV` 布尔字段，默认 `false`，旧文件缺字段兜底 false（零迁移）。
- `paintBackground` 图片分支在 rotate 后叠加 scale 镜像；画布/PNG 导出/背景缩略图三处自动生效。
- 属性面板「定位」分组自定义条件块新增「翻转」行，两个 `aria-pressed` 图标开关按钮，与自由图片翻转控件同款。
- 跨层转换字段清单纳入 `flipH` / `flipV`，移动时翻转保留。
- 持久化序列化/反序列化纳入翻转字段。

**Non-Goals:**

- 图形与背景文字条目不做翻转。
- 响应式定位模式（original/fill-width/fill-height/cover）不提供翻转（与旋转/X/Y 等自定义字段显示条件一致）。
- 不加画布侧翻转手柄。
- 不改数据格式、不升 schema 版本（宽容校验，未知字段不拒绝）。
- 不给背景图片字段编辑加撤销（与属性面板既有字段一致）。

## Decisions

1. **字段与自由图片同名同义。** `flipH` / `flipV` 放背景图片条目顶层，与 `rotation` 同级。读取处 `item.flipH === true` 判定，缺字段自然 false。同名是跨层移动无缝保留字段的前提——`copyCrossLayerFields` 直接复用同一字段名，无需映射。

2. **镜像在 `paintBackground` 图片分支的 rotate 之后叠加 scale。** 在 `ctx.rotate(model.rotationRadians(image))` 后、`globalAlpha`/绘制前插入 `ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1)`。translate 已把原点移到 rect 中心，scale 即以外接框中心为轴镜像；与自由图片 `drawFreeImage` 的变换序列完全一致。`drawProcessedImage` / `drawOneShotImage` 接收变换后的 ctx，无需改动。画布、PNG 全层导出、背景缩略图（`paintBackgroundPreviews` 同走 `paintBackground`）三处自动生效。

3. **仅自定义模式显示与可用。** 翻转行放进 `renderBackgroundImageProperties` 的 `custom`（`fit === 'none'`）条件块，紧跟「旋转」行之后。响应式模式下画布拖拽/缩放会自动转 `none`，转好后翻转行自然出现——与旋转/X/Y 等字段的既有行为完全一致，不新增分支。

4. **属性面板复用自由图片翻转控件的标记。** 两个 `<button class="icon-btn flip-btn" aria-pressed>`，内联 SVG 镜像箭头图标（与 add-image-flip 同款），`aria-label` 与浮动提示同文案。按下态复用 `.icon-btn.is-active`（已有样式通道）。控件 HTML 与自由图片翻转行一致，仅 id 前缀用 `prop-bg-`。

5. **写入走 `setBackgroundImageValue(image.id, 'flipH'|'flipV', value)`。** 该方法无字段白名单，天然放行；经 `currentEditablePage` 受全局背景只读约束保护（被覆盖页自动拒绝）。切换布尔值后方法内部已 `scheduleRedraw(['bg','overlay'])`，无需额外 `renderAll`。不进撤销栈，与属性面板既有字段一致。

6. **跨层转换字段清单纳入翻转。** `elementToBackgroundItem` 与 `backgroundItemToElement` 的 `copyCrossLayerFields` 字段数组加入 `'flipH', 'flipV'`。两层字段同名同义，转换无脑保留，视觉连续。

7. **持久化沿用自由图片修复模式。** `serializeBackgroundImage` 导出 `flipH: image.flipH === true` / `flipV: image.flipV === true`；`buildProject` 背景图片重建点用 `element.flipH === true` 兜底重建。旧文件缺字段合法（宽容校验）。

## Risks / Trade-offs

- [响应式模式转自定义后翻转行才出现] → 与旋转/X/Y 既有行为一致，用户拖拽转自定义后即见翻转行；spec「响应式模式无翻转」场景明示。
- [镜像 + 非零旋转组合观感] → scale 在 rotate 后施加，与自由图片同一数学语义；spec「自定义模式水平/垂直翻转」场景覆盖。
- [背景缩略图是否反映翻转] → 同走 `paintBackground`，自动反映；与自由图片缩略图不烘焙效果不同，但背景缩略图本就合成全部效果（spec「背景预览合成」），翻转随效果一并体现，一致。
- [跨层移动翻转保留] → `copyCrossLayerFields` 字段名同名直接拷贝；spec「翻转随跨层保留」场景覆盖。
- [撤销] → 与属性面板既有字段一致不进撤销栈，保持面板行为统一。

## Migration Plan

纯增量字段，无数据迁移。回滚 = 还原 render.js/ui-property-panel.js/model.js/project-io.js 对应改动 + 移除字段读取。旧草稿与旧项目文件天然兼容（缺字段按 false）。转换/序列化/读取为纯逻辑，纳入 `scripts/checks/` Node 回归。

## Open Questions

（无）
