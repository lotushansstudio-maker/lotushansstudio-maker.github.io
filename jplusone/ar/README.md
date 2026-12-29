# 金粉试包

打开摄像头，把手伸进画面，金粉在手上聚成一只实拍的包，大小按手推算。为嘉一奢品 JPLUSONE 制作的试用版。

在线版：https://lotushansstudio-maker.github.io/jplusone/ar/

- `提着`：手指挡在提手前面，包随手晃。`托着`：包立在手掌上。
- 手快速移动时包散成金粉，停下来再聚拢。左右拖动可以转一圈。
- 摄像头画面只在访客的设备上处理，不上传。

## 换一只包
1. 绕着包拍一圈视频，抠图后导出 90 张透明底 webp，放进 `spin/`，第 000 张是正面。
2. `spin.json`：`ppc` 是每厘米多少像素，`cx`、`cy` 是包底中心，`top` 是每一张里提手最高点的位置。
3. `app.js` 里的 `CM`，以及 `index.html` 里的名称和尺寸。

## 文件
- `lib/hand.bin`、`lib/vision.bin`：压缩过的手部识别文件（MediaPipe Hand Landmarker，Apache 2.0）。两个 `.wasm` 是给旧浏览器用的原文件。
- `lib/three.js`：three.js（MIT）。
- `font/`：思源字体，只含页面用到的字（OFL）。改了文字要重新导出。
