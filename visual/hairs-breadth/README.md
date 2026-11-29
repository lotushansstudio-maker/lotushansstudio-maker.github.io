# 差之毫厘 · A Hair's Breadth

1,500 个双摆从同一个位置放手，相邻两个只差十亿分之一弧度。前几秒它们重叠成一根发白的光线；然后突然裂开、展成彩色的扇面，最后散成一整朵混沌之花。名字取自「差之毫厘，谬以千里」。
1,500 double pendulums are released from the same spot, each a billionth of a radian from its neighbour. For a few seconds they move as one white-hot line; then they split into a fan of colour and bloom into chaos.

![preview](preview-split.jpg)

## 怎么玩 · How to play

| 操作 Action | 效果 Effect |
| --- | --- |
| 拖动 · Drag | 摆锤跟着手指走（两节臂的反向运动学），虚线圆是它能到达的范围 · the bob follows your finger; the dashed circle is its reach |
| 松手 · Release | 从这个角度放出 1,500 个双摆 · release 1,500 pendulums from there |
| 「再放一次」· Again | 随机换一个起始角度 · a new random start |
| 「EN / 中」 | 中英切换，和主页共用 · switch language |

不碰它时，完全散开后再看 16 秒，会自动换角度重放。放得越高越快乱；放得低（小角度）几乎不会散开，这本身就是一个实验。

## 数学 · The maths

- 运动方程（等长等质量，θ 从竖直向下量）：
  `α₁ = [−3g·sinθ₁ − g·sin(θ₁−2θ₂) − 2sin(θ₁−θ₂)(ω₂² + ω₁²cos(θ₁−θ₂))] / (3 − cos(2θ₁−2θ₂))`
  `α₂ = 2sin(θ₁−θ₂)(2ω₁² + 2g·cosθ₁ + ω₂²cos(θ₁−θ₂)) / (3 − cos(2θ₁−2θ₂))`
- 四阶龙格-库塔积分，步长 1/240 秒，双精度（一开始的差别只有 10⁻⁹，单精度根本分不出来）。
- 左下角 σ 是所有摆锤到重心的平均距离；右下角画的是 log₁₀ σ。混沌系统里 σ ≈ σ₀·e^{λt}，所以这条曲线是一条斜直线，斜率就是**李雅普诺夫指数 λ**（实时用最小二乘拟合）。λ ≈ 1 s⁻¹ 意味着误差每秒放大约 e 倍：10⁻⁹ 的差别大约 20 秒就变成一整个摆长。

## 灵感来源 · Inspiration

- Travis（travisdoesmath）的 [Chaotic Pendulums](https://travisdoesmath.github.io/chaotic-pendulums/)：一排几乎相同的双摆同时放手
- Chris Wellons 的 [Double Pendulum Chaos (nullprogram, 2018)](https://nullprogram.com/blog/2018/02/15/)
- three.js 论坛 [A Fractal or 122500 double pendulums](https://discourse.threejs.org/t/a-fractal-or-122500-double-pendulums/77584)

本作是从头写的原创实现，没有复制原作代码。

## 技术 · Tech

- 单文件 `index.html`，原生 Canvas 2D，无外部库
- 按颜色分 36 组批量画线（每组一条路径），1,500 根摆臂也很轻
- 光痕画在单独的透明画布上，每帧擦掉 8%，像长时间曝光
- 泛光：缩到 1/4、1/8 再叠加回来
- 手机竖屏自动用 900 个摆

## 改成你自己的 · Make it yours

- 改 `EPS`（初始差别）：10⁻⁶ 会更快散开，10⁻¹² 要等更久
- 改 `N`（摆的数量），或网址加 `?n=3000`
- 改颜色：`stops` 里的四个 RGB
