# Design

## Context

自由图片元素结构（`js/model.js` `createImageElement`）：固定矩形 `x/y/width/height` + `assetId`、`keepRatio`、`rotation`、效果字段（opacity/blur/brightness/hue/fade*）、`crop`。绘制走 `js/render.js` `drawFreeImage`：`translate(中心) → rotate → clip(可见矩形) → drawProcessedImage/drawOneShotImage`。属性面板 `js/ui-property-panel.js` `renderImageProperties` 的「位置与尺寸」分组现有位置 X/Y 与宽度/高度（`fieldPair` + `numberInput`）。

约束（AGENTS.md）：零构建、经典 `<script defer>`、UI 不直接改模型（走 `L.app.setElementField` 意图方法）、图标按钮用 `aria-pressed` 表达开关态、工具函数单一实现。

## Goals / Non-Goals

**Goals:**

- `flipH` / `flipV` 两个布尔字段，默认 `false`，旧文件缺字段按 `false`（normalize 兜底，无需迁移）。
- 渲染以图片外接框中心为轴镜像，与 rotation/crop/效果叠加。
- 属性面板「位置与尺寸」新增「翻转」行，两个 `aria-pressed` 图标开关按钮。
- 切换走现有 `setElementField`，与属性面板其它字段一致不进撤销栈。

**Non-Goals:**

- 图形（shape）与背景图片条目不做翻转。
- 不加画布侧翻转手柄（旋转手柄已有，翻转用属性面板按钮即可）。
- 不改数据格式、不升 schema 版本。
- 图层缩略图不反映翻转（与现状不烘焙效果一致）。

## Decisions

1. **字段放元素顶层，布尔默认 false。** `flipH` / `flipV` 与 `rotation` 同级。normalize/读取处用 `item.flipH === true` 判定，缺字段自然为 false，旧草稿与旧项目文件零迁移。备选「用角度换算」放弃——不可逆且污染 rotation 语义。

2. **镜像在 `drawFreeImage` 的 rotate 之后叠加 scale。** 在 `ctx.rotate(...)` 后、`clip` 前插入 `ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1)`。因为 translate 已把原点移到图片中心，scale 即以外接框中心为轴镜像；rotation 先于 scale 施加，二者叠加正确。`drawProcessedImage` / `drawOneShotImage` 接收的已是变换后的 ctx，无需改动。导出走同一函数，自动生效。

3. **选择框/手柄不动。** 镜像不改变外接矩形，命中测试与缩放手柄逻辑零改动——这是 spec 明示的「MUST NOT 改变外接矩形」。

4. **属性面板复用 `field` + 图标按钮区。** 「翻转」行用现有 `field('翻转', ...)` 容器，control 内放两个 `<button class="icon-btn" aria-pressed>`。按下态复用 `.icon-btn.is-active`（已有样式通道，蓝底蓝边）。图标用内联 SVG（水平/垂直镜像箭头），与项目图标风格一致，`aria-label` 与浮动提示同文案。

5. **写入走 `setElementField('flipH'|'flipV')`。** 该意图方法已存在，与属性面板其它字段（位置/旋转/不透明度）一致不进撤销栈，无需新增 app 方法。按钮点击切换布尔值后 `ui.renderAll()`。

6. **图形/背景图片不渲染翻转行。** `renderShapeProperties` 与背景图片属性函数不加该控件；`renderImageProperties` 仅自由图片路径调用，天然隔离。

## Risks / Trade-offs

- [镜像 + 非零旋转的组合观感] → scale 在 rotate 之后施加，数学上等价于绕中心镜像后再旋转，与用户直觉一致；spec 场景「水平与垂直同时翻转」覆盖。
- [裁剪图片翻转后可见区域] → 裁剪在元素本地坐标，镜像作用在绘制变换层，裁剪范围不变；spec「翻转与裁剪、效果叠加」场景覆盖。
- [图标按钮无文字的可访问性] → `aria-label` + 浮动提示 + `aria-pressed`，符合项目既有图标按钮规范（editor-shell 可访问性需求）。
- [撤销粒度] → 与属性面板既有字段（旋转/不透明度/位置）一致，字段编辑不进撤销栈；翻转不单独引入撤销能力，保持面板行为统一。

## Migration Plan

纯增量字段，无数据迁移。回滚 = 还原 render.js/ui-property-panel.js/style.css 对应改动 + 移除字段读取。旧草稿天然兼容（缺字段按 false）。转换/读取为纯逻辑，纳入 `scripts/checks/` Node 回归。

## Open Questions

（无）
