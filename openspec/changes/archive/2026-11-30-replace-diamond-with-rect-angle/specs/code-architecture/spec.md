# Spec Delta

## MODIFIED Requirements

### Requirement: 纯逻辑可测试性

`model`、`shape`、`layout`、`import`、`zip`、`project-schema` 中的纯逻辑 MUST 能在 Node 中加载执行，不依赖真实 DOM 渲染、真实 canvas 或浏览器存储；允许注入最小 `canvas` 桩以获得确定性的文本度量（`layout` 在加载时创建测量画布）。项目 MUST 提供基于 Node 内置 `node:test` 的回归用例，覆盖字宽、歌曲排序与填充顺序、动态行数与续表、项目序列化往返、项目校验错误分类、ZIP 目录结构，以及平行四边形内角/顶点换算、内切圆与负圆角上限夹取、图形路径命中；用例 MUST NOT 依赖 npm 安装或第三方测试框架。

#### Scenario: 零安装运行测试
- **WHEN** 在仓库根目录执行项目文档给出的测试命令
- **THEN** 测试在未执行任何 npm 安装的机器上运行并通过

#### Scenario: 纯模块无浏览器依赖
- **WHEN** 在 Node 沙箱中加载 `js/model.js`、`js/shape.js` 并调用 `virtualWidth`、`computeImageResize`、平行四边形内角换算与内切圆函数
- **THEN** 调用成功，不需要注入 `document`、`canvas` 或 `localStorage`

#### Scenario: 图形几何回归
- **WHEN** 用 240×240、240×120、240×1 等外接框调用平行四边形内角/顶点换算，并用正值与负值圆角调用内切圆/负圆角上限
- **THEN** 结果满足规格公式，内角、水平边与带符号圆角在边界处正确夹取

#### Scenario: 校验错误分类
- **WHEN** 用缺少资产、重复页面 ID、无效 fit、未来版本等样本调用项目校验
- **THEN** 返回对应的中文错误消息，错误分类与既有行为一致
