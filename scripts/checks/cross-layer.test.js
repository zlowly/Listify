'use strict';

/*
 * model.elementToBackgroundItem / model.backgroundItemToElement 的纯逻辑回归。
 * 运行：node --test scripts/checks/cross-layer.test.js
 *
 * 覆盖 add-cross-layer-move 规格的转换契约：none ↔ 固定矩形互转、响应式
 * fit 固化、效果与字段保留、歌单区块排除、被覆盖页双向拦截。
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const loader = require('./loader.js');

const L = loader.load();
const model = L.model;

function makeProject(overrides) {
  return Object.assign({
    id: 'p1',
    pageSize: { width: 1080, height: 1920 },
    margins: { top: 80, right: 80, bottom: 80, left: 80 },
    globalBackgroundPageId: null,
    playlist: { categories: [] },
    pages: []
  }, overrides || {});
}

function makePage(elements, background, id) {
  return {
    id: id || 'page-1',
    background: Object.assign({ color: '#ffffff', items: [] }, background || {}),
    elements: elements || []
  };
}

test('图片元素转背景条目：none 矩形 + 旋转 + keepRatio + 效果', function () {
  const project = makeProject();
  const page = makePage();
  const element = {
    id: 'el-1',
    type: 'image',
    x: 100, y: 200, width: 300, height: 150,
    assetId: 'asset-1',
    keepRatio: false,
    rotation: 15,
    opacity: 0.8, blur: 2, brightness: 1.2, hue: 45,
    fadeMode: 'linear', fadeAngle: 90,
    crop: { left: 10, top: 0, right: 20, bottom: 0 }
  };
  const result = model.elementToBackgroundItem(project, page, element);
  assert.equal(result.ok, true);
  assert.equal(result.value.kind, 'image');
  assert.equal(result.value.id, 'el-1');
  assert.equal(result.value.assetId, 'asset-1');
  assert.equal(result.value.fit, 'none');
  assert.equal(result.value.x, 100);
  assert.equal(result.value.y, 200);
  assert.equal(result.value.width, 300);
  assert.equal(result.value.height, 150);
  assert.equal(result.value.rotation, 15);
  assert.equal(result.value.keepRatio, false);
  assert.equal(result.value.opacity, 0.8);
  assert.equal(result.value.blur, 2);
  assert.equal(result.value.brightness, 1.2);
  assert.equal(result.value.hue, 45);
  assert.equal(result.value.fadeMode, 'linear');
  assert.deepEqual(result.value.crop, { left: 10, top: 0, right: 20, bottom: 0 });
  assert.equal('type' in result.value, false, '背景条目不应携带 type 字段');
});

test('none 背景图片转出为固定矩形，旋转与效果保留，互转往返一致', function () {
  const project = makeProject();
  const page = makePage();
  const item = {
    id: 'bgimg-1',
    kind: 'image',
    assetId: 'asset-2',
    fit: 'none',
    x: 50, y: 60, width: 400, height: 200,
    rotation: 30,
    keepRatio: false,
    opacity: 0.5, hue: 120,
    crop: { left: 5, top: 5, right: 0, bottom: 0 }
  };
  const toElement = model.backgroundItemToElement(project, page, item);
  assert.equal(toElement.ok, true);
  assert.equal(toElement.value.type, 'image');
  assert.equal(toElement.value.id, 'bgimg-1');
  assert.equal(toElement.value.x, 50);
  assert.equal(toElement.value.y, 60);
  assert.equal(toElement.value.width, 400);
  assert.equal(toElement.value.height, 200);
  assert.equal(toElement.value.rotation, 30);
  assert.equal(toElement.value.keepRatio, false);
  assert.equal(toElement.value.opacity, 0.5);
  assert.equal(toElement.value.hue, 120);
  assert.deepEqual(toElement.value.crop, { left: 5, top: 5, right: 0, bottom: 0 });
  // 往返：元素再转回背景条目，矩形与效果不变
  const roundTrip = model.elementToBackgroundItem(project, page, toElement.value);
  assert.equal(roundTrip.ok, true);
  assert.equal(roundTrip.value.x, 50);
  assert.equal(roundTrip.value.y, 60);
  assert.equal(roundTrip.value.width, 400);
  assert.equal(roundTrip.value.height, 200);
  assert.equal(roundTrip.value.rotation, 30);
  assert.equal(roundTrip.value.hue, 120);
  assert.deepEqual(roundTrip.value.crop, { left: 5, top: 5, right: 0, bottom: 0 });
  assert.equal('kind' in toElement.value, false, '内容元素不应携带 kind 字段');
});

test('响应式 fit 固化：按传入矩形固化为内容图片，不再携带 fit', function () {
  const project = makeProject();
  const page = makePage();
  const item = {
    id: 'bgimg-2',
    kind: 'image',
    assetId: 'asset-3',
    fit: 'cover',
    opacity: 0.6,
    fadeMode: 'off'
  };
  // 调用方（app.js）会传入 render.backgroundImageRect 计算出的实际呈现矩形
  const fitRect = { x: 0, y: 480, width: 1080, height: 810 };
  const result = model.backgroundItemToElement(project, page, item, fitRect);
  assert.equal(result.ok, true);
  assert.equal(result.value.type, 'image');
  assert.equal(result.value.x, 0);
  assert.equal(result.value.y, 480);
  assert.equal(result.value.width, 1080);
  assert.equal(result.value.height, 810);
  assert.equal(result.value.opacity, 0.6);
  assert.equal('fit' in result.value, false, '固化后不应携带 fit 字段');
  assert.equal(result.value.keepRatio, true);
});

test('四种响应式 fit 都以传入矩形固化（互转往返保持几何）', function () {
  const project = makeProject();
  const page = makePage();
  ['original', 'fill-width', 'fill-height', 'cover'].forEach(function (fit, index) {
    const item = { id: 'bgimg-fit-' + index, kind: 'image', assetId: 'a' + index, fit: fit };
    const rect = { x: 10 * index, y: 20 * index, width: 100 + index, height: 200 + index };
    const result = model.backgroundItemToElement(project, page, item, rect);
    assert.equal(result.ok, true, fit + ' 应可转出');
    assert.equal(result.value.x, rect.x);
    assert.equal(result.value.width, rect.width);
    assert.equal('fit' in result.value, false);
  });
});

test('fit 缺省矩形时固化为整页矩形', function () {
  const project = makeProject();
  const page = makePage();
  const item = { id: 'bgimg-x', kind: 'image', assetId: 'a', fit: 'fill-width' };
  const result = model.backgroundItemToElement(project, page, item);
  assert.equal(result.ok, true);
  assert.equal(result.value.x, 0);
  assert.equal(result.value.y, 0);
  assert.equal(result.value.width, 1080);
  assert.equal(result.value.height, 1920);
});

test('图形与文字条目跨层字段直拷', function () {
  const project = makeProject();
  const page = makePage();
  const shapeItem = {
    id: 'bgshape-1', kind: 'shape',
    x: 10, y: 20, width: 100, height: 50,
    shape: 'rect', angle: 60, radius: 8, mode: 'stroke', color: '#ff0000',
    strokeWidth: 3, rotation: 5, taper: 0
  };
  const shapeOut = model.backgroundItemToElement(project, page, shapeItem);
  assert.equal(shapeOut.ok, true);
  assert.equal(shapeOut.value.type, 'shape');
  assert.equal(shapeOut.value.angle, 60);
  assert.equal(shapeOut.value.radius, 8);
  assert.equal(shapeOut.value.color, '#ff0000');
  assert.equal('kind' in shapeOut.value, false);
  const back = model.elementToBackgroundItem(project, page, shapeOut.value);
  assert.equal(back.ok, true);
  assert.equal(back.value.kind, 'shape');
  assert.equal(back.value.angle, 60);

  const textItem = {
    id: 'bgtext-1', kind: 'text',
    x: 5, y: 15, width: 200, height: 40,
    text: '背景文字', style: { fontSize: 24, bold: true, color: '#123456' }
  };
  const textOut = model.backgroundItemToElement(project, page, textItem);
  assert.equal(textOut.ok, true);
  assert.equal(textOut.value.type, 'text');
  assert.equal(textOut.value.text, '背景文字');
  assert.equal(textOut.value.style.fontSize, 24);
  const textBack = model.elementToBackgroundItem(project, page, textOut.value);
  assert.equal(textBack.ok, true);
  assert.equal(textBack.value.kind, 'text');
  assert.equal(textBack.value.style.bold, true);
});

test('歌单分类区块不可跨层：双向都拒绝', function () {
  const project = makeProject();
  const page = makePage();
  const block = {
    id: 'el-cat', type: 'category', category: '流行',
    x: 80, y: 80, width: 920, tables: []
  };
  const toBg = model.elementToBackgroundItem(project, page, block);
  assert.equal(toBg.ok, false);
  assert.equal(toBg.reason, '歌单区块只能留在内容层。');
  // 背景条目本身不区分歌单，但内容元素分类块被入口拦截即可（规格：歌单区块永远留在内容层）
  const item = { id: 'bgimg-y', kind: 'image', assetId: 'a', fit: 'none', x: 0, y: 0, width: 10, height: 10 };
  assert.equal(model.backgroundItemToElement(project, page, item).ok, true);
});

test('被覆盖页双向拦截：跨层移入与移出都返回 reason 文案', function () {
  const project = makeProject();
  const source = makePage([{ id: 'e1', type: 'text' }], { items: [] }, 'page-src');
  const covered = makePage([], { items: [] }, 'page-1');
  project.pages = [covered, source];
  project.globalBackgroundPageId = 'page-src';

  const element = { id: 'e1', type: 'text', x: 0, y: 0, width: 10, height: 10, text: 't' };
  const moveIn = model.elementToBackgroundItem(project, covered, element);
  assert.equal(moveIn.ok, false);
  assert.equal(moveIn.reason, '全局背景生效中，请先取消全局背景。');

  const item = { id: 'bg-1', kind: 'shape', x: 0, y: 0, width: 10, height: 10, shape: 'rect' };
  const moveOut = model.backgroundItemToElement(project, covered, item);
  assert.equal(moveOut.ok, false);
  assert.equal(moveOut.reason, '全局背景生效中，请先取消全局背景。');

  // 来源页不受拦截
  assert.equal(model.elementToBackgroundItem(project, source, { id: 'e2', type: 'shape', x: 0, y: 0 }).ok, true);
  // 未启用全局时正常
  const plain = makePage([], { items: [] }, 'page-2');
  project.globalBackgroundPageId = null;
  project.pages = [plain];
  assert.equal(model.backgroundItemToElement(project, plain, { id: 'b2', kind: 'image', assetId: 'a', fit: 'none', x: 0, y: 0, width: 5, height: 5 }).ok, true);
});

test('非法入参安全返回', function () {
  const project = makeProject();
  const page = makePage();
  assert.equal(model.elementToBackgroundItem(project, page, null).ok, false);
  assert.equal(model.elementToBackgroundItem(project, page, { type: 'unknown' }).ok, false);
  assert.equal(model.backgroundItemToElement(project, page, null).ok, false);
  assert.equal(model.backgroundItemToElement(project, page, { id: 'x', kind: 'unknown' }).ok, false);
});

/* ---------- 背景图片翻转字段（add-background-image-flip） ---------- */

test('createBackgroundImage 默认翻转字段为 false', function () {
  const item = model.createBackgroundImage('asset-1', 'none');
  assert.equal(item.flipH, false);
  assert.equal(item.flipV, false);
});

test('背景图片翻转随跨层移动保留：背景→内容→背景 往返一致', function () {
  const project = makeProject();
  const page = makePage();
  const item = {
    id: 'bgimg-flip', kind: 'image', assetId: 'a1', fit: 'none',
    x: 10, y: 20, width: 100, height: 50,
    rotation: 15, flipH: true, flipV: false,
    opacity: 0.7, hue: 30
  };
  // 背景图片 → 内容元素：翻转保留
  const toElement = model.backgroundItemToElement(project, page, item);
  assert.equal(toElement.ok, true);
  assert.equal(toElement.value.type, 'image');
  assert.equal(toElement.value.flipH, true);
  assert.equal(toElement.value.flipV, false);
  assert.equal(toElement.value.rotation, 15);
  // 内容元素 → 背景条目：翻转仍保留
  const back = model.elementToBackgroundItem(project, page, toElement.value);
  assert.equal(back.ok, true);
  assert.equal(back.value.kind, 'image');
  assert.equal(back.value.flipH, true);
  assert.equal(back.value.flipV, false);
  assert.equal(back.value.rotation, 15);
});

test('响应式 fit 背景图片转出时翻转字段也保留', function () {
  const project = makeProject();
  const page = makePage();
  const item = {
    id: 'bgimg-fit-flip', kind: 'image', assetId: 'a2', fit: 'cover',
    flipH: false, flipV: true
  };
  const rect = { x: 0, y: 100, width: 800, height: 600 };
  const result = model.backgroundItemToElement(project, page, item, rect);
  assert.equal(result.ok, true);
  assert.equal(result.value.flipV, true);
  assert.equal(result.value.flipH, false);
});

test('旧背景条目缺翻转字段按未翻转处理（零迁移）', function () {
  const project = makeProject();
  const page = makePage();
  // 模拟旧项目文件：背景图片无 flipH/flipV 字段
  const legacy = {
    id: 'bgimg-legacy', kind: 'image', assetId: 'a', fit: 'none',
    x: 0, y: 0, width: 10, height: 10, rotation: 0, keepRatio: true
  };
  assert.equal(legacy.flipH === true, false);
  assert.equal(legacy.flipV === true, false);
  const result = model.backgroundItemToElement(project, page, legacy);
  assert.equal(result.ok, true);
  // 转出后翻转字段为 false（缺字段兜底）
  assert.equal(result.value.flipH === true, false);
  assert.equal(result.value.flipV === true, false);
});
