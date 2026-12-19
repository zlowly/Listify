(function () {
  'use strict';

  /*
   * 项目结构校验与旧版背景迁移（从 io.js 拆出）。
   * 依赖方向：只读 L.model（调用时读取），不触碰 DOM、IndexedDB、localStorage，
   * 因此可在 Node 中直接装载与测试。
   */

  const L = window.Listify = window.Listify || {};

  function isFiniteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  // 调色与渐隐字段是可选增量：缺失合法，存在则必须落在范围内。
  // 不在这里收敛数值，越界必须让用户看到项目无效，避免“静默改数”。
  function validateImageEffects(item, label, fail) {
    if (item.brightness !== undefined &&
        (!isFiniteNumber(item.brightness) ||
          item.brightness < L.model.BRIGHTNESS_MIN || item.brightness > L.model.BRIGHTNESS_MAX)) {
      fail(label + '的亮度无效。');
    }
    if (item.hue !== undefined &&
        (!isFiniteNumber(item.hue) ||
          item.hue < L.model.HUE_MIN || item.hue > L.model.HUE_MAX)) {
      fail(label + '的色相无效。');
    }
    if (item.fadeMode !== undefined && L.model.FADE_MODES.indexOf(item.fadeMode) < 0) {
      fail(label + '的渐隐模式无效。');
    }
    if (item.fadeAngle !== undefined &&
        (!isFiniteNumber(item.fadeAngle) ||
          item.fadeAngle < L.model.FADE_ANGLE_MIN || item.fadeAngle > L.model.FADE_ANGLE_MAX)) {
      fail(label + '的渐隐角度无效。');
    }
    const ranges = [
      ['fadePosition', L.model.FADE_POSITION_MIN, L.model.FADE_POSITION_MAX, '渐隐位置'],
      ['fadeWidth', L.model.FADE_WIDTH_MIN, L.model.FADE_WIDTH_MAX, '转场宽度'],
      ['fadeTop', L.model.FADE_TRANSPARENCY_MIN, L.model.FADE_TRANSPARENCY_MAX, '顶部透明度'],
      ['fadeBottom', L.model.FADE_TRANSPARENCY_MIN, L.model.FADE_TRANSPARENCY_MAX, '底部透明度']
    ];
    ranges.forEach(function (range) {
      const value = item[range[0]];
      if (value !== undefined &&
          (!isFiniteNumber(value) || value < range[1] || value > range[2])) {
        fail(label + '的' + range[3] + '无效。');
      }
    });
  }

  // 裁剪是可选增量：缺失合法，存在则四边必须是非负整数原图像素。
  function validateCrop(item, label, fail) {
    if (item.crop === undefined) return;
    const crop = item.crop;
    if (!crop || typeof crop !== 'object' || Array.isArray(crop)) {
      fail(label + '的裁剪无效。');
      return;
    }
    ['top', 'right', 'bottom', 'left'].forEach(function (side) {
      const value = crop[side];
      if (value !== undefined && (!isFiniteNumber(value) || value < 0 || !Number.isInteger(value))) {
        fail(label + '的裁剪无效。');
      }
    });
  }

  // 页面背景是 v4/v5 的唯一背景形态；v5 使用有序 items（图片/图形），
  // v1–v4 的旧背景图片列表在迁移时按 kind=image 读入。
  function validatePageBackground(background, label, assetIds, fail, options) {
    const opts = options || {};
    if (!background || typeof background !== 'object' || Array.isArray(background)) {
      fail(label + '的背景缺失或无效。');
      return;
    }
    if (typeof background.color !== 'string') {
      fail(label + '的背景颜色无效。');
    }
    let items = null;
    if (Array.isArray(background.items)) {
      items = background.items;
    } else if (!opts.requireItems && Array.isArray(background.images)) {
      items = background.images;
    }
    if (!items) {
      fail(label + '的背景条目列表无效。');
      return;
    }
    const itemIds = new Set();
    items.forEach(function (item, itemIndex) {
      const itemLabel = label + '第 ' + (itemIndex + 1) + ' 个背景条目';
      if (!item || typeof item.id !== 'string' || !item.id) {
        fail(itemLabel + '缺少 ID。');
        return;
      }
      if (itemIds.has(item.id)) fail(itemLabel + ' ID 重复。');
      itemIds.add(item.id);
      if (item.kind === 'shape') {
        validateShapeItem(item, itemLabel, fail);
        return;
      }
      if (item.kind === 'text') {
        if (typeof item.text !== 'string' || !item.style) {
          fail(itemLabel + '的文字内容或样式无效。');
        }
        if (!isFiniteNumber(item.x) || !isFiniteNumber(item.y) ||
            !isFiniteNumber(item.width) || item.width <= 0 ||
            !isFiniteNumber(item.height) || item.height <= 0) {
          fail(itemLabel + '的矩形无效。');
        }
        return;
      }
      if (item.kind !== 'image' && !(item.kind == null && opts.allowMissingKind)) {
        fail(itemLabel + '类型无效。');
        return;
      }
      const imageLabel = itemLabel + '（图片）';
      if (item.assetId != null) {
        if (typeof item.assetId !== 'string' || !assetIds.has(item.assetId)) {
          fail(imageLabel + '引用了不存在的图片资产。');
        }
      }
      if (L.model.BACKGROUND_FITS.indexOf(item.fit) < 0) fail(imageLabel + '定位模式无效。');
      if (item.fit === 'none') {
        if (!isFiniteNumber(item.x) || !isFiniteNumber(item.y) ||
            !isFiniteNumber(item.width) || item.width <= L.model.IMAGE_MIN_SIZE ||
            !isFiniteNumber(item.height) || item.height <= L.model.IMAGE_MIN_SIZE) {
          fail(imageLabel + '的自定义位置或尺寸无效。');
        }
      }
      if (!isFiniteNumber(item.opacity) ||
          item.opacity < L.model.OPACITY_MIN || item.opacity > L.model.OPACITY_MAX) {
        fail(imageLabel + '透明度无效。');
      }
      if (!isFiniteNumber(item.blur) || item.blur < L.model.BLUR_MIN) {
        fail(imageLabel + '模糊值无效。');
      }
      if (item.rotation !== undefined && !isFiniteNumber(item.rotation)) {
        fail(imageLabel + '旋转角度无效。');
      }
      if (item.keepRatio !== undefined && typeof item.keepRatio !== 'boolean') {
        fail(imageLabel + '等比设置无效。');
      }
      validateCrop(item, imageLabel, fail);
      validateImageEffects(item, imageLabel, fail);
    });
  }

  // 图形条目/元素共用：几何、枚举、颜色、带符号圆角、边框厚度与效果。
  function validateShapeItem(item, label, fail) {
    const shape = item.shape;
    const mode = item.mode;
    if (L.shape.SHAPE_KINDS.indexOf(shape) < 0) fail(label + '的形状无效。');
    if (L.shape.SHAPE_MODES.indexOf(mode) < 0) fail(label + '的填充方式无效。');
    if (typeof item.color !== 'string' || !item.color) fail(label + '的颜色无效。');
    if (!isFiniteNumber(item.width) || item.width <= 0 ||
        !isFiniteNumber(item.height) || item.height <= 0) {
      fail(label + '的尺寸无效。');
    } else if (L.shape.SHAPE_KINDS.indexOf(shape) >= 0) {
      if (shape === 'rect' && item.angle != null) {
        const range = L.shape.quadAngleRange(item.width, item.height);
        if (!isFiniteNumber(item.angle) ||
            item.angle < range.min - 1e-6 || item.angle > range.max + 1e-6) {
          fail(label + '的内角超出范围。');
        }
      }
      const inradius = L.shape.shapeInradius(item);
      const concave = L.shape.shapeConcaveLimit(item);
      if (!isFiniteNumber(item.radius) || item.radius < -concave || item.radius > inradius) {
        fail(label + '的圆角超出范围。');
      }
      if (!isFiniteNumber(item.strokeWidth) ||
          item.strokeWidth < 0 || item.strokeWidth > inradius) {
        fail(label + '的边框厚度超出范围。');
      }
    }
    if (!isFiniteNumber(item.opacity) ||
        item.opacity < L.model.OPACITY_MIN || item.opacity > L.model.OPACITY_MAX) {
      fail(label + '的透明度无效。');
    }
    if (!isFiniteNumber(item.blur) || item.blur < L.model.BLUR_MIN) {
      fail(label + '的模糊值无效。');
    }
    if (item.rotation !== undefined && !isFiniteNumber(item.rotation)) {
      fail(label + '的旋转角度无效。');
    }
    validateImageEffects(item, label, fail);
  }

  function validateProject(raw) {
    const errors = [];
    function fail(message) {
      errors.push(message);
    }

    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, errors: ['项目文件不是有效的 JSON 对象。'] };
    }
    if (raw.version !== 1 && raw.version !== 2 && raw.version !== 3 && raw.version !== 4 && raw.version !== 5) {
      if (typeof raw.version === 'number' && raw.version > 5) {
        fail('项目版本 ' + raw.version + ' 高于当前支持的版本 5，无法加载。');
      } else {
        fail('项目版本无效或缺失，无法加载。');
      }
      return { ok: false, errors: errors };
    }
    const isV1 = raw.version === 1;
    const isV3 = raw.version === 3;
    const isV4 = raw.version === 4;
    const isV5 = raw.version === 5;
    if (!raw.pageSize || !isFiniteNumber(raw.pageSize.width) || !isFiniteNumber(raw.pageSize.height) ||
        raw.pageSize.width <= L.model.IMAGE_MIN_SIZE || raw.pageSize.height <= L.model.IMAGE_MIN_SIZE) {
      fail('页面尺寸无效。');
    }
    if (!raw.margins || !['top', 'right', 'bottom', 'left'].every(function (key) {
      return isFiniteNumber(raw.margins[key]) && raw.margins[key] >= L.model.MARGIN_MIN;
    })) {
      fail('页面边距无效。');
    }
    if (!raw.playlist || !Array.isArray(raw.playlist.categories)) {
      fail('歌单数据缺失。');
    } else {
      const categoryNames = new Set();
      const songNames = new Set();
      raw.playlist.categories.forEach(function (category, index) {
        if (!category || typeof category.name !== 'string' || !category.name) {
          fail('第 ' + (index + 1) + ' 个分类名称无效。');
          return;
        }
        if (categoryNames.has(category.name)) fail('分类名称重复：' + category.name);
        categoryNames.add(category.name);
        if (!Array.isArray(category.songs)) {
          fail('分类“' + category.name + '”的歌名列表无效。');
          return;
        }
        category.songs.forEach(function (song) {
          if (typeof song !== 'string') fail('分类“' + category.name + '”中存在无效歌名。');
          if (songNames.has(song)) fail('歌名重复：' + song);
          songNames.add(song);
        });
      });
    }

    if (!Array.isArray(raw.pages) || raw.pages.length === 0) {
      fail('项目至少需要一页。');
    }
    if (!Array.isArray(raw.assets)) {
      fail('图片资产列表缺失。');
    }

    const assetIds = new Set();
    if (Array.isArray(raw.assets)) {
      raw.assets.forEach(function (asset, index) {
        if (!asset || typeof asset.id !== 'string' || !asset.id) {
          fail('第 ' + (index + 1) + ' 个图片资产 ID 无效。');
          return;
        }
        if (assetIds.has(asset.id)) fail('图片资产 ID 重复：' + asset.id);
        assetIds.add(asset.id);
        if (typeof asset.data !== 'string' || !asset.data) {
          fail('图片资产“' + asset.id + '”缺少 base64 数据。');
        }
        if (typeof asset.mime !== 'string' || !asset.mime) {
          fail('图片资产“' + asset.id + '”缺少 MIME 类型。');
        }
      });
    }

    const backgroundIds = new Set();
    if (isV3) {
      if (!Array.isArray(raw.backgrounds) || raw.backgrounds.length === 0) {
        fail('背景库缺失或为空。');
      } else {
        raw.backgrounds.forEach(function (background, index) {
          const label = '第 ' + (index + 1) + ' 个背景';
          if (!background || typeof background.id !== 'string' || !background.id) {
            fail(label + '缺少 ID。');
            return;
          }
          if (backgroundIds.has(background.id)) fail('背景 ID 重复：' + background.id);
          backgroundIds.add(background.id);
          if (typeof background.name !== 'string') fail(label + '名称无效。');
          validatePageBackground(background, label, assetIds, fail, { allowMissingKind: true });
        });
      }
      if (typeof raw.unifiedBackground !== 'boolean') fail('全局背景开关无效。');
      if (raw.unifiedBackground) {
        if (typeof raw.unifiedBackgroundId !== 'string' || !backgroundIds.has(raw.unifiedBackgroundId)) {
          fail('全局背景引用了不存在的背景。');
        }
      } else if (raw.unifiedBackgroundId != null &&
          (typeof raw.unifiedBackgroundId !== 'string' || !backgroundIds.has(raw.unifiedBackgroundId))) {
        fail('全局背景 ID 无效。');
      }
    }

    const categoryNames = new Set(
      raw.playlist && Array.isArray(raw.playlist.categories)
        ? raw.playlist.categories.map(function (category) { return category.name; })
        : []
    );
    const elementIds = new Set();
    const pageIds = new Set();

    if (Array.isArray(raw.pages)) {
      raw.pages.forEach(function (page, pageIndex) {
        if (!page || typeof page.id !== 'string' || !page.id) {
          fail('第 ' + (pageIndex + 1) + ' 页缺少页面 ID。');
          return;
        }
        if (pageIds.has(page.id)) fail('页面 ID 重复：' + page.id);
        pageIds.add(page.id);
      });

      raw.pages.forEach(function (page, pageIndex) {
        if (!page || typeof page.id !== 'string' || !page.id) return;
        if (isV5) {
          validatePageBackground(page.background, '第 ' + (pageIndex + 1) + ' 页', assetIds, fail, { requireItems: true });
        } else if (isV4) {
          validatePageBackground(page.background, '第 ' + (pageIndex + 1) + ' 页', assetIds, fail, {
            allowMissingKind: true
          });
        } else if (isV3) {
          if (typeof page.backgroundId !== 'string' || !page.backgroundId) {
            fail('第 ' + (pageIndex + 1) + ' 页缺少背景 ID。');
          } else if (!backgroundIds.has(page.backgroundId)) {
            fail('第 ' + (pageIndex + 1) + ' 页引用了不存在的背景。');
          }
        } else {
          const backgroundRef = page.backgroundRef == null ? null : page.backgroundRef;
          if (backgroundRef != null) {
            if (typeof backgroundRef !== 'string' || !backgroundRef) {
              fail('第 ' + (pageIndex + 1) + ' 页背景引用无效。');
            }
            if (!isV1 && page.background != null) {
              fail('第 ' + (pageIndex + 1) + ' 页引用背景时不应同时保存背景属性。');
            }
          } else if (!page.background || typeof page.background !== 'object') {
            fail('第 ' + (pageIndex + 1) + ' 页缺少背景属性。');
          }
          if (page.background && typeof page.background === 'object') {
            const bg = page.background;
            if (bg.assetId && !assetIds.has(bg.assetId)) {
              fail('第 ' + (pageIndex + 1) + ' 页背景引用了不存在的图片资产。');
            }
            if (['original', 'fill-width', 'fill-height', 'cover'].indexOf(bg.fit) < 0) {
              fail('第 ' + (pageIndex + 1) + ' 页背景尺寸模式无效。');
            }
            if (!isFiniteNumber(bg.opacity) ||
                bg.opacity < L.model.OPACITY_MIN || bg.opacity > L.model.OPACITY_MAX) {
              fail('第 ' + (pageIndex + 1) + ' 页背景透明度无效。');
            }
            if (!isFiniteNumber(bg.blur) || bg.blur < L.model.BLUR_MIN) {
              fail('第 ' + (pageIndex + 1) + ' 页背景模糊值无效。');
            }
            if (typeof bg.color !== 'string') {
              fail('第 ' + (pageIndex + 1) + ' 页背景颜色无效。');
            }
          }
        }
        if (!Array.isArray(page.elements)) {
          fail('第 ' + (pageIndex + 1) + ' 页的内容列表无效。');
          return;
        }
        page.elements.forEach(function (element, elementIndex) {
          const label = '第 ' + (pageIndex + 1) + ' 页第 ' + (elementIndex + 1) + ' 个元素';
          if (!element || typeof element.id !== 'string' || !element.id) {
            fail(label + '缺少 ID。');
            return;
          }
          if (elementIds.has(element.id)) fail('元素 ID 重复：' + element.id);
          elementIds.add(element.id);
          if (!isFiniteNumber(element.x) || !isFiniteNumber(element.y) ||
              !isFiniteNumber(element.width) || element.width <= L.model.IMAGE_MIN_SIZE) {
            fail(label + '的位置或宽度无效。');
          }
          if (element.type === 'category') {
            if (typeof element.category !== 'string' || !categoryNames.has(element.category)) {
              fail(label + '引用了不存在的分类。');
            }
            if (!element.titleStyle || !element.songStyle) {
              fail(label + '缺少子分区样式。');
            }
            if (!Array.isArray(element.tables) || !element.tables.length) {
              fail(label + '至少需要一个表格。');
            } else {
              element.tables.forEach(function (table, tableIndex) {
                if (!table || !Number.isInteger(table.columns) || table.columns <= 0) {
                  fail(label + '第 ' + (tableIndex + 1) + ' 个表格列数无效。');
                }
                if (!Number.isInteger(table.rows) || table.rows < 0) {
                  fail(label + '第 ' + (tableIndex + 1) + ' 个表格行数无效。');
                }
                if (table.rows === 0 && tableIndex !== element.tables.length - 1) {
                  fail(label + '只有最后一个表格可以使用动态行。');
                }
                if (['column', 'row'].indexOf(table.fill) < 0) {
                  fail(label + '第 ' + (tableIndex + 1) + ' 个表格填充顺序无效。');
                }
                if (['left', 'center', 'right', 'justify'].indexOf(table.align) < 0) {
                  fail(label + '第 ' + (tableIndex + 1) + ' 个表格对齐方式无效。');
                }
                if (table.widthMode === 'manual') {
                  if (!Array.isArray(table.widths) || table.widths.length !== table.columns ||
                      !table.widths.every(function (width) {
                        return isFiniteNumber(width) && width > L.model.IMAGE_MIN_SIZE;
                      })) {
                    fail(label + '第 ' + (tableIndex + 1) + ' 个表格手动列宽无效。');
                  }
                }
                if (table.margins !== undefined) {
                  if (!table.margins || typeof table.margins !== 'object' || Array.isArray(table.margins)) {
                    fail(label + '第 ' + (tableIndex + 1) + ' 个表格边距无效。');
                  } else {
                    ['top', 'right', 'bottom', 'left'].forEach(function (side) {
                      if (table.margins[side] !== undefined &&
                          (!isFiniteNumber(table.margins[side]) ||
                            table.margins[side] < L.model.MARGIN_MIN)) {
                        fail(label + '第 ' + (tableIndex + 1) + ' 个表格' + side + '边距无效。');
                      }
                    });
                  }
                }
              });
            }
          } else if (element.type === 'text') {
            if (typeof element.text !== 'string' || !element.style) {
              fail(label + '的文字内容或样式无效。');
            }
          } else if (element.type === 'shape') {
            if (!isFiniteNumber(element.height) || element.height <= 0) {
              fail(label + '的高度无效。');
            }
            validateShapeItem(element, label, fail);
          } else if (element.type === 'image') {
            if (!isFiniteNumber(element.height) || element.height <= L.model.IMAGE_MIN_SIZE) {
              fail(label + '的图片高度无效。');
            }
            if (typeof element.assetId !== 'string' || !assetIds.has(element.assetId)) {
              fail(label + '引用了不存在的图片资产。');
            }
            if (isV1) {
              if (['cover', 'contain', 'stretch'].indexOf(element.fit) < 0) {
                fail(label + '的图片填充模式无效。');
              }
            } else {
              if (element.keepRatio !== undefined && typeof element.keepRatio !== 'boolean') {
                fail(label + '的等比缩放设置无效。');
              }
              if (element.rotation !== undefined && !isFiniteNumber(element.rotation)) {
                fail(label + '的旋转角度无效。');
              }
              if (element.blur !== undefined &&
                  (!isFiniteNumber(element.blur) || element.blur < L.model.BLUR_MIN)) {
                fail(label + '的模糊值无效。');
              }
              validateCrop(element, label, fail);
              validateImageEffects(element, label, fail);
            }
            if (!isFiniteNumber(element.opacity) ||
                element.opacity < L.model.OPACITY_MIN || element.opacity > L.model.OPACITY_MAX) {
              fail(label + '的图片透明度无效。');
            }
          } else {
            fail(label + '的类型未知。');
          }
        });
      });

      if (isV4 || isV5) {
        if (raw.globalBackgroundPageId != null &&
            (typeof raw.globalBackgroundPageId !== 'string' || !pageIds.has(raw.globalBackgroundPageId))) {
          fail('全局背景来源页无效。');
        }
      }

      const pageById = new Map();
      raw.pages.forEach(function (page) {
        if (page && typeof page.id === 'string' && page.id) pageById.set(page.id, page);
      });
      if (!isV3 && !isV4) raw.pages.forEach(function (page, pageIndex) {
        if (!page || page.backgroundRef == null) return;
        if (typeof page.backgroundRef !== 'string' || !page.backgroundRef) return;
        const label = '第 ' + (pageIndex + 1) + ' 页';
        if (!pageById.has(page.backgroundRef)) {
          fail(label + '的背景引用指向不存在的页面。');
          return;
        }
        const seen = new Set([page.id]);
        let cursor = page;
        while (cursor && cursor.backgroundRef != null) {
          if (seen.has(cursor.backgroundRef)) {
            fail(label + '的背景引用形成循环。');
            return;
          }
          seen.add(cursor.backgroundRef);
          cursor = pageById.get(cursor.backgroundRef);
        }
        if (!cursor || !cursor.background || typeof cursor.background !== 'object') {
          fail(label + '的背景引用链没有有效的背景所有者。');
        }
      });
    }

    return { ok: errors.length === 0, errors: errors };
  }

  function buildBackgroundImage(rawImage) {
    const image = L.model.createBackgroundImage(rawImage.assetId, rawImage.fit);
    if (rawImage.id) image.id = rawImage.id;
    image.kind = 'image';
    image.x = Number(rawImage.x) || 0;
    image.y = Number(rawImage.y) || 0;
    image.width = Number(rawImage.width) || 0;
    image.height = Number(rawImage.height) || 0;
    image.crop = L.model.cropValues(rawImage);
    image.rotation = Number(rawImage.rotation) || 0;
    image.keepRatio = rawImage.keepRatio !== false;
    image.flipH = rawImage.flipH === true;
    image.flipV = rawImage.flipV === true;
    image.opacity = rawImage.opacity == null ? 1 : rawImage.opacity;
    image.blur = Number(rawImage.blur) || 0;
    image.brightness = rawImage.brightness == null ? 1 : rawImage.brightness;
    image.hue = rawImage.hue == null ? 0 : rawImage.hue;
    image.fadeMode = rawImage.fadeMode == null ? 'off' : rawImage.fadeMode;
    image.fadeAngle = rawImage.fadeAngle == null ? 0 : rawImage.fadeAngle;
    const fadeDefaults = L.model.fadeDefaults(image.fadeMode);
    image.fadePosition = rawImage.fadePosition == null ? fadeDefaults.fadePosition : rawImage.fadePosition;
    image.fadeWidth = rawImage.fadeWidth == null ? fadeDefaults.fadeWidth : rawImage.fadeWidth;
    image.fadeTop = rawImage.fadeTop == null ? fadeDefaults.fadeTop : rawImage.fadeTop;
    image.fadeBottom = rawImage.fadeBottom == null ? fadeDefaults.fadeBottom : rawImage.fadeBottom;
    return image;
  }

  function buildShapeItem(raw) {
    const source = raw || {};
    const shape = L.shape.createBackgroundShape(
      Number(source.x) || 0,
      Number(source.y) || 0,
      Number(source.width) || 240,
      Number(source.height) || 240
    );
    if (source.id) shape.id = source.id;
    shape.rotation = Number(source.rotation) || 0;
    shape.shape = source.shape;
    shape.angle = source.angle;
    shape.mode = source.mode;
    shape.color = source.color;
    shape.radius = source.radius == null ? 0 : source.radius;
    shape.strokeWidth = source.strokeWidth == null ? 8 : source.strokeWidth;
    shape.opacity = source.opacity == null ? 1 : source.opacity;
    shape.blur = source.blur == null ? 0 : source.blur;
    shape.brightness = source.brightness == null ? 1 : source.brightness;
    shape.hue = source.hue == null ? 0 : source.hue;
    shape.fadeMode = source.fadeMode == null ? 'off' : source.fadeMode;
    shape.fadeAngle = source.fadeAngle == null ? 0 : source.fadeAngle;
    const fadeDefaults = L.model.fadeDefaults(shape.fadeMode);
    shape.fadePosition = source.fadePosition == null ? fadeDefaults.fadePosition : source.fadePosition;
    shape.fadeWidth = source.fadeWidth == null ? fadeDefaults.fadeWidth : source.fadeWidth;
    shape.fadeTop = source.fadeTop == null ? fadeDefaults.fadeTop : source.fadeTop;
    shape.fadeBottom = source.fadeBottom == null ? fadeDefaults.fadeBottom : source.fadeBottom;
    return L.shape.clampShape(shape);
  }

  function buildBackgroundText(raw) {
    const defaults = L.model.createBackgroundText(null, raw.text);
    if (raw.id) defaults.id = raw.id;
    defaults.x = Number(raw.x) || 0;
    defaults.y = Number(raw.y) || 0;
    defaults.width = Number(raw.width) || defaults.width;
    defaults.height = Number(raw.height) || defaults.height;
    defaults.text = typeof raw.text === 'string' ? raw.text : defaults.text;
    defaults.style = raw.style && typeof raw.style === 'object'
      ? L.model.normalizeStyle(raw.style)
      : defaults.style;
    return defaults;
  }

  function buildBackgroundItem(raw) {
    if (raw && raw.kind === 'shape') return buildShapeItem(raw);
    if (raw && raw.kind === 'text') return buildBackgroundText(raw);
    return buildBackgroundImage(raw || {});
  }

  function buildPageBackground(raw) {
    const source = raw || {};
    const list = Array.isArray(source.items)
      ? source.items
      : (Array.isArray(source.images) ? source.images : []);
    return {
      color: source.color || L.model.DEFAULT_BACKGROUND_COLOR,
      items: list.map(buildBackgroundItem)
    };
  }

  function ownerPage(rawPage, rawById) {
    const seen = new Set([rawPage.id]);
    let cursor = rawPage;
    while (cursor && cursor.backgroundRef) {
      if (seen.has(cursor.backgroundRef)) throw new Error('背景引用形成循环');
      seen.add(cursor.backgroundRef);
      cursor = rawById.get(cursor.backgroundRef);
    }
    if (!cursor || !cursor.background) throw new Error('背景引用缺少有效的所有者');
    return cursor;
  }

  function legacyPageBackground(source) {
    const background = L.model.createPageBackground(source && source.color);
    if (source && source.assetId) {
      const image = L.model.createBackgroundImage(source.assetId, source.fit || 'cover');
      image.opacity = source.opacity == null ? 1 : source.opacity;
      image.blur = source.blur == null ? 0 : source.blur;
      background.items.push(image);
    }
    return background;
  }

  // 所有版本都归一到“每页一份背景 + 可空全局来源页”。
  // 返回与 raw.pages 同序的背景数组，图片条目 ID 已按页独立。
  function resolvePageBackgrounds(raw) {
    if (raw.version === 4 || raw.version === 5) {
      return {
        globalBackgroundPageId: raw.globalBackgroundPageId || null,
        backgrounds: raw.pages.map(function (page) {
          return buildPageBackground(page.background);
        })
      };
    }
    if (raw.version === 3) {
      const sets = new Map();
      (raw.backgrounds || []).forEach(function (set) {
        sets.set(set.id, buildPageBackground(set));
      });
      const backgrounds = raw.pages.map(function (page) {
        return L.model.clonePageBackground(sets.get(page.backgroundId));
      });
      let globalBackgroundPageId = null;
      if (raw.unifiedBackground && raw.unifiedBackgroundId && sets.has(raw.unifiedBackgroundId)) {
        const index = raw.pages.findIndex(function (page) {
          return page.backgroundId === raw.unifiedBackgroundId;
        });
        if (index >= 0) {
          globalBackgroundPageId = raw.pages[index].id;
        } else if (raw.pages.length) {
          // 全局集没有被任何页引用：把它物化到第一页，保持导入后的画面不变。
          backgrounds[0] = L.model.clonePageBackground(sets.get(raw.unifiedBackgroundId));
          globalBackgroundPageId = raw.pages[0].id;
        }
      }
      return { globalBackgroundPageId: globalBackgroundPageId, backgrounds: backgrounds };
    }

    const rawById = new Map();
    raw.pages.forEach(function (page) { rawById.set(page.id, page); });
    const isV1 = raw.version === 1;
    const owners = raw.pages.map(function (page) {
      return isV1 ? page : ownerPage(page, rawById);
    });
    const backgrounds = owners.map(function (owner) {
      return legacyPageBackground(owner.background);
    });
    let globalBackgroundPageId = null;
    if (!isV1 && owners.length > 0) {
      const unique = new Set(owners.map(function (owner) { return owner.id; }));
      if (unique.size === 1) globalBackgroundPageId = owners[0].id;
    }
    return { globalBackgroundPageId: globalBackgroundPageId, backgrounds: backgrounds };
  }

  L.projectSchema = {
    isFiniteNumber: isFiniteNumber,
    validateProject: validateProject,
    buildBackgroundImage: buildBackgroundImage,
    buildBackgroundItem: buildBackgroundItem,
    buildPageBackground: buildPageBackground,
    ownerPage: ownerPage,
    resolvePageBackgrounds: resolvePageBackgrounds
  };
})();
