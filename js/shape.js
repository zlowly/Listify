(function () {
  'use strict';

  /*
   * 图形几何（方形 / 圆形 / 直线）的纯逻辑实现。
   *
   * 这一层不接触 DOM、canvas、存储与 L.app：渲染、校验、项目读写与 Node
   * 回归测试都复用同一份默认值、角度换算、圆角/边框上限和命中判断。
   * 坐标使用“图形局部坐标”，原点在图形外接框中心，y 轴向下。
   */

  const L = window.Listify = window.Listify || {};
  const EPSILON = 1e-9;

  const SHAPE_KINDS = ['rect', 'circle', 'line'];
  const SHAPE_MODES = ['fill', 'stroke'];
  const DEFAULT_SHAPE = {
    shape: 'rect',
    mode: 'fill',
    color: '#333333',
    angle: 90,
    radius: 0,
    strokeWidth: 8,
    taper: 0,
    opacity: 1,
    blur: 0,
    brightness: 1,
    hue: 0,
    fadeMode: 'off',
    fadeAngle: 0,
    fadePosition: 0,
    fadeWidth: 1,
    fadeTop: 0,
    fadeBottom: 1
  };

  function finite(value, fallback) {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  }

  function localSize(width, height) {
    return {
      width: Math.max(1, finite(width, 240)),
      height: Math.max(1, finite(height, 240))
    };
  }

  function normalizeShape(shape) {
    const source = shape && typeof shape === 'object' ? shape : {};
    const size = localSize(source.width, source.height);
    const kind = SHAPE_KINDS.indexOf(source.shape) >= 0 ? source.shape : 'rect';
    const line = kind === 'line';
    return {
      shape: kind,
      mode: SHAPE_MODES.indexOf(source.mode) >= 0 ? source.mode : 'fill',
      color: typeof source.color === 'string' && source.color ? source.color : DEFAULT_SHAPE.color,
      width: size.width,
      height: size.height,
      angle: kind === 'rect' ? clampQuadAngle(size.width, size.height, source.angle) : 90,
      radius: kind === 'line' ? 0 : finite(source.radius, 0),
      strokeWidth: finite(source.strokeWidth, DEFAULT_SHAPE.strokeWidth),
      taper: line ? Math.max(0, finite(source.taper, 0)) : 0
    };
  }

  function shapeBase() {
    return Object.assign({}, DEFAULT_SHAPE);
  }

  // 显示名称按几何而非类型：方形在非 90° 时就是平行四边形。
  function displayName(shape) {
    const value = normalizeShape(shape);
    if (value.shape === 'circle') return '圆形';
    if (value.shape === 'line') return '直线';
    return Math.round(value.angle) === 90 ? '方形' : '平行四边形';
  }

  function createShapeElement(x, y, width, height) {
    const size = localSize(width == null ? 240 : width, height == null ? 240 : height);
    return Object.assign(shapeBase(), {
      id: L.model.uid('shape'),
      type: 'shape',
      x: finite(x, 0),
      y: finite(y, 0),
      width: size.width,
      height: size.height,
      rotation: 0
    });
  }

  function createBackgroundShape(x, y, width, height) {
    const size = localSize(width == null ? 240 : width, height == null ? 240 : height);
    return Object.assign(shapeBase(), {
      id: L.model.uid('bgshape'),
      kind: 'shape',
      x: finite(x, 0),
      y: finite(y, 0),
      width: size.width,
      height: size.height,
      rotation: 0
    });
  }

  /* ---------- 平行四边形内角 ---------- */

  const RADIANS = Math.PI / 180;

  // 可达内角：水平边至少 1px。角度取外接框左上顶点的内角。
  function quadAngleRange(width, height) {
    const w = Math.max(1, finite(width, 1));
    const h = Math.max(1, finite(height, 1));
    const maxOffset = Math.max(0, w - 1);
    if (maxOffset <= 0) return { min: 90, max: 90 };
    const edge = Math.atan2(h, maxOffset) / RADIANS;
    return { min: edge, max: 180 - edge };
  }

  function clampQuadAngle(width, height, angle) {
    const range = quadAngleRange(width, height);
    return L.model.clamp(finite(angle, 90), range.min, range.max);
  }

  // 水平偏移量：90° 为 0；小于 90° 左倾，大于 90° 右倾。
  function quadOffset(width, height, angle) {
    const w = Math.max(1, finite(width, 1));
    const h = Math.max(1, finite(height, 1));
    const phi = clampQuadAngle(w, h, angle);
    if (Math.abs(phi - 90) < 1e-7) return { angle: 90, offset: 0, lean: 'none' };
    const cotangent = 1 / Math.tan(phi * RADIANS);
    const offset = Math.min(Math.max(0, w - 1), Math.abs(h * cotangent));
    return { angle: phi, offset: offset, lean: phi < 90 ? 'left' : 'right' };
  }

  // 水平边 a、斜边 b 与夹角；圆角/边框上限与命中复用。
  function quadSides(width, height, angle) {
    const w = Math.max(1, finite(width, 1));
    const h = Math.max(1, finite(height, 1));
    const result = quadOffset(w, h, angle);
    return {
      angle: result.angle,
      offset: result.offset,
      lean: result.lean,
      a: Math.max(1, w - result.offset),
      b: Math.hypot(result.offset, h)
    };
  }

  /* ---------- 圆角与边框上限 ---------- */

  // 正圆角 / 边框厚度上限：最大内切圆半径；直线以线长一半为上限。
  function shapeInradius(shape) {
    const value = normalizeShape(shape);
    if (value.shape === 'line') return value.width / 2;
    if (value.shape === 'circle') return Math.min(value.width, value.height) / 2;
    const sides = quadSides(value.width, value.height, value.angle);
    return Math.sin(sides.angle * RADIANS) * Math.min(sides.a, sides.b) / 2;
  }

  // 负圆角上限：每个角最多切到相邻边的中点。
  function shapeConcaveLimit(shape) {
    const value = normalizeShape(shape);
    if (value.shape === 'line' || value.shape === 'circle') {
      return Math.min(value.width, value.height) / 2;
    }
    const sides = quadSides(value.width, value.height, value.angle);
    return Math.min(sides.a, sides.b) / 2;
  }

  function clampShape(shape) {
    if (!shape || typeof shape !== 'object') return shape;
    shape.shape = SHAPE_KINDS.indexOf(shape.shape) >= 0 ? shape.shape : 'rect';
    shape.mode = SHAPE_MODES.indexOf(shape.mode) >= 0 ? shape.mode : 'fill';
    shape.width = Math.max(1, finite(shape.width, 240));
    shape.height = Math.max(1, finite(shape.height, 240));
    if (shape.shape === 'rect') {
      shape.angle = clampQuadAngle(shape.width, shape.height, shape.angle);
    } else {
      shape.angle = 90;
    }
    if (typeof shape.color !== 'string' || !shape.color) shape.color = DEFAULT_SHAPE.color;
    if (shape.shape === 'line') {
      // 直线没有圆角语义：切换或归一时强制为 0。
      shape.radius = 0;
      delete shape.x1;
      delete shape.y1;
      delete shape.x2;
      delete shape.y2;
      shape.taper = Math.max(0, finite(shape.taper, 0));
    } else {
      shape.radius = L.model.clamp(finite(shape.radius, 0), -shapeConcaveLimit(shape), shapeInradius(shape));
      delete shape.x1;
      delete shape.y1;
      delete shape.x2;
      delete shape.y2;
      delete shape.taper;
    }
    shape.strokeWidth = L.model.clamp(finite(shape.strokeWidth, DEFAULT_SHAPE.strokeWidth), 0, shapeInradius(shape));
    if (shape.shape === 'line') {
      // 框高即线粗：厚度夹取完成后再同步，避免被旧值锁死。
      shape.height = Math.max(1, shape.strokeWidth);
    }
    shape.opacity = L.model.clamp(finite(shape.opacity, 1), 0, 1);
    shape.blur = Math.max(0, finite(shape.blur, 0));
    shape.brightness = finite(shape.brightness, 1);
    shape.hue = finite(shape.hue, 0);
    shape.rotation = finite(shape.rotation, 0);
    return shape;
  }

  /* ---------- 基础多边形与偏移 ---------- */

  function basePolygon(shape) {
    const w = shape.width;
    const h = shape.height;
    const quad = quadOffset(w, h, shape.angle);
    const offset = quad.offset;
    const hw = w / 2;
    const hh = h / 2;
    if (quad.lean === 'left') {
      return [
        { x: -hw, y: -hh },
        { x: hw - offset, y: -hh },
        { x: hw, y: hh },
        { x: offset - hw, y: hh }
      ];
    }
    return [
      { x: offset - hw, y: -hh },
      { x: hw, y: -hh },
      { x: hw - offset, y: hh },
      { x: -hw, y: hh }
    ];
  }

  function sub(a, b) {
    return { x: a.x - b.x, y: a.y - b.y };
  }

  function add(a, b) {
    return { x: a.x + b.x, y: a.y + b.y };
  }

  function scale(point, factor) {
    return { x: point.x * factor, y: point.y * factor };
  }

  function length(vector) {
    return Math.hypot(vector.x, vector.y);
  }

  function unit(vector) {
    const size = length(vector);
    return size > EPSILON ? { x: vector.x / size, y: vector.y / size } : { x: 0, y: 0 };
  }

  function cross(a, b) {
    return a.x * b.y - a.y * b.x;
  }

  // 顺时针多边形的内法线是边方向左转 90°。
  function inwardNormal(a, b) {
    const direction = unit(sub(b, a));
    return { x: -direction.y, y: direction.x };
  }

  function lineIntersection(a1, a2, b1, b2) {
    const r = sub(a2, a1);
    const s = sub(b2, b1);
    const denominator = cross(r, s);
    if (Math.abs(denominator) < EPSILON) return add(a1, scale(r, 0.5));
    const t = cross(sub(b1, a1), s) / denominator;
    return add(a1, scale(r, t));
  }

  function offsetLine(a, b, distance) {
    const normal = inwardNormal(a, b);
    return { a: add(a, scale(normal, distance)), b: add(b, scale(normal, distance)) };
  }

  function offsetPolygon(polygon, distance) {
    const result = [];
    for (let i = 0; i < polygon.length; i += 1) {
      const previous = polygon[(i + polygon.length - 1) % polygon.length];
      const current = polygon[i];
      const next = polygon[(i + 1) % polygon.length];
      const prevLine = offsetLine(previous, current, distance);
      const nextLine = offsetLine(current, next, distance);
      result.push(lineIntersection(prevLine.a, prevLine.b, nextLine.a, nextLine.b));
    }
    return result;
  }

  function projectPointToLine(point, a, b) {
    const direction = sub(b, a);
    const denominator = direction.x * direction.x + direction.y * direction.y;
    if (denominator < EPSILON) return a;
    const t = ((point.x - a.x) * direction.x + (point.y - a.y) * direction.y) / denominator;
    return add(a, scale(direction, L.model.clamp(t, 0, 1)));
  }

  function pointInConvexPolygon(polygon, point) {
    let sign = 0;
    for (let i = 0; i < polygon.length; i += 1) {
      const a = polygon[i];
      const b = polygon[(i + 1) % polygon.length];
      const value = cross(sub(b, a), sub(point, a));
      if (Math.abs(value) < EPSILON) continue;
      if (sign === 0) sign = value > 0 ? 1 : -1;
      else if ((value > 0 ? 1 : -1) !== sign) return false;
    }
    return true;
  }

  function distanceToSegment(point, a, b) {
    return length(sub(point, projectPointToLine(point, a, b)));
  }

  /* ---------- 轮廓 ---------- */

  function normalizeAngleDelta(from, to) {
    let delta = to - from;
    while (delta <= -Math.PI) delta += Math.PI * 2;
    while (delta > Math.PI) delta -= Math.PI * 2;
    return delta;
  }

  function roundedOutline(shape) {
    const polygon = basePolygon(shape);
    const radius = shape.radius;
    if (radius <= EPSILON) return polygonOutline(polygon);
    const innerPolygon = offsetPolygon(polygon, radius);
    const start = projectPointToLine(
      innerPolygon[0],
      polygon[polygon.length - 1],
      polygon[0]
    );
    const commands = [];
    for (let i = 0; i < polygon.length; i += 1) {
      const current = polygon[i];
      const previous = polygon[(i + polygon.length - 1) % polygon.length];
      const next = polygon[(i + 1) % polygon.length];
      const center = innerPolygon[i];
      const tangentPrev = projectPointToLine(center, previous, current);
      const tangentNext = projectPointToLine(center, current, next);
      let startAngle = Math.atan2(tangentPrev.y - center.y, tangentPrev.x - center.x);
      let endAngle = Math.atan2(tangentNext.y - center.y, tangentNext.x - center.x);
      while (endAngle <= startAngle) endAngle += Math.PI * 2;
      commands.push({
        type: 'arc',
        cx: center.x,
        cy: center.y,
        radius: radius,
        startAngle: startAngle,
        endAngle: endAngle,
        anticlockwise: false
      });
      const nextTangent = i + 1 < polygon.length
        ? projectPointToLine(innerPolygon[i + 1], current, next)
        : start;
      commands.push({ type: 'line', to: { x: nextTangent.x, y: nextTangent.y } });
    }
    return { start: { x: start.x, y: start.y }, commands: commands, closed: true };
  }

  function concaveOutline(shape) {
    const polygon = basePolygon(shape);
    const amount = -shape.radius;
    if (amount <= EPSILON) return polygonOutline(polygon);
    const starts = [];
    const ends = [];
    for (let i = 0; i < polygon.length; i += 1) {
      const current = polygon[i];
      const previous = polygon[(i + polygon.length - 1) % polygon.length];
      const next = polygon[(i + 1) % polygon.length];
      starts.push(add(current, scale(unit(sub(previous, current)), amount)));
      ends.push(add(current, scale(unit(sub(next, current)), amount)));
    }
    const commands = [];
    for (let i = 0; i < polygon.length; i += 1) {
      const current = polygon[i];
      const startAngle = Math.atan2(starts[i].y - current.y, starts[i].x - current.x);
      const endAngle = Math.atan2(ends[i].y - current.y, ends[i].x - current.x);
      const delta = normalizeAngleDelta(startAngle, endAngle);
      commands.push({
        type: 'arc',
        cx: current.x,
        cy: current.y,
        radius: amount,
        startAngle: startAngle,
        endAngle: endAngle,
        anticlockwise: delta < 0
      });
      const nextStart = i + 1 < polygon.length ? starts[i + 1] : starts[0];
      commands.push({ type: 'line', to: { x: nextStart.x, y: nextStart.y } });
    }
    return { start: { x: starts[0].x, y: starts[0].y }, commands: commands, closed: true };
  }

  function polygonOutline(polygon) {
    const commands = [];
    for (let i = 1; i <= polygon.length; i += 1) {
      const point = polygon[i % polygon.length];
      commands.push({ type: 'line', to: { x: point.x, y: point.y } });
    }
    return { start: { x: polygon[0].x, y: polygon[0].y }, commands: commands, closed: true };
  }

  function shapeOutline(shape) {
    const value = normalizeShape(shape);
    const inradius = shapeInradius(value);
    const concave = shapeConcaveLimit(value);
    value.radius = L.model.clamp(value.radius, -concave, inradius);
    if (value.radius > EPSILON) return roundedOutline(value);
    if (value.radius < -EPSILON) return concaveOutline(value);
    return polygonOutline(basePolygon(value));
  }

  function outlinePoints(outline) {
    const points = [{ x: outline.start.x, y: outline.start.y }];
    function push(point) {
      const last = points[points.length - 1];
      if (!last || Math.abs(last.x - point.x) > 1e-7 || Math.abs(last.y - point.y) > 1e-7) {
        points.push({ x: point.x, y: point.y });
      }
    }
    outline.commands.forEach(function (command) {
      if (command.type === 'line') {
        push(command.to);
        return;
      }
      let span = command.endAngle - command.startAngle;
      if (command.anticlockwise && span > 0) span -= Math.PI * 2;
      if (!command.anticlockwise && span < 0) span += Math.PI * 2;
      const steps = Math.max(4, Math.ceil(Math.abs(span) / (Math.PI / 24)));
      for (let step = 1; step <= steps; step += 1) {
        const angle = command.startAngle + span * step / steps;
        push({
          x: command.cx + Math.cos(angle) * command.radius,
          y: command.cy + Math.sin(angle) * command.radius
        });
      }
    });
    if (points.length > 1) {
      const first = points[0];
      const last = points[points.length - 1];
      if (Math.abs(first.x - last.x) < 1e-7 && Math.abs(first.y - last.y) < 1e-7) points.pop();
    }
    return points;
  }

  function pointInPolygon(polygon, point) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
      const a = polygon[i];
      const b = polygon[j];
      const intersects = ((a.y > point.y) !== (b.y > point.y)) &&
        (point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x);
      if (intersects) inside = !inside;
    }
    return inside;
  }

  // 直线在图形局部坐标（外接框中心原点）下的两个端点：恒为水平中线，方向由元素旋转表达。
  function lineSegment(value) {
    const halfW = value.width / 2;
    return [
      { x: -halfW, y: 0 },
      { x: halfW, y: 0 }
    ];
  }

  function shapeContains(shape, localX, localY) {
    const value = normalizeShape(shape);
    const x = finite(localX, 0);
    const y = finite(localY, 0);
    if (Math.abs(x) > value.width / 2 + EPSILON || Math.abs(y) > value.height / 2 + EPSILON) {
      return false;
    }
    if (value.shape === 'circle') {
      const rx = value.width / 2 + EPSILON;
      const ry = value.height / 2 + EPSILON;
      return (x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1;
    }
    if (value.shape === 'line') {
      const segment = lineSegment(value);
      return distanceToSegment({ x: x, y: y }, segment[0], segment[1]) <= value.strokeWidth / 2 + EPSILON;
    }
    const inradius = shapeInradius(value);
    const concave = shapeConcaveLimit(value);
    value.radius = L.model.clamp(value.radius, -concave, inradius);
    if (value.radius < -EPSILON) {
      return pointInPolygon(outlinePoints(concaveOutline(value)), { x: x, y: y });
    }
    const polygon = basePolygon(value);
    if (value.radius <= EPSILON || !(value.radius > 0)) {
      return pointInConvexPolygon(polygon, { x: x, y: y });
    }
    const inner = offsetPolygon(polygon, value.radius);
    if (pointInConvexPolygon(inner, { x: x, y: y })) return true;
    for (let i = 0; i < inner.length; i += 1) {
      if (distanceToSegment({ x: x, y: y }, inner[i], inner[(i + 1) % inner.length]) <= value.radius + EPSILON) {
        return true;
      }
    }
    return false;
  }

  L.shape = {
    SHAPE_KINDS: SHAPE_KINDS,
    SHAPE_MODES: SHAPE_MODES,
    DEFAULT_SHAPE: DEFAULT_SHAPE,
    createShapeElement: createShapeElement,
    createBackgroundShape: createBackgroundShape,
    displayName: displayName,
    quadAngleRange: quadAngleRange,
    clampQuadAngle: clampQuadAngle,
    quadOffset: quadOffset,
    quadSides: quadSides,
    shapeInradius: shapeInradius,
    shapeConcaveLimit: shapeConcaveLimit,
    clampShape: clampShape,
    shapeOutline: shapeOutline,
    shapeContains: shapeContains,
    lineSegment: lineSegment,
    outlinePoints: outlinePoints
  };
})();
