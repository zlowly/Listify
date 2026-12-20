# scripts/ 开发期脚本

预置素材库的生成与打包工具，以及开发期回归检查。运行时**不依赖**这些脚本：它们只在开发期把 `presets/` 里的素材
编译成 `js/presets-data/` 的经典脚本。仓库保持零构建，双击 `index.html` 即可使用。

依赖：ImageMagick 7（`magick`，需带 WebP；默认输出 AVIF，还需要 libheif 支持，可用
`magick -list format | grep -E 'WEBP|AVIF'` 检查）与 python3 标准库；不引入任何包管理器或第三方 Python 库。
AVIF 编码器只在打包期使用，不进入 `index.html`、`js/` 或 `vendor/`。

## 目录与产物

```
presets/manifest.json          配置（分类、显示名、来源、许可；唯一事实源）
presets/<分类目录>/*.webp      素材源图（长边 ≤ 1400，WebP q78，透明图保留 alpha）
presets/SOURCES.md             逐条来源与许可
scripts/build-presets.sh       打包入口（校验依赖 + 能力检测 + 生成）
scripts/build-presets.py       打包实现（唯一决策者）
scripts/gen-selfmade.sh        只重新生成 4 张渐变 + 颗粒叠层
scripts/gen-selfmade.py        上述素材的像素生成实现
scripts/checks/loader.js       Node vm 沙箱与确定性 canvas 桩
scripts/checks/*.test.js       零依赖回归测试（node --test）

js/presets-data/index.js       索引（分类、条目元数据、128px 缩略图、chunks/chunkMap）
js/presets-data/<分类>.js      分类块（仅 id -> data URL）
```

`js/presets-data/` 是生成物，文件头标注「请勿手改」。不要直接编辑它们。

## 素材编码

- **源图**：`presets/<分类目录>/*.webp`，长边 ≤1400、WebP q78。它是唯一编码源，打包**不会**改写或新增 `presets/` 下的文件。
- **完整素材**：长边保持 1400（源更小的保持原尺寸），转码为 **AVIF** 并写成 `data:image/avif`。
  编码参数为 `-quality 58 -define heic:speed=0 -define heic:chroma=444`。
- **`solid` 分类**（4 张渐变）：固定 **WebP q78**，data URL 为 `data:image/webp`；同一个分类块里可以混合两种 MIME。
- **缩略图**：**WebP q60、长边 128**（不透明图等比缩放到长边 128，透明图居中裁剪为 128×128），
  渲染进索引，不落盘。
- **转码只写临时目录**：每次打包都是「WebP q78 源 → AVIF q58」的一次转码，读取字节后删除临时文件；
  `presets/` 不会出现 `.avif`，连续两次打包得到完全相同的字节，不会累积代际损失。

### 参数

```sh
./scripts/build-presets.sh                             # 默认：AVIF q58
./scripts/build-presets.sh --quality 62                # 提高质量（体积变大，可能触发门禁）
./scripts/build-presets.sh --format webp --quality 78  # 回退到旧格式（WebP q78）
```

`--format` / `--quality` 只从命令行读取，不读环境变量；`--quality` 缺省时按格式取该格式的默认值
（`avif=58`、`webp=78`）。`--quality` 显式给出时对两种格式都生效；WebP q78 会直接复用源图字节（不二次压缩）。

### 质量档位校准

ImageMagick/libheif 的 `-quality` 与 Pillow（本变更立项时的实测）不是同一刻度：直接写 55 会让抽样 PSNR 掉到
40 dB 门禁以下。6 张最大素材实测（`heic:speed=0`、`heic:chroma=444`，PSNR 为源 WebP vs 生成 AVIF、全通道）：

| quality | 6 张 base64 | PSNR 均值 | PSNR 最低 |
| --- | --- | --- | --- |
| 57 | 1.84 MB | 40.64 dB | 32.89 dB |
| 58 | 1.94 MB | 41.06 dB | 33.33 dB |
| 59 | 2.03 MB | 41.38 dB | 33.82 dB |

全库 34 张非 solid 素材：q58 为 4.76 MB base64（加索引缩略图约 4.86 MB），q60 已到 5.20 MB、超出 5.0 MB 预算。
因此默认取 **q58**：抽样 6 张 PSNR 均值 41.06 dB（门禁 ≥40 dB），全库 34 张均值 43.17 dB，base64 合计约 4.9 MB。

## 体积与画质门禁

`build-presets.py` 在写盘前计算全部门禁，任一不满足即失败且不覆盖既有生成物：

- 索引 + 全部分类块的 base64 合计 ≤ 5.0 MB；
- 单条 data URL ≤ 700 KB；
- 单个分类块 ≤ 700 KB（超出预算时先按 `<分类>-N.js` 拆片）；
- 索引 `index.js` ≤ 200 KB；
- 抽样 6 张最大素材的 PSNR：均值 ≥ 40 dB、单张 ≥ 28 dB。

默认的 AVIF 路径是硬门禁。`--format webp` 是文档记录的应急回退：WebP q78 产物约 7.6 MB base64、单块可达 900 KB，
此时门禁只打印警告并继续写出，保证回退产物仍可加载；`build.sh` 对 WebP 生成物同样只警告，对 AVIF 生成物超限仍失败。

## 回归检查

`scripts/checks/` 是零依赖的 Node 回归测试。它用 Node 内置 `vm` 造一个最小沙箱
（`window`/`document`/确定性 canvas 桩），按 `index.html` 的真实顺序加载运行时脚本，
在没有浏览器、没有 npm 的前提下验证纯逻辑：

```sh
node --test scripts/checks/*.test.js
```

- `loader.js`：沙箱与 canvas 桩；`measureText = virtualWidth(text) * fontSize * 0.6`。
  脚本清单从 `index.html` 实读（含 `js/snap.js`、`js/shape.js`），跳过 `ui.js`、`fontpicker.js`、`clipboard-image.js`、
  `presets.js`、`app.js`（依赖真实 DOM、剪贴板/字体枚举或启动即 `init()`）。
- `model.test.js`：文本虚拟宽度（ASCII/CJK/全角/emoji）、排序稳定性、字体栈规整、
  边距归一化、深拷贝。
- `playlist-check.test.js`：歌名查重键、索引、重复分组、冲突位置与提示文案。
- `import.test.js`：替换/追加计划、同名并集、跳过定位、新分类保留与分类块增删。
- `layout.test.js`：列宽分配、列优先/行优先填充、动态行数、满页续表、空表占位。
  期望值就是当前实现的基线；改行为时先确认意图，再同步更新断言。
- `render.test.js`：`hueFilter` 色相换算、`backgroundItemBounds` 背景条目几何（背景文字高度由文字布局实时推导、忽略持久化 height、图形/图片沿用各自几何）、`hitTestBackground` 背景文字按实时高度命中。
- `snap.test.js`：吸附纯几何——屏幕像素阈值换算、阈值内就近选择、页面>块>表格>分隔线优先级、同坐标去重、hold/release 防抖、isValid 过滤、宽度转换分支、列分隔线联动改宽。
- `cross-layer.test.js`：内容⇄背景跨层转换——`none` 矩形与固定矩形互转往返一致、响应式 fit 固化为内容图片、图形与文字字段直拷、歌单分类区块双向拒绝、被覆盖页双向拦截。
- `insert-target.test.js`：插入落点解析——无选中默认落内容层、内容/背景行与组头行的落点、被覆盖页禁用提示、分类块契约（只写 `page.elements`）。
- `svg-size.test.js`：SVG 内在尺寸——viewBox 与显式宽高优先级、绝对单位按 96dpi 换算、百分比回退、单边尺寸比例推导、无尺寸信息返回 null、`setImageSize`/`imageSize` 空值处理。
- `draft-encoding.test.js`：草稿资产编码——`stripDataUrlPrefix` 剥前缀/原样返回/非法输入、剥前缀后可解码回原始字节、模拟草稿恢复交接给 `buildProject` 的数据可解码。
- `io.test.js`：项目结构序列化往返、v5 图形字段（含内角）、v4→v5 背景 `images`→`items` 迁移、`validateProject` 的错误分类、草稿信封不含 base64。
- `shape.test.js`：方形/平行四边形内角与偏移、正负圆角上限、`clampShape`、轮廓闭合与命中（平行四边形空白角、圆角外侧、内凹缺口）。
- `zip.test.js`：本地文件头、中央目录、CRC32、空目录与多文件条目；本机有 `unzip`
  时额外执行 `unzip -t`，没有则仅跳过该条外部校验。

约束与边界：

- **零依赖**：只用 Node 内置模块（`node:test`、`node:assert`、`node:vm`、`node:crypto` 等），
  不引入 npm、`package.json` 或第三方测试框架。
- **不进产物**：`scripts/` 不复制进 `dist/`，测试也不被 `index.html` 引用。
- **覆盖边界**：只测纯逻辑与字节结构。**不含** canvas 真实绘制/字体度量、鼠标交互与拖拽、
  IndexedDB/localStorage 草稿持久化、图片解码与文件选择；这些仍需按 AGENTS.md 在浏览器里手工回归。

## 常见场景

### 新增素材

1. 把图片放进对应分类目录，例如 `presets/floral/`。可以直接丢 2K 原图（`.jpg`/`.png`），
   文件名用语义化英文（会成为预置 id，需全局唯一）。
2. 在 `presets/manifest.json` 对应分类的 `images` 里加一条：`"文件名.webp": "中文显示名"`。
   配置键统一写 `.webp`；脚本会先找同名 `.webp`，找不到时按同 stem 的其他扩展名回退并转换。
3. 运行 `./scripts/build-presets.sh`。脚本会把原图归一化为长边 1400 的 WebP q78（透明图保留 alpha）、
   删除转换前的非 WebP 源文件，再转码为 AVIF q58、生成缩略图并重写 `js/presets-data/`。
4. 打开页面（`file://`）检查弹窗分类与缩略图。

约束：同一目录下同 stem 存在多份（如 `foo.jpg` 和 `foo.png`）会报错；配置引用不存在的文件、
或漏写显示名也会报错并中止，不产出新的数据文件。目录里未在配置声明的图片会打印警告并跳过。

### 替换素材

用新图覆盖同名文件（或保持 stem 不变），然后运行 `./scripts/build-presets.sh`。
已归一化（WebP 且长边 ≤ 1400）的文件会直接复用字节，不会二次压缩；AVIF 每次都从这份 WebP 源重新生成。

### 改名 / 暂时下架

- 改名：改文件名 + 同步改 `manifest.json` 的键。预置 id 来自文件名，改名等于换 id；
  若要让已保存项目继续引用旧 id，请保留原名。
- 暂时下架但保留文件：把该条配置改成对象并加 `"hidden": true`，例如
  `"foo.webp": { "name": "旧素材", "hidden": true }`。脚本会静默跳过它，文件不删。
  下架后请运行一次打包，索引里就不会再出现该条目。

### 改分类名 / 调整分类

- 只改中文名：改 `manifest.json` 的 `name`，运行打包即可；`id`/`dir` 不变。
- 调整分类顺序：调整 `categories` 数组顺序，弹窗标签顺序随之改变。
- 新增分类：在 `presets/` 下建新目录，加一个分类对象（`id` 匹配 `[a-z0-9-]+`、`dir` 指向目录、
  `kind` 为 `background` 或 `overlay`，并给分类级默认 `source`/`license`），运行打包。
  生成的分类块会自动加入 `chunks`。
- 删除分类：从配置移除整个分类对象，手动删除 `presets/<目录>/`，再运行打包；脚本会清掉
  不再声明的旧 `js/presets-data/<id>.js`。

### 改自产素材外观

4 张柔光渐变（`paper-light`/`night-dark`/`mist-blue`/`dusk-warm`）与颗粒叠层（`grain-overlay`）
由确定性随机种子生成：

1. 编辑 `scripts/gen-selfmade.py`（像素参数）或 `scripts/gen-selfmade.sh`（编码参数）。
2. 运行 `./scripts/gen-selfmade.sh`，它只写 `presets/solid/*.webp` 与 `presets/overlay/grain-overlay.webp`。
3. 运行 `./scripts/build-presets.sh` 更新索引/分类块（`solid` 仍按 WebP q78 输出）。

不要用 `gen-selfmade.sh` 生成其他素材；第三方素材一律通过 `manifest.json` 管理。

### 回退到 WebP 生成物

```sh
./scripts/build-presets.sh --format webp --quality 78
```

产物恢复为 `data:image/webp`，运行时无需任何改动即可加载；因为源图就是 WebP q78，这一步直接复用源字节、不产生代际损失。
回退产物体积约 7.6 MB base64，超出 5.0 MB 预算，脚本与 `./build.sh` 只打印警告。改回 AVIF 只需重新运行不带参数的打包。

### 发版

在仓库根目录运行 `./build.sh`（需要时加 `--zip`）。发布构建会复制 `js/` 全部子目录，校验
`index.js` 的 `chunks` 对应的分类块是否齐全、每个分类块是否至少含一条 data URL，并校验预置数据体积
（AVIF 生成物超限即失败，WebP 回退生成物只警告）；`presets/` 与 `scripts/` 不进产物。
发版前请确保已经跑过 `./scripts/build-presets.sh`，且 `git status` 里的生成物是最新的。

## 从零复现

在已 Clone 的仓库里（素材已在 `presets/` 入库）：

```sh
./scripts/build-presets.sh      # 重写 js/presets-data/（索引 + 分类块；依赖 libheif，约 6 分钟）
./build.sh                      # 可选：验证发布产物包含索引与分类块、预置体积在预算内
```

因为源图会被直接复用（WebP 路径）或只做一次「WebP q78 → AVIF q58」转码（默认路径），重复运行不会累积画质损失；
在相同的 ImageMagick/libheif 版本下，生成结果应与仓库中的 `js/presets-data/` 逐字节一致。
