# Proposal

## Why

自由图片目前只能旋转，无法镜像。用户做歌单封面或装饰排版时经常需要左右/上下翻转图片（文字镜像、构图对称、与既有素材呼应），现在只能靠替换素材或外部工具预处理，打断了「在应用内完成排版」的流程。

## What Changes

- 自由图片元素新增两个布尔字段 `flipH` / `flipV`（默认 `false`，旧项目文件缺字段按 `false` 处理，无需迁移）。
- 属性面板「位置与尺寸」分组在「位置 X/Y、宽度/高度」之后新增一行「翻转」，后跟两个纯图标开关按钮：水平翻转、垂直翻转。按钮为 `aria-pressed` 开关语义：按下=翻转中，再按=取消。
- 渲染以图片外接框中心为轴镜像（`scale(-1,1)` / `scale(1,-1)`），与现有旋转、裁剪、效果全部叠加；选择框与缩放手柄不随镜像改变（外接矩形不变）。
- 每次切换产生一条撤销记录（走现有 `setElementField` 意图方法）。
- 图形与背景图片条目**不做**此功能（背景图片有独立 fit 定位体系，翻转语义不同）。

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `page-editor`: 「自由图片」需求新增水平/垂直翻转能力（镜像字段、与旋转/裁剪/效果的叠加语义、选择框不随镜像变）；新增属性面板「翻转」行的控件与开关语义要求。

## Impact

- `js/model.js`：`createImageElement` 默认字段、normalize 兼容（Node 回归覆盖）。
- `js/render.js`：`drawFreeImage` 叠加镜像变换（画布与 PNG 全层导出同走此函数）。
- `js/ui-property-panel.js`：「位置与尺寸」分组新增翻转行与两个 `aria-pressed` 图标按钮。
- `style.css`：翻转按钮按下态样式（复用现有 `.icon-btn.is-active` 通道或新增）。
- `js/app.js`：无需新方法——`setElementField('flipH'|'flipV')` 已覆盖写入路径。
- 数据格式：`project-schema.js` 无需变更，旧文件保持合法；图层缩略图不反映翻转（与现状不烘焙效果一致）。
