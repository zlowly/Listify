# Design

## Context

见 proposal.md 的 Why。与实现相关的现状：

- `index.html:66-109` 两个分裂按钮均为「主按钮 + 箭头 + `.tool-flyout`」结构；主按钮内是写死的单个 `<svg>`，菜单项 `.glyph` 内已有按来源/类型区分的图标。
- `js/ui.js:411` 的 `bindFlyout` 统一处理开合、键盘与外部关闭；`js/ui.js:462` 图片来源菜单选择后更新内存记忆并立即执行；`js/ui.js:488` 图形类型菜单选择只调用 `setShapeToolKind`，不激活工具。
- `js/app.js:322` 的 `updateInsertButtons` 写图片与图形按钮的 `aria-label`/禁用态；`js/app.js:349` 的 `updateShapeToolButton` 又写一次图形按钮的 `aria-label`，并负责按下态与十字光标。`ui.renderAll()` 会调用前者，因此后者的类型文案会被通用文案覆盖。
- `js/app.js:371` 的 `toggleShapeTool` 同时承担“激活”和“再次点击退出”；激活分支才解析落点并锁定。
- 图片记忆按落点分两份，存于 `ui.js` 闭包（`imageSourceMemory`），只暴露 `ui.currentImageSource(layer)`；`currentImageLayer()` 通过 `L.app.insertTargetInfo()` 判断当前层。
- 图形类型集合为 `rect / circle / line`（`SHAPE_TOOL_NAMES`），菜单与之一致；菱形只在属性面板下拉中出现。

## Goals / Non-Goals

**Goals:**

- 两个主按钮的图标与文字标签都由同一份当前状态派生，并在触发状态变化的同一次更新中同步。
- 图形菜单选择与主按钮点击共用同一条激活动作，避免两套落点/提示/禁用逻辑。
- 图标定义只有一份，避免触发按钮与菜单 glyph 长期漂移。

**Non-Goals:**

- 不把图形类型菜单扩展到菱形；不改变 `SHAPE_KINDS` 或属性面板。
- 不持久化图片/图形子工具选择（保持会话内存，现有语义）。
- 不改图片三来源的执行链路、图形创建几何、Ctrl 约束或撤销粒度。

## Decisions

### 1. 触发按钮图标以菜单 glyph 为唯一来源，克隆而非复制 SVG

两个主按钮的图标从对应 `menu-item` 的 `.glyph svg` 克隆到主按钮，按 key 缓存克隆结果；初始 HTML 里的默认 `<svg>` 只用于脚本就绪前的首帧。

- 备选 A：在主按钮内为每个来源/类型各写一份 `<svg>`，用 CSS 类显隐。实现最直白，但同一路径数据出现两份，新增类型时容易漏改。
- 备选 B：新增 SVG `<symbol>` 精灵与 `<use>`。定义唯一，但为一个 6 图标的工具条引入精灵层，收益不抵复杂度；同文档 `<use>` 虽可在 `file://` 工作，但测试与渲染链路都更绕。
- 选克隆：菜单项本来就是“子工具清单”的唯一声明处，图标随清单天然更新；克隆节点保留 `aria-hidden`，宽度/高度统一设为 16，按钮的 `aria-label` 继续承担可访问名称。

克隆失败（菜单项缺失）时保留主按钮现有图标，不抛错；图标同步只处理 DOM，不参与业务状态。

### 2. 图标同步入口放在 `ui.js`，状态判定复用既有读取

新增 `ui.syncToolIcons()`：内部读取 `L.app.state.shapeTool.kind` 与 `currentImageLayer()` + `imageSourceMemory`，把对应 glyph 克隆到 `#btn-add-image` / `#btn-add-shape`。

- 图片记忆与菜单 DOM 都在 `ui.js` 闭包内，放这里不需要扩大公开 API；只需复用现有 `L.app.insertTargetInfo()` 判断落点。
- `js/app.js` 在 `updateInsertButtons()`、`updateShapeToolButton()` 与图片来源选择后调用它；`ui.renderAll()` 已经经由 `updateInsertButtons()` 覆盖常见选择变化。
- 备选：在 `app.js` 写图标映射并用 `innerHTML` 注入。会把 SVG 路径复制进脚本，且绕过菜单这个唯一来源。

### 3. 图形激活动作单一化：`toggle` 与“菜单选择”分开

从 `toggleShapeTool` 抽出一条“确保激活”路径，语义为：

```
activateShapeTool():
  无当前页 -> 返回
  已在本页激活 -> 直接返回（不重新锁定落点、不退出）
  解析 insertTarget（背景落点被禁用 -> toast，返回）
  锁定 target/pageId、清预览、选区转为 page
  按下态 + 十字光标 + 落点提示
```

- 主按钮：`toggleShapeTool()` = 本页已激活 ? 退出 : `activateShapeTool()`。
- 菜单选择：新增 app 动作（如 `startShapeTool(kind)`）= 校验并写入 kind → `activateShapeTool()`。工具已激活时只切换类型，满足“不退出、不重新锁落点”。
- 备选：菜单选择直接调用 `toggleShapeTool()`。已激活时会把工具关掉，与“选类型即准备画”相反，否。
- 顺序：先写 kind 再激活，保证激活时的提示/图标使用新类型；激活失败时保留新的类型记忆，只给禁用提示，不进入绘制态（与主按钮失败路径一致）。

### 4. `aria-label` 只保留一个写入点

删除 `updateShapeToolButton()` 中的文案写入，把图形按钮标签并入 `updateInsertButtons()`：

```
添加图形（<类型>，<内容层|背景层>，拖拽绘制 / 单击插入，画一次即退出）
添加图片（来源：<来源名>，<内容层|背景层>，也可 Ctrl+V 粘贴）
```

`updateShapeToolButton()` 只保留 `aria-pressed`、`is-active`、`shape-tool-active` 光标类。这样无论 `renderAll` 与激活谁先谁后，标签都不会被旧文案覆盖；图标、标签、浮动提示由同一次更新一起刷新。

### 5. 图标显隐与尺寸

无论克隆还是回退，主按钮内始终只有一个可见 `<svg>`，尺寸 16×16，命中外框仍是 32×32；不新增布局节点、不改变工具条宽度。`pointer-events` 维持现状（提示委托挂在按钮上，事件目标为 svg 也能冒泡）。

## Risks / Trade-offs

- [反转既有决定：上一版图片分裂按钮特意让图标不随来源变化] → 本次用户明确要求，且 `editor-shell` 已要求“图标位反映当前默认来源”。用菜单里已有的文件/剪贴板/九宫格 glyph，用户已在同一菜单见过，学习成本低。
- [图标克隆依赖菜单 DOM] → glyph 缺失时静默保留现有图标；菜单是固定静态结构，删除项会同时删除该来源，不会出现“有来源无图标”的正常路径。
- [菜单选择即激活改变原有“只选类型”手感] → 菜单项本来就是执行语义（图片来源菜单选择即执行），同类操作对齐；`Esc` 仍是退出绘制态的统一出口，并在提示中保留说明。
- [每次选择都弹落点 toast 可能吵] → 沿用现有激活提示，只把类型并入文案；不改提示节奏。
- [禁用页上选择类型仍会改变类型记忆] → 与主按钮禁用时仍可切换类型一致；只影响下一次可用页面的默认类型，不写项目数据。
- [无自动化 UI 测试] → 纯视觉/交互改动不进入 `node --test`；以 `agent-browser` 断言图标 `data-*`/SVG 特征、`aria-label`、按下态与激活后的创建行为，并跑现有回归确认无副作用。

## Migration Plan

纯前端、无数据与持久化变化：一次部署生效。回滚 = 还原 `index.html`、`style.css`、`js/ui.js`、`js/app.js` 的改动；已保存项目不含任何新字段。
