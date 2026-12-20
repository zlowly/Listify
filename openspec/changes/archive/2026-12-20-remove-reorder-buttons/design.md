# Design

## Context

见 proposal.md「Why」。当前换序有三处入口：图层面板内容行/背景子行的行内箭头（`ui.js` 的 `data-layer-move` / `data-bg-move`）、属性面板背景图动作分组（`ui-property-panel.js` 的 `prop-bg-move-up/down`）、图层面板拖拽（`layerDropTargetId` + `moveLayerTo` 等意图方法）。拖拽已完整覆盖同列表任意落位与跨层移动，前两处是纯冗余。约束：零构建单页应用、`openspec/specs/` 为行为唯一来源、Node 回归覆盖纯逻辑（`scripts/checks/*.test.js`）、`js/dev-checks.js` 为浏览器自检（不随 dist 发布）。

## Goals / Non-Goals

**Goals:**
- 删除两处按钮入口及其独占调用链，换序只剩拖拽一条路径，行为与撤销语义不变。
- 清理随之失效的导出与死代码，不留孤儿函数。
- 用 dev-checks 断言防回归（按钮不得重新出现）。

**Non-Goals:**
- 不改拖拽逻辑本身（`layerDropTargetId`、插入线、跨层转换、撤销边界全部原样）。
- 不新增任何键盘换序替代路径（用户已确认鼠标是硬前提，键盘漫游明确不要）。
- 不动 `.row-actions` / `.icon-btn` 样式（全局背景行 `→` 指示、属性面板翻转/字体删除/表格删除按钮仍在使用）。
- 不动歌单编辑器的歌名拖拽与分类行→画布拖拽（另一套 DnD，不在本次范围）。

## Decisions

1. **整链删除而非保留 `moveLayer` 等函数备用**：`moveLayer` 唯一调用方是 `data-layer-move` 绑定；`moveBackgroundItem` 唯一调用方是 `data-bg-move` 绑定与属性面板两按钮；`moveBackgroundImage` 包装已无任何调用方（仅导出）；`planStepMove` 唯一使用方是 `moveBackgroundItem`。保留死函数正是本次要消除的维护成本，故全部删除（含 `app.js` 两处导出、`app-backgrounds.js` 导出、`model.js` 导出）。备选「只删 UI 保留 API」被否：`L.app` 表面无外部消费者，留着就是孤儿代码。
2. **`moveBackgroundItemTo` / `moveBackgroundImageTo` 保留**：前者被图层面板拖拽落位调用（`ui.js:1054`），后者是其包装——实施时若确认 `moveBackgroundImageTo` 无调用方则一并删除，有则保留（以 grep 结果为准，不预设）。
3. **行渲染删除整段 `row-actions` span**：内容行与背景子行的动作 span 内只有换序按钮，删除后行尾无空白动作位（与规格「背景组行没有追加图片按钮」场景的「不留空白动作位」语义一致）；`bgGlobal` 行的 `row-actions`（装饰 `→`）保留不动。
4. **属性面板动作分组只删两个 move 按钮**：`propGroup('actions')` 内「替换图片」「删除图片」保留，分组结构不变；删除对应 `bind` 两行。
5. **dev-checks 扩展既有检查而非新增**：现有「图层拖拽与跨层按钮移除一致」检查已在断言 `[data-cross-move]` 不存在，同一处追加 `[data-layer-move]`、`[data-bg-move]`、`#prop-bg-move-up`、`#prop-bg-move-down` 不存在断言，改名涵盖新范围。
6. **Node 测试同步删减**：`model.test.js` 中 `planStepMove` 专项测试与「单元素与空列表」测试里的 `planStepMove` 断言行删除；`planDisplayMove` / `moveItem` 测试全部保留（拖拽路径仍依赖）。
7. **规格措辞用 MUST NOT 而非单纯删除**：editor-shell「图层列表拖拽换序」与「左侧歌单素材栏」改为「MUST NOT 提供行内换序按钮」，防止未来变更悄悄把按钮加回来；background-layer「背景图片编辑」同步收敛为拖拽单入口。

## Risks / Trade-offs

- [误删仍被引用的函数] → 实施时先全仓 grep 每个待删符号（`moveLayer|moveBackgroundItem|moveBackgroundImage|planStepMove|data-layer-move|data-bg-move|prop-bg-move`）确认引用清单，删后跑 `node --test scripts/checks/*.test.js` 与浏览器 dev-checks 双验证。
- [行尾布局变化影响视觉] → `row-actions` 删除后主控件 `flex:1` 自然占满，预期无视觉回归；浏览器打开逐行核对悬停/选中样式。
- [键盘用户失去单步换序] → 已确认为接受的取舍（鼠标硬前提）；规格改为 MUST NOT 是有意决策，非遗漏。
- [dist 构建受影响] → `build.sh` 纯拷贝，无引用待删文件，预期零影响；构建后 grep dist 确认无残留符号。

## Migration Plan

单次提交即可：代码 + 测试 + dev-checks + openspec 变更目录同 PR。回滚 = revert 该提交（无数据迁移、无存储格式变化、无项目文件 schema 变化）。