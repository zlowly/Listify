'use strict';

/*
 * js/render.js 中缩略图色相助手的纯逻辑回归。
 * 运行：node --test scripts/checks/render.test.js
 *
 * 这里只覆盖 `L.render.hueFilter` 的归一化与滤镜串格式；画布绘制、
 * 图层 DOM 与真实 CSS 滤镜渲染不在 Node 边界内。
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const loader = require('./loader.js');

const L = loader.load();

test('render.hueFilter：已导出', function () {
  assert.equal(typeof L.render.hueFilter, 'function');
});

test('render.hueFilter：非零有限值换算为 hue-rotate', function () {
  assert.equal(L.render.hueFilter({ hue: 90 }), 'hue-rotate(90deg)');
  assert.equal(L.render.hueFilter({ hue: -45 }), 'hue-rotate(-45deg)');
  // 字符串数字按既有 finiteOr 归一化规则接受。
  assert.equal(L.render.hueFilter({ hue: '180' }), 'hue-rotate(180deg)');
});

test('render.hueFilter：0、缺失与非法值返回空串（保持原图外观）', function () {
  assert.equal(L.render.hueFilter({}), '');
  assert.equal(L.render.hueFilter({ hue: 0 }), '');
  assert.equal(L.render.hueFilter({ hue: 'abc' }), '');
  assert.equal(L.render.hueFilter({ hue: null }), '');
  assert.equal(L.render.hueFilter(null), '');
});

test('render.backgroundItemBounds：已导出，背景文字高度由文字布局实时推导', function () {
  assert.equal(typeof L.render.backgroundItemBounds, 'function');
  const pageSize = { width: 600, height: 800 };
  const style = { fontFamily: 'sans-serif', fontSize: 24, color: '#000', lineHeight: 1.4 };
  const base = { kind: 'text', x: 5, y: 6, width: 300, text: '短', style: style };
  const normal = L.render.backgroundItemBounds(base, pageSize);
  assert.equal(normal.x, 5);
  assert.equal(normal.y, 6);
  assert.equal(normal.width, 300);
  assert.ok(normal.height > 0);

  // 字号变大后高度实时变化
  const bigger = L.render.backgroundItemBounds({
    kind: 'text', x: 5, y: 6, width: 300, text: '短',
    style: Object.assign({}, style, { fontSize: 40 })
  }, pageSize);
  assert.ok(bigger.height > normal.height);

  // 换行后高度实时变化
  const multiline = L.render.backgroundItemBounds({
    kind: 'text', x: 5, y: 6, width: 300, text: '短\n换行', style: style
  }, pageSize);
  assert.ok(multiline.height > normal.height);
});

test('render.backgroundItemBounds：背景文字忽略持久化的 height 字段', function () {
  const pageSize = { width: 600, height: 800 };
  const item = {
    kind: 'text', x: 2, y: 3, width: 200, text: '文字', height: 999,
    style: { fontFamily: 'sans-serif', fontSize: 24, color: '#000', lineHeight: 1.4 }
  };
  const bounds = L.render.backgroundItemBounds(item, pageSize);
  assert.equal(bounds.height, L.layout.layoutText(item).height);
  assert.notEqual(bounds.height, 999);
});

test('render.backgroundItemBounds：图形与图片沿用各自几何', function () {
  const pageSize = { width: 600, height: 800 };
  const shape = { kind: 'shape', x: 1, y: 2, width: 30, height: 40 };
  const shapeBounds = L.render.backgroundItemBounds(shape, pageSize);
  assert.equal(shapeBounds.x, 1);
  assert.equal(shapeBounds.y, 2);
  assert.equal(shapeBounds.width, 30);
  assert.equal(shapeBounds.height, 40);
  const image = { kind: 'image', fit: 'none', x: 10, y: 20, width: 100, height: 50 };
  const imageBounds = L.render.backgroundItemBounds(image, pageSize);
  assert.equal(imageBounds.x, 10);
  assert.equal(imageBounds.y, 20);
  assert.equal(imageBounds.width, 100);
  assert.equal(imageBounds.height, 50);
  const missing = L.render.backgroundItemBounds(null, pageSize);
  assert.equal(missing.width, 0);
  assert.equal(missing.height, 0);
});

test('render.hitTestBackground：背景文字按实时高度命中', function () {
  const project = L.model.createDefaultProject();
  const page = project.pages[0];
  const item = L.model.createBackgroundText(project, '背景文字');
  item.x = 300;
  item.y = 900;
  item.width = 360;
  // 旧数据中残留的 height 不得扩大命中范围
  item.height = 999;
  page.background.items = [item];
  const height = L.render.backgroundItemBounds(item, project.pageSize).height;

  const inside = L.render.hitTestBackground(project, page, 380, 930);
  assert.ok(inside);
  assert.equal(inside.item, item);

  // 超出实时布局高度的位置不命中
  assert.equal(L.render.hitTestBackground(project, page, 380, 900 + height + 10), null);
  // 左右越界不命中
  assert.equal(L.render.hitTestBackground(project, page, 290, 930), null);
  assert.equal(L.render.hitTestBackground(project, page, 670, 930), null);
});
