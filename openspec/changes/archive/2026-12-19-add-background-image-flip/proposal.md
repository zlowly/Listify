# Proposal

## Why

自由图片已有水平/垂直翻转（add-image-flip），但背景层图片条目没有。用户做歌单封面或装饰排版时，背景图同样经常需要镜像（文字反向、构图对称），现在只能到内容层处理后移入背景，打断「背景即背景」的工作流。背景图片与自由图片共用镜像语义，补齐后两层体验一致。

## What Changes

- 背景图片条目（`page.background.items[]` 中 `kind: 'image'`）新增两个布尔字段 `flipH` / `flipV`（默认 `false`，旧文件缺字段兜底 false，零迁移）。
- 背景图片属性面板「定位」分组在「旋转」行之后新增「翻转」行，两个纯图标 `aria-pressed` 开关按钮（水平/垂直），与自由图片翻转控件同款。**仅在「自定义」定位模式（`fit: 'none'`）下显示**，与现有旋转/X/Y/宽/高字段显示条件一致；响应式模式（原大小/横向占满/竖向占满/最适合）下隐藏。
- 渲染 `paintBackground` 在 `translate(中心) → rotate` 后叠加 `ctx.scale(±1, ±1)`，与旋转、裁剪、效果叠加；画布、PNG 全层导出、背景缩略图（同走 `paintBackground`）三处自动生效。
- 字段写入走现有 `setBackgroundImageValue(image.id, 'flipH'|'flipV')`，受全局背景只读约束保护；与属性面板其它字段一致不进撤销栈。
- 跨层移动（add-cross-layer-move）字段拷贝清单加入 `flipH` / `flipV`：背景图片移入/移出内容层时翻转随字段保留，视觉连续。
- 持久化：`project-io.js` 的 `serializeBackgroundImage` 与反序列化重建点纳入 `flipH` / `flipV`（沿用自由图片修复时的同一模式）。
- 图形与背景文字条目**不做**翻转。

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `background-layer`: 「背景图片尺寸与自定义定位」需求新增水平/垂直翻转能力（仅自定义模式、镜像字段、与旋转/裁剪/效果叠加）；「跨层条目转换」需求的字段保留清单纳入翻转字段；新增属性面板背景图片翻转控件要求。

## Impact

- `js/model.js`：`createBackgroundImage` 默认字段、跨层转换函数 `copyCrossLayerFields` 清单（Node 回归覆盖）。
- `js/render.js`：`paintBackground` 图片分支叠加镜像变换（画布/PNG 导出/背景缩略图共用）。
- `js/ui-property-panel.js`：`renderBackgroundImageProperties` 「定位」分组自定义条件块新增翻转行与两个 `aria-pressed` 图标按钮。
- `js/app-backgrounds.js`：`setBackgroundImageValue` 字段校验放行 `flipH` / `flipV`。
- `js/project-io.js`：`serializeBackgroundImage` 与反序列化重建点纳入翻转字段。
- 数据格式：`project-schema.js` 无需变更（宽容校验，未知字段不拒绝），旧文件保持合法；背景缩略图自动反映翻转（同走 `paintBackground`）。
