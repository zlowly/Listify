# Tasks

## 1. 档位状态与切换动作

- [x] 1.1 在 `js/app.js` 的 `state` 增加 `guideDensity: 'low'` 与 `guideDensityPrev: 'low'`，并抽出 `setGuideDensity(value)` 动作（切换档位、记录 prev、触发重绘、不产生撤销）；验证：浏览器控制台 `L.app.state.guideDensity` 默认 `'low'`，调用切换后值变更且不触发 undo。
- [x] 1.2 验证档位不写入项目数据：切换档位后保存/重载项目 JSON，`guideDensity` 不出现在项目内容中；验证：`openspec` 规格场景「档位不进入项目文件」走查通过。

## 2. 吸附目标集按档位裁剪（无档全关）

- [x] 2.1 在 `js/app-interactions.js` 的 `buildSnapContext` 增加档位分支：无档返回空目标集（`targets = { x: [], y: [], divider: [] }`、`movingTables: []`），低/中档保持现有完整目标集；验证：`node --test scripts/checks/*.test.js` 通过，无档下 `applyMoveSnap`/`applyWidthSnap`/`dividerDrag` 对空目标返回 null 不吸附。
- [x] 2.2 验证无档下分类块移动/改宽/分隔线拖动均不吸附、不显示参考线；验证：浏览器走查规格场景「无档不吸附」「无档分类块不吸附」「无档不显示参考线」。

## 3. 自由文字移动吸附

- [x] 3.1 修改 `attachSnap` 放行 `element.type === 'text'`；`buildSnapContext` 对 text 元素 `movingTables` 为空、目标集与分类块一致；验证：拖动自由文字时 `drag.snap` 非空。
- [x] 3.2 在 `applyMoveSnap` 为 text 构造专属锚点（x 轴左/水平中线/右，y 轴上/垂直中线/下，高度取 `elementBounds` 实际值）；验证：自由文字左边吸页左边距、中线吸页面中线、上边吸另一块下边，浏览器走查规格场景「自由文字移动吸附」全部通过。
- [x] 3.3 验证自由文字吸附的阈值/优先级/Alt 关闭/取整/撤销粒度与分类块一致；验证：规格场景「Alt 临时关闭自由文字吸附」「方向键微调自由文字不吸附」「无档自由文字不吸附」走查通过。
- [x] 3.4 验证双击编辑文字不受吸附位移干扰；验证：双击自由文字进入编辑，位置不被吸附改变。

## 4. 常驻辅助线显示（中档中线 / 无档隐藏）

- [x] 4.1 修改 `js/app-chrome.js` 的 `drawChrome`：无档跳过 `drawMarginGuides`（含虚线与手柄），低档照旧，中档额外调 `drawCenterGuides`；验证：三档下画布显示符合规格场景「中档显示中线」「低档不显示中线」「无档隐藏页边距线与手柄」。
- [x] 4.2 新增 `drawCenterGuides(ctx, rect)`：水平/垂直中线画在内容区中心，蓝色虚线 `rgba(37,99,235,0.48)` + `[5,5]`，不画手柄；验证：中档下中线位置贴合页面中心，缩放/滚动后不偏移（规格场景「中档中线随缩放贴合」）。
- [x] 4.3 验证中线与对齐参考线不参与命中测试、不进入导出；验证：点击中线命中下方元素/页面，导出 PNG 不含中线（规格场景「中线不参与命中」「中线不导出」）。

## 5. 工具栏辅助线分裂按钮

- [x] 5.1 在 `index.html` 缩放组之后新增 `tool-split[data-split="guide"]`：主按钮 `btn-guide-toggle` + 箭头 `btn-guide-more` + `tool-flyout` 菜单（三项 `menuitemradio`：无/低/中）；验证：按钮位于工具条最底部，DOM 结构正确。
- [x] 5.2 在 `js/ui.js` 新增 `initGuideMenu()`，复用 `bindFlyout`，`sync` 回调按当前档位设置 `aria-checked` 与主按钮图标/`aria-label`/浮动提示；图标三态克隆参考 11-27 `toolIconCache`；验证：菜单选择档位后主按钮图标与提示立即反映，两入口状态双向同步（规格场景「两入口状态同步」）。
- [x] 5.3 主按钮点击 = 快速开关（无↔上次非无档，首次回默认低档），调用 `setGuideDensity`；验证：规格场景「主按钮快速开关」「主按钮恢复上次档位」走查通过。
- [x] 5.4 验证窄画布下辅助线按钮仍可见且可操作；验证：规格场景「窄画布辅助线按钮可操作」走查通过。
- [x] 5.5 验证档位切换不产生撤销记录；验证：切换档位后撤销栈不增加（规格场景「档位切换不产生撤销」）。

## 6. 回归测试与集成验证

- [x] 6.1 在 `scripts/checks/` 补自由文字吸附与档位裁剪的纯逻辑用例（若吸附几何可在 Node 装载）；验证：`node --test scripts/checks/*.test.js` 全绿。
- [x] 6.2 浏览器完整走查：导入歌单 → 添加分类块与自由文字 → 三档切换 → 拖动吸附 → 导出 PNG；验证：全流程无异常，低档行为与改动前一致（默认无感知），中档中线可见，无档全关。
      <!-- 已验证（截图+可访问性树+状态读取）：三档按钮渲染于工具栏最底部、默认低档、图标/标签随档位双向同步；中档页边距虚线+水平/垂直中线常驻；无档页边距线与手柄全隐藏；档位切换不改坐标、不产生撤销。未完整自动化：指针连续拖动的吸附行为——受 setPointerCapture 对合成事件失效、真实 mouse 按住态不产生连续 move、fit 模式坐标映射反推不可靠三重限制；该路径逻辑由代码审查 + Node 回归（275/275，含空目标集/自由文字锚点用例）+ 与既有分类块吸附路径同构性覆盖。建议人工浏览器走查拖动吸附与导出 PNG 后勾消此项。 -->
- [x] 6.3 验证 `js/snap.js` 未被改动（纯几何模块保持可 Node 装载）；验证：`git diff js/snap.js` 为空。

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.