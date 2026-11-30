'use strict';

/*
 * js/shape.js 纯几何回归：内角、偏移、圆角/边框上限、轮廓与命中。
 * 运行：node --test scripts/checks/shape.test.js
 */

const test = require('node:test');
const assert = require('node:assert/strict');

const loader = require('./loader.js');
const L = loader.load();
const shape = L.shape;

function near(actual, expected, tolerance, message) {
  assert.ok(Math.abs(actual - expected) <= (tolerance == null ? 1e-6 : tolerance),
    (message || '') + ' 期望 ' + expected + '，实际 ' + actual);
}

test('图形默认值：方形、90°、实心、240×240、不引用资产', function () {
  const element = shape.createShapeElement(10, 20);
  assert.equal(element.type, 'shape');
  assert.equal(element.kind, undefined);
  assert.equal(element.assetId, undefined);
  assert.equal(element.shape, 'rect');
  assert.equal(element.angle, 90);
  assert.equal(element.mode, 'fill');
  assert.equal(element.color, '#333333');
  assert.equal(element.radius, 0);
  assert.equal(element.strokeWidth, 8);
  assert.equal(element.opacity, 1);
  assert.equal(element.width, 240);
  assert.equal(element.height, 240);
  assert.match(element.id, /^shape/);

  const background = shape.createBackgroundShape(0, 0, 100, 80);
  assert.equal(background.kind, 'shape');
  assert.equal(background.type, undefined);
  assert.equal(background.id.indexOf('bgshape'), 0);
});

test('平行四边形内角：可达范围、偏移量与倾斜方向', function () {
  const squareRange = shape.quadAngleRange(240, 240);
  near(squareRange.min, 45.11961523230403);
  near(squareRange.max, 134.88038476769597);
  const singleColumn = shape.quadAngleRange(1, 240);
  assert.equal(singleColumn.min, 90);
  assert.equal(singleColumn.max, 90);

  near(shape.clampQuadAngle(240, 240, 30), squareRange.min);
  near(shape.clampQuadAngle(240, 240, 150), squareRange.max);
  near(shape.clampQuadAngle(240, 120, 120), 120);

  const left = shape.quadOffset(240, 240, 60);
  assert.equal(left.lean, 'left');
  near(left.offset, 240 * Math.tan(Math.PI / 6));
  const right = shape.quadOffset(240, 240, 120);
  assert.equal(right.lean, 'right');
  near(right.offset, 240 * Math.tan(Math.PI / 6));
  const rightAngle = shape.quadOffset(240, 240, 90);
  assert.equal(rightAngle.lean, 'none');
  assert.equal(rightAngle.offset, 0);

  const sides = shape.quadSides(240, 120, 120);
  near(sides.a, 240 - 120 / Math.sqrt(3));
  near(sides.b, 120 / Math.sin(Math.PI / 3));
});

test('平行四边形顶点：左倾与右倾都填满外接框', function () {
  const left = shape.outlinePoints(shape.shapeOutline({
    shape: 'rect', width: 240, height: 240, angle: 60, radius: 0
  }));
  assert.equal(left.length, 4);
  const leftOffset = 240 * Math.tan(Math.PI / 6);
  near(left[0].x, -120);
  near(left[0].y, -120);
  near(left[1].x, 120 - leftOffset);
  near(left[1].y, -120);
  near(left[2].x, 120);
  near(left[2].y, 120);
  near(left[3].x, leftOffset - 120);
  near(left[3].y, 120);

  const right = shape.outlinePoints(shape.shapeOutline({
    shape: 'rect', width: 240, height: 240, angle: 120, radius: 0
  }));
  assert.equal(right.length, 4);
  near(right[0].x, leftOffset - 120);
  near(right[0].y, -120);
  near(right[1].x, 120);
  near(right[1].y, -120);
  near(right[2].x, 120 - leftOffset);
  near(right[2].y, 120);
  near(right[3].x, -120);
  near(right[3].y, 120);
});

test('圆角上限：矩形与平行四边形的正/负范围', function () {
  const rect = { shape: 'rect', width: 240, height: 160, angle: 90, radius: 0 };
  assert.equal(shape.shapeInradius(rect), 80);
  assert.equal(shape.shapeConcaveLimit(rect), 80);

  const parallelogram = { shape: 'rect', width: 240, height: 120, angle: 120, radius: 0 };
  near(shape.shapeInradius(parallelogram), 60);
  const sides = shape.quadSides(240, 120, 120);
  near(shape.shapeConcaveLimit(parallelogram), Math.min(sides.a, sides.b) / 2);

  const lean = { shape: 'rect', width: 240, height: 240, angle: 60, radius: 0 };
  near(shape.shapeInradius(lean), Math.sin(Math.PI / 3) * (240 - 240 * Math.tan(Math.PI / 6)) / 2);
  near(shape.shapeConcaveLimit(lean), (240 - 240 * Math.tan(Math.PI / 6)) / 2);

  const circle = { shape: 'circle', width: 200, height: 100, radius: 0 };
  assert.equal(shape.shapeInradius(circle), 50);
});

test('clampShape：宽高、枚举、内角、带符号圆角与边框厚度', function () {
  const item = shape.clampShape({
    shape: 'unknown',
    mode: 'unknown',
    width: 0,
    height: -10,
    color: '',
    angle: 30,
    radius: 999,
    strokeWidth: 999,
    opacity: 3,
    blur: -2
  });
  assert.equal(item.shape, 'rect');
  assert.equal(item.mode, 'fill');
  assert.equal(item.width, 1);
  assert.equal(item.height, 1);
  assert.equal(item.angle, 90);
  assert.equal(item.color, '#333333');
  assert.equal(item.radius, 0.5);
  assert.equal(item.strokeWidth, 0.5);
  assert.equal(item.opacity, 1);
  assert.equal(item.blur, 0);

  const negative = shape.clampShape({ shape: 'rect', width: 200, height: 100, angle: 90, radius: -999 });
  assert.equal(negative.radius, -50);

  const positive = shape.clampShape({ shape: 'rect', width: 200, height: 200, angle: 30, radius: 999 });
  near(positive.angle, shape.quadAngleRange(200, 200).min);
  near(positive.radius, shape.shapeInradius(positive));

  const circle = shape.clampShape({ shape: 'circle', width: 200, height: 100, angle: 30 });
  assert.equal(circle.angle, 90);
});

test('宽高变化导致角度越界时自动夹取', function () {
  const item = { shape: 'rect', width: 60, height: 240, angle: 60 };
  shape.clampShape(item);
  near(item.angle, shape.quadAngleRange(60, 240).min);
  assert.ok(item.angle > 60);
});

test('轮廓：直角、外凸圆角与内凹圆角都闭合且不超出外接框', function () {
  const plain = shape.shapeOutline({ shape: 'rect', width: 200, height: 100, angle: 90, radius: 0 });
  assert.equal(plain.commands.length, 4);
  assert.ok(plain.commands.every(function (command) { return command.type === 'line'; }));

  const rounded = shape.shapeOutline({ shape: 'rect', width: 200, height: 100, angle: 90, radius: 20 });
  assert.equal(rounded.commands.filter(function (command) { return command.type === 'arc'; }).length, 4);
  assert.equal(rounded.commands.filter(function (command) { return command.type === 'line'; }).length, 4);

  const concave = shape.shapeOutline({ shape: 'rect', width: 200, height: 200, angle: 120, radius: -30 });
  assert.equal(concave.commands.filter(function (command) { return command.type === 'arc'; }).length, 4);
  assert.equal(concave.commands.filter(function (command) { return command.type === 'line'; }).length, 4);

  shape.outlinePoints(concave).forEach(function (point) {
    assert.ok(Math.abs(point.x) <= 100 + 1e-6);
    assert.ok(Math.abs(point.y) <= 100 + 1e-6);
  });
});

test('命中：平行四边形空白角、正圆角外侧与负圆角缺口都不命中', function () {
  const left = { shape: 'rect', width: 200, height: 200, angle: 60, radius: 0 };
  assert.equal(shape.shapeContains(left, 0, 0), true);
  assert.equal(shape.shapeContains(left, 95, -95), false);
  assert.equal(shape.shapeContains(left, -95, 95), false);

  const right = { shape: 'rect', width: 200, height: 200, angle: 120, radius: 0 };
  assert.equal(shape.shapeContains(right, -95, -95), false);
  assert.equal(shape.shapeContains(right, 95, 95), false);

  const rounded = { shape: 'rect', width: 200, height: 200, angle: 90, radius: 30 };
  assert.equal(shape.shapeContains(rounded, 0, 0), true);
  assert.equal(shape.shapeContains(rounded, 70, 70), true);
  assert.equal(shape.shapeContains(rounded, 98, 98), false);

  const concave = { shape: 'rect', width: 200, height: 200, angle: 90, radius: -30 };
  assert.equal(shape.shapeContains(concave, 0, 0), true);
  assert.equal(shape.shapeContains(concave, 95, 95), false);
  assert.equal(shape.shapeContains(concave, 60, 60), true);
});

test('命中：圆形按椭圆方程，外接框四角不命中', function () {
  const circle = { shape: 'circle', width: 200, height: 100, strokeWidth: 8 };
  assert.equal(shape.shapeContains(circle, 0, 0), true);
  assert.equal(shape.shapeContains(circle, 60, 20), true);
  assert.equal(shape.shapeContains(circle, 98, 48), false);
  assert.equal(shape.shapeContains(circle, 90, 47), false);
});

test('命中：直线为框内水平中线带，厚度即框高', function () {
  const line = { shape: 'line', width: 200, height: 8, strokeWidth: 8 };
  assert.equal(shape.shapeContains(line, 0, 0), true);
  assert.equal(shape.shapeContains(line, 80, 2), true);
  assert.equal(shape.shapeContains(line, 80, 10), false);
  assert.equal(shape.shapeContains(line, -90, -90), false);
});

test('夹取：line 框高同步线粗、厚度上限为线长一半，非 line 删除 taper', function () {
  const line = { shape: 'line', width: 200, height: 8, strokeWidth: 20, radius: 5, taper: -5 };
  shape.clampShape(line);
  assert.equal(line.radius, 0);
  assert.equal(line.height, 20);
  assert.equal(line.strokeWidth, 20);
  assert.equal(line.taper, 0);

  const thick = { shape: 'line', width: 200, height: 8, strokeWidth: 300 };
  shape.clampShape(thick);
  assert.equal(thick.strokeWidth, 100);
  assert.equal(thick.height, 100);

  const rect = { shape: 'rect', width: 200, height: 100, angle: 90, taper: 10 };
  shape.clampShape(rect);
  assert.equal('taper' in rect, false);
});
