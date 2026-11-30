# 提案：移除菱形类型，方形增加内角

## Why

图形工具把菱形做成独立类型 `diamond`，但菱形只是平行四边形的一种特殊形态。独立类型带来第二套角度推导、第二套圆角上限、只能从属性面板进入的隐藏入口，以及"方形/菱形共用面板并在面板里变形"的交互。把内角并入方形后，方形、平行四边形与菱形由同一组 `width / height / angle` 描述，图形类型回到三种，属性面板也能按类型拆分。

项目未上线，无真实用户与需要保留的数据，本轮不做兼容迁移。

## What Changes

- **BREAKING** 删除 `diamond` 图形类型：`SHAPE_KINDS` 只保留 `rect / circle / line`。含 `diamond` 的旧 JSON 或草稿不再通过校验。
- 方形增加 `angle`（度，默认 90）：0–180° 的左上内角。90° 为方形；小于 90° 为左倾平行四边形；大于 90° 为右倾平行四边形。菱形是其中边长恰好相等的一组参数，不再是一个类型。
- 平行四边形顶点由外接框与内角计算；水平边至少 1 像素。角度受当前宽高约束，输入越界时夹取，角度输入不改宽高。
- 删除菱形几何、`diamondAngle` / `diamondSizeFromAngle`、菱形专用圆角上限、图层旋转方块图标与"菜单不得出现菱形"等逻辑。
- 属性面板去掉「形状」下拉与 `setShapeKind`，三类图形各自渲染字段：方形显示内角；圆形不再显示对渲染无效的「圆角」；直线不再显示对渲染无差别的「填充方式」；效果组继续共用。
- 显示名称按几何变化：90° 显示「方形」，其它角度显示「平行四边形」；内部 `shape` 仍为 `rect`。工具栏插入菜单保持「方形 / 圆形 / 直线」不变。
- 项目版本保持 5；缺少 `angle` 的图形按 90° 读取；不提供 `diamond` 兼容迁移。
- 同步更新图形几何、圆角上限、命中测试、图层标识、属性面板、背景预览示例、导出示例与纯逻辑测试描述。

## Capabilities

### New Capabilities

（无）

### Modified Capabilities

- `shape-tool`: 图形类型与默认值、方形几何（新增内角与平行四边形）、删除菱形几何、圆角与边框上限、命中测试、属性面板字段、图层标识、绘制工具菜单说明。
- `editor-shell`: 右侧检查栏的图形字段与标题、图形行迷你图标。
- `page-editor`: 图形命中测试中的空白角描述。
- `background-layer`: 背景预览与复制示例中的图形形状描述。
- `project-persistence`: 图形往返字段（`angle` 取代内夹角）。
- `png-export`: 完整页面导出示例中的图形形状。
- `code-architecture`: 纯逻辑回归测试的图形几何描述。

## Impact

- `js/shape.js`：类型清单、默认值、`angle`、平行四边形几何、夹取、内切与负圆角上限、命中测试。
- `js/app.js`：`SHAPE_FIELDS` 增加 `angle`；删除 `setShapeKind`；重写 `setShapeAngle`；图形工具名称不变。
- `js/ui-property-panel.js`：删除形状下拉，按类型渲染字段。
- `js/ui.js` 与 `style.css`：图层迷你图形与名称；删除菱形图标样式。
- `js/project-io.js` 与 `js/project-schema.js`：删除 `diamond`，序列化、读取与校验 `angle`。
- `scripts/checks/shape.test.js`、`scripts/checks/io.test.js`；文档 `README.md`、`PRODUCT.md`、`DESIGN.md`、`docs/需求规范.md`、`scripts/README.md`。
- 不新增依赖，不改变零构建运行方式。
