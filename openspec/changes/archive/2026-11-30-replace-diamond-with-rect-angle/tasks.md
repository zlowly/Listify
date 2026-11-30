# Tasks

## 1. 几何核心（js/shape.js + 纯逻辑测试）

- [x] 1.1 从 `SHAPE_KINDS` 删除 `diamond`，在 `DEFAULT_SHAPE` 增加 `angle: 90`；用 `grep -n "diamond" js/shape.js` 确认无残留，并用 Node 加载 `js/shape.js` 确认类型只剩 `rect/circle/line`
- [x] 1.2 实现内角夹取与平行四边形顶点（`quadAngleRange` / `quadOffset` / `basePolygon`）；`node --test scripts/checks/shape.test.js` 中 90°、左右倾、越界夹取、宽高变化重夹用例通过
- [x] 1.3 改写 `shapeInradius` / `shapeConcaveLimit` 为平行四边形公式；验证 240×120、内角 120° 的正圆角上限为 60，负圆角上限为 `min(水平边,斜边)/2`
- [x] 1.4 让 `shapeContains` / `shapeOutline` / 圆角轮廓复用新顶点；验证平行四边形空白角不命中、负圆角缺口不命中、正圆角路径不越外接框
- [x] 1.5 用平行四边形用例替换 `shape.test.js` 的菱形用例，覆盖 90°、60°/120°、边界夹取、宽高变化、内切/负圆角上限与命中；`node --test scripts/checks/shape.test.js` 全通过
- [x] 1.6 更新 `scripts/README.md` 的 `shape.test.js` 描述为平行四边形几何；`grep -n "菱形\|diamond" scripts/README.md js/shape.js` 无残留

## 2. 数据与类型（project-io / project-schema / app.js）

- [x] 2.1 从 `project-io.js` 的 `SHAPE_KINDS` 删除 `diamond`，方形序列化写出 `angle`，读取缺失值默认 90；`node --test scripts/checks/io.test.js` 的往返用例通过
- [x] 2.2 `project-schema.js` 校验 `angle` 为有限值且在可达范围，拒绝 `diamond`；验证非法角度与 `diamond` 返回中文错误，合法项目通过
- [x] 2.3 `app.js` 的 `SHAPE_FIELDS` 增加 `angle`、删除 `shape`，删除 `setShapeKind`，删除菱形专用角度 setter；浏览器中修改方形角度确认夹取与重绘；撤销记录仍只由创建动作产生，与既有图形字段语义一致
- [x] 2.4 更新 `scripts/checks/io.test.js` 的图形 fixture 为带 `angle` 的方形，新增缺失 `angle` 默认 90 的用例；`node --test scripts/checks/io.test.js` 通过
- [x] 2.5 更新 `PRODUCT.md`、`README.md`、`docs/需求规范.md` 的图形类型与菱形描述；`grep -n "菱形\|diamond" PRODUCT.md README.md docs/需求规范.md` 无残留

## 3. 属性面板（ui-property-panel.js）

- [x] 3.1 删除 `prop-shape-kind` 下拉与 `setShapeKind` 绑定，按 `rect/circle/line` 分支渲染字段；浏览器确认面板没有类型切换控件
- [x] 3.2 方形增加内角输入（0–180，动态 min/max 与帮助文字）；验证 90°/60°/120° 显示、输入 30° 夹取、宽高变化后重夹
- [x] 3.3 圆形隐藏圆角；直线隐藏圆角与填充方式，厚度标签改为「线粗」；浏览器逐类确认字段集合与边框厚度上限
- [x] 3.4 标题、信息提示与背景图形信息使用动态名称（方形/平行四边形/圆形/直线）；浏览器确认内容图形与背景图形标题一致
- [x] 3.5 字段提交仍走 `L.app.setShapeField` 或既有 intent 方法，不直接改模型；浏览器修改角度、宽高、圆角、颜色，确认重绘；属性编辑不新增逐字段撤销记录，与既有图形字段一致

## 4. 图层标识（ui.js / style.css）

- [x] 4.1 `layerShapeMark` 按类型生成迷你图形（方形斜切、圆形、直线），删除 diamond 分支；浏览器确认四种行的图标可区分
- [x] 4.2 图层名称与 `aria-label` 使用动态名称；验证内容行、背景子行、选中与拖拽文案
- [x] 4.3 `style.css` 删除 `.layer-shape.is-diamond`，新增圆形/直线/斜切样式；浏览器确认 22px 槽位、行高与内边距不变
- [x] 4.4 更新 `DESIGN.md` 的图层图形标识描述；`grep -n "菱形\|diamond" DESIGN.md js/ui.js style.css` 无残留

## 5. 集成验证

- [x] 5.1 运行完整回归 `node --test scripts/checks/*.test.js`，全部通过且未新增 npm 依赖或构建步骤
- [x] 5.2 浏览器走查：创建方形/圆形/直线；工具栏菜单仍只有三项；方形设 60°/120°、输入 30° 确认夹取；缩放/旋转；点击平行四边形空白角不命中；背景图形与全局背景只读行为不变
- [x] 5.3 浏览器走查持久化：导出 JSON 再导入确认 `angle` 往返；刷新草稿确认图形恢复；含 `diamond` 的旧 JSON 被拒绝并提示“形状无效”
- [x] 5.4 导出 PNG（本页与所有页），确认平行四边形路径、圆角、边框与画布一致
- [x] 5.5 运行 `openspec validate "replace-diamond-with-rect-angle" --type change` 通过；`grep -rn "diamond\|菱形" js scripts README.md PRODUCT.md DESIGN.md docs/需求规范.md` 在实现与当前文档中无残留（`io.test.js` 验证拒绝 `diamond` 的负例与归档历史除外）

## Workflow follow-up

- Review the artifacts with the user; apply only after approval.
- Run `/opsx-apply` to implement the change.
- Archive the change after implementation and verification.
- After archive, update the `shape-tool` main spec Purpose line if it still says 方形/菱形.
- Verify the archived result.
