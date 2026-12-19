# Tasks

## 1. 模型与图层动作

- [x] 1.1 在 `js/model.js` 新增纯逻辑 `planDisplayInsert(list, targetId, placement)`（before = 显示序在目标之上、模型下标 targetIndex + 1；after = targetIndex；目标缺失或非法返回 null），并导出；验证：在 `scripts/checks/model.test.js` 补首行/末行/空列表/非法参数用例，`node --test scripts/checks/*.test.js` 通过。
- [x] 1.2 在 `js/app.js` 让 `moveLayerToBackground(id, anchor)` 与 `moveBackgroundItemToContent(itemId, anchor)` 接受可选 `anchor = { id, placement }`：转换后用 `planDisplayInsert` 插入目标列表对应位置，缺省仍追加到列表末尾（组头行置顶）；保持一次 `pushUndo`、选中新对象与既有 toast；验证：Node 回归中跨层转换拒绝分类块与被覆盖页的既有用例保持通过，浏览器走查确认插入位置与撤销记录数。
- [x] 1.3 确认分类块进入背景层的所有入口均被拒绝：`layerDropTargetId` 对分类块返回背景侧落点，模型转换入口（`elementToBackgroundItem` / `crossLayerBlocked`）继续返回拒绝原因；验证：`node --test scripts/checks/cross-layer.test.js` 的分类区块拒绝用例通过。

## 2. 图层面板拖拽与按钮

- [x] 2.1 在 `js/ui.js` 移除内容行 `data-cross-move="to-background"` 与背景条目行 `data-cross-move="to-content"` 按钮的渲染及点击绑定，保留上移/下移按钮；验证：渲染后的图层行不含 `[data-cross-move]`，上移/下移仍可用。
- [x] 2.2 在 `js/ui.js` 让分类块行也可在主控件上发起拖拽（`draggable="true"`），更新 `aria-label` 说明拖动可调整层级；验证：分类块行可拖拽，动作按钮上按下指针不发起拖动。
- [x] 2.3 扩展 `js/ui.js` 的 `layerDropTargetId` 与 dragover/drop：内容行落到任意背景条目子行的上半/下半、背景条目子行落到任意内容行的上半/下半均返回插入落点并显示插入线（`drop-before` / `drop-after`），drop 时调用带 `anchor` 的跨层动作；拖到「背景层」/「内容层」组头行仍返回置顶落点并高亮 `drop-into`；同侧组头行、被覆盖页的跨层、分类块拖向背景侧返回 null 且不显示任何落点指示；验证：浏览器走查以下场景均符合规格：内容行跨层插入背景列表指定位置、背景条目跨层插入内容列表指定位置、跨层落在首/末位置、组头行置顶、空列表经组头行落位、分类块不可跨入背景层、被覆盖页跨层被拦截。
- [x] 2.4 更新 `js/dev-checks.js`：用「图层行不存在 `[data-cross-move]`、分类块行 `draggable="true"`」替代原跨层按钮断言；验证：浏览器控制台运行 `L.devChecks` 全部通过。

## 3. 背景文字画布几何与交互

- [x] 3.1 在 `js/render.js` 暴露统一的背景条目几何函数（`kind === 'text'` 高度取 `layout.layoutText(item).height`，不读持久化 `height`），并让 `hitTestBackground` 与 `app.backgroundItemBounds` 复用它；验证：Node 回归覆盖文字高度随字号/换行变化，浏览器中选中背景文字后选择框可见、文字范围内可命中。
- [x] 3.2 在 `js/app-chrome.js` 修正 `drawBackgroundSelection` 与 `handleAt` 对背景文字的处理：使用统一几何绘制选择框，只画左/右宽度手柄、不画旋转手柄；验证：选中背景文字时只出现左右中点手柄，无旋转手柄。
- [x] 3.3 在 `js/app-interactions.js` 的背景拖拽与缩放分支中，对 `kind === 'text'` 按文字处理：拖动修改 `x/y`，宽度手柄只改 `x/width`（不写 `height`/`keepRatio`），撤销与提示文案使用“背景文字”；验证：浏览器拖动与改宽背景文字正常，撤销标签正确，一次操作一条撤销记录。
- [x] 3.5 背景文字画布拖拽与改宽挂接与自由文字一致的吸附（`attachBackgroundTextSnap` + `applyBackgroundTextWidthSnap`，`move-background` 路径补 `startBounds`）；验证：浏览器拖近页边距吸附到目标线并显示参考线、Alt 临时关闭、无档不吸附、背景图形不吸附、一次吸附拖动一条撤销。
- [x] 3.4 补充 `scripts/checks/` 中背景文字高度与命中几何用例；验证：`node --test scripts/checks/*.test.js` 全绿。

## 4. 验证

- [x] 4.1 浏览器完整走查：打开页面后拖内容图片/文字/图形到背景列表的中间、顶部、底部位置；拖背景条目到内容列表各位置；分类块在内容列表内拖拽换序并尝试拖入背景层；在被全局背景覆盖的页面尝试跨层拖拽；选中背景文字确认选择框、命中、拖动、左右手柄改宽及无旋转手柄；每步确认插入线/组头高亮、撤销记录数、选中态、刷新后顺序恢复；验证：全流程无异常，`node --test scripts/checks/*.test.js` 通过。

## Workflow follow-up

- 走查确认正常后归档变更。
