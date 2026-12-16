# 取景、负空间与焦点层级（framing / negative space / focal hierarchy）

## 结论

3B1B 的"重点突出"不是一个审美形容词，而是三件可复用的机械装置：**帧是一块矩形**（Manim `MovingCamera` 的 frame 被文档定义为"决定相机显示哪片空间的 Rectangle"）；**焦点同时只有一个**（3b1b 源码里每推进一个对象，上一批对象立刻被降级）；**层级用数值梯度实现**（`set_opacity(1)` / `0.5` / `0.2` 在同一帧里共存，而不是"亮一点/暗一点"）。

关键发现是：**梯度值不能跨背景照抄**。3b1b 的 0.5 档建立在纯黑底上（白字@0.5 仍有 5.32:1 对比度，可读）。本站底色是米色 `--bg:#fafaf5`、`--ink:#1a1a1a`（16.62:1），把 0.5 直接搬过来的结果是 3.30:1——低于图形可读线，等于把"支撑层"做成了"看不清层"。所以机制可以迁移，**数值必须按背景重算**：焦点 1.0（16.62:1）、支撑 0.75（7.47:1）、休眠 0.35（2.18:1）。对比度是动态里 alpha 动画的静态等价物，这是本切片能落地的最硬依据。

不迁移的部分要说清楚：`self.camera.frame.scale(1.01)` 那种每帧 1% 的缓慢外扩（`_2022/convolutions/discrete.py` 的 `MovingAverageExample`）、`FadeTransform(last_rect, row_rect)` 让焦点标记"变形到下一个对象"的连续性、以及 `Restore(self.camera.frame)` 的镜头回退——三者在静止帧里都不存在。静止帧没有"等一会儿会变亮"，也没有"镜头会退回来"，所以必须直接把动画的**终态**画成唯一状态，并且把"一次一个"从时间保证改成**数量保证**。

现状测量（`site/q/*.html` 全部 119 张 400×260 图，只统计 rect 与 text 的精确坐标）：中位边距 L10 R18 T8 B20，48/119 张下边距 ≤16px（最紧 2px），50/119 张左边距 ≤8px，47/119 张 ink 宽度 >370px，中位 11 个文字标签、48 张 ≥14 个，矩形填充中位占画布 21.9%。也就是说：**几乎每张图都在出血边作画，且所有标签同权**。典型反例 `t0q0.html` 有 13 个 `class="accent"` 实心块（10 个因果 mask 格 + 3 条权重条）——"焦点"出现了 13 次，等于没有焦点。

## 规则

- 规则 R1 帧先于物：先定焦点簇的矩形，再让 400×260 成为这条矩形的裁切结果。
  做法：焦点簇（1 主 + 至多 2 支撑）的外接框宽度取帧宽 0.65–0.75，再按物体宽度的 1.0–1.2× 留边；允许 1–2 个次要物体被右/下边缘裁掉（出血）。
  理由：Manim 文档把 frame 定义为"a Rectangle … determining which region of space the camera displays"，而 3B1B 的装帧动作是把帧装到物体上——`self.camera.frame.animate.set(width=text.width * 1.2)`，物体占帧宽 83%、两侧各约 8.3%。是先有裁切、物体被裁进来；不是先摆满、再画个框。
  来源：moving_camera_scene 文档示例 `ChangingCameraWidthAndRestore`；`MovingCamera` 类文档（frame 定义）。

- 规则 R2 三档梯度：1.0 焦点 / 0.75 支撑（或用 `.mute` 令牌）/ 0.35 休眠（按米色底重算，不照抄 3B1B 的 0.5 / 0.2）。
  做法：焦点 `.ink`（16.62:1）；支撑 `.mute`（5.10:1）或 `ink@0.75`（7.47:1）；休眠 `opacity:.35`（2.18:1）。一帧内三档必须同时出现，且每档至少 1 个对象。
  理由：`_2022/convolutions/discrete.py` 的 "Go Through diagonals" 循环里，同一帧同时执行 `to_highlight.animate.set_opacity(1)`、`to_fade.animate.set_opacity(0.2)`、`blue_dice/red_dice.animate.set_opacity(0.5)`——焦点、休眠、上下文三层齐备。但那是黑底：白@0.5 = 5.32:1；米底黑@0.5 = 3.30:1，已经跌破可读线。梯度是机制，数值是背景的函数。
  来源：3b1b `discrete.py`；对比度按 WCAG 相对亮度公式本地计算。

- 规则 R3 一处焦点标记：静止帧里焦点标记只能有一个，多高亮等于无焦点。
  做法：每张图 ≤1 个 accent 描框（`fill:none`），其余候选焦点只降级、不描框、不填色。
  理由：3b1b 扫描矩阵行时，每步把全部行降到 0.25 只把 `rows[index]` 抬回 1，而且用 `FadeTransform(last_rect, row_rect)` 让那个粉色框**变成**下一行的框——是同一个标记在一条轨迹上移动，不是每行各画一个。动态里"一次一个"由时间保证；静止帧没有时间，只能由数量保证。
  来源：`_2024/transformers/mlp.py` 行扫描循环（`for index in range(1, 7)`）。

- 规则 R4 降级会连描边一起降，光环必须画在被降级组之外。
  做法：把透明度下到 `<g>` 上（CSS opacity 级联到 stroke / 边框），焦点标签的底色描边用独立兄弟节点，或 `paint-order: stroke`。
  理由：Manim 源码里 `set_opacity` 一次改三样——`set_fill`、`set_stroke`、`set_stroke(..., background=True)`。正因为它会把背景描边一起抹掉，3b1b 在 `embedding_array.target.set_opacity(0.5)` 之后立刻给焦点那行补 `set_backstroke(BLACK, 2)`，另处用 `question.set_backstroke(BLACK, 3)` 把字从密集行里"挖"出来。
  来源：`manim/mobject/types/vectorized_mobject.py` 的 `set_opacity` 实现；`mlp.py`。

- 规则 R5 遮挡即切换：静态帧用背景色补丁盖掉旧状态，只留 ghost。
  做法：before/after 不要并置成两张同权图；旧状态用 `fill: var(--bg)` 的矩形压住，或只保留 `opacity:.35` 的一份 ghost。
  理由：`_2022/visual_proofs/lies.py` 的 `Proof3Slide` 与 `LastSideBySide` 都在 `construct` 第一行 `self.add(FullScreenRectangle())`——一块铺满帧的底色矩形一次性遮掉先前所有内容，不需要转场。镜头切换的本质是遮挡，不是缩放、不是并排。
  来源：`lies.py` 两个类。

- 规则 R6 尺寸比是第三根杠杆：焦点线性尺寸 ≥1.5× 对照组。
  做法：焦点 1.0、对照组 0.75，并同时位移 8–12px（"尺寸 + 透明 + 位移"三信号降级）。
  理由：`_2026/hairy_ball/supplements.py` 里 `features[0].animate.scale(1.25, about_edge=LEFT)` 与 `features[1].animate.scale(0.75, about_edge=LEFT).set_fill(opacity=0.5).shift(DOWN)` 同帧发生，比值 1.25/0.75≈1.67；`mlp.py` 里标题退场也是 `scale(0.75).set_opacity(0.5)`。层级是复合信号：单靠 alpha，在米底上根本压不住。
  来源：`supplements.py`；`mlp.py`。

- 规则 R7 主动留一条静默带：内容不占满宽度，脚手架画淡而不是删掉。
  做法：主簇宽 ≤ 帧宽 75%，保留一条 ≥48px 的连续纵向静默带；网格/轴/容器画成 0.35 透明。
  理由：`discrete.py` 的 `WaysToCombine` 把三组坐标轴设成 `width=FRAME_WIDTH * 0.5 - 1` 再 `move_to(midpoint(ORIGIN, RIGHT_SIDE))`——内容只占右半、左半整片空着。同一文件里 `self.camera.frame.scale(1.01)` 是每帧 1% 的缓慢外扩，作用就是让边距被持续"重新打开"；静止帧没有这个外扩，边距只能一次性给足。`supplements.py` 的三维脚手架写明 `cubes.set_fill(opacity=0)` + `set_stroke(WHITE, 1, 0.25)`：空间要画出来，但压到 25%。
  来源：`discrete.py`（WaysToCombine / MovingAverageExample）；`supplements.py`。

- 规则 R8 有效区用"外侧变暗 + 一个括号"表达，不画边框。
  做法：失效/越界区域降到 0.35，有效段上方只放一个 brace + 一行标签。
  理由：convolutions 里 `conv_arr[:2].animate.set_opacity(0.25)` 与 `conv_arr[-2:].animate.set_opacity(0.25)` 两端同时压暗，配 `Brace` 与文字 "Only consider full overlaps"，把"哪段算数"写进对比里。再加一个边框只会多出一条高对比线，和真正的焦点抢注意力。
  来源：`discrete.py`（卷积分支的有效区标注）。

- 规则 R9 两层：可被裁切的内容层，和不参与裁切的 HUD 层。
  做法：标题固定在顶部带（基线 y≈20），脚注固定在底部带（基线 y≈248），两带各 ≥24px 且永不被内容侵入；内容只住 y∈[48,224]。
  理由：`mlp.py` 调用 `data_modifying_matrix(self, up_proj, word_shape=(4, 7), fix_in_frame=True)`——标注被钉在相机帧上，而内容在变，说明帧坐标系与内容坐标系本来就是两层。静止帧的帧不动，但"以后重裁"等价于相机移动，所以文字必须一开始就住在不参与裁切的位置。
  来源：`mlp.py`。

## 对静态 SVG 的动作

- **A1 先量后画（改所有 `site/q/*.html` 的 `<svg viewBox="0 0 400 260">`）**：定稿前算一次 ink bbox，要求 `min(x) ≥ 24`、`max(x) ≤ 372`、`min(y) ≥ 16`、`max(y) ≤ 236`，即四边至少留 24px 出血余量。当前中位 L10 R18 T8 B20、48/119 张下边距 ≤16px，这一条先修出血。若焦点簇按 R1 只占 65–75% 宽，则簇宽落在 260–300px，两侧自然各留 ≥50px。
- **A2 把梯度做成 token，不写内联 opacity（改 `site/assets/qfig.css` 第 123–129 行区块）**：保留 `.ink`（16.62:1）、`.mute`（5.10:1），新增 `.ghost { opacity: .35 }`（2.18:1，仅用于"存在但不读"的对象），并显式禁止 `.accent` 施加透明度——`#3553ff` 本身只有 5.23:1，@0.5 掉到 2.19:1，蓝色身份直接失效。三档各至少 1 个对象，一档不用就等于没做层级。
- **A3 全图只留一处 accent 描框（以 `t0q0.html` 为样板）**：把 13 个 `class="accent"` 实心块压到 2 类——因果 mask 的 10 格整体改 `class="ghost"`（保留形状，不抢眼），只在"本行被允许看到的那一条对角线"上用 `<rect class="accent" fill="none" stroke-width="1.5">` 贴住一个 28×28 格（`x = 44 + 30k`，`y = 54 + 30k`，buff 2–3px）；同一直角三角形只允许这一处描框。剩下 3 条 `accent` 权重条（`w1/w2/w3`；`w4` 本就是 `brown`）视作**同一焦点簇的输出**，允许保留实心，但不得再加框——焦点是"一行 + 它的输出"，不是"13 个并列的东西"。`mask` 标签现在停在 `x=168,y=50` 的矩阵右上角、悬空指着空白，需移到被遮住的上三角首个格子（`x≈74,y≈44`）并改成 ≤6px 的引线。
- **A4 用遮挡替代并置（`t0q0` 左侧矩阵 vs 右侧权重条）**：右侧权重区若表达的是"对左矩阵某一行的计算结果"，就不该与左矩阵同权并列；把左矩阵除焦点行外整体 `.ghost`，并在右侧权重区底部铺一块 `fill: var(--bg-surface)` 的 `<rect>`（如 `x=196,y=44,width=196,height=60`）作为"结果面板"的底色，用底色遮挡来制造层级分离，而不是靠再加一个边框。
- **A5 复合降级（所有含"主/次对照"的图）**：被降级的对照组同时施加三信号——线性尺寸 0.75×（如 28px 格改 21px）、`.ghost`（0.35）、下移或右移 8–12px；焦点组与它的尺寸比 ≥1.5×。单靠透明在米底上到 3.30:1 就到底了，必须叠尺寸。
- **A6 留静默带（`t0q0` 与中位宽度 >370px 的 47 张）**：主簇改到 `x∈[24,276]`，把 `x∈[276,400]` 一段 ≥100px 的纵向带清空，只允许 `class="box"` 的 1px 网格线穿过、不许任何 `<text>` 落入；网格线改 `opacity:.35` 而非删除，保留空间感。
- **A7 有效区不画边框（`t0q0` 的 mask 语义）**：把"上三角无效"表达成 `.ghost` 的 6 个格子（`(44,54)…(134,114)` 之外的对角以上部分）而不是靠 13 个同权实心块；`mask` 二字改为一个短 brace 压在无效区下沿（如 `M46 152 L46 158` 的 6px 折角 + 文字），标签与被标注物必须相邻 ≤6px。当前 `t0q0` 的 `mask` 与它描述的对象相距 30px 以上，属于"标注脱离锚点"。
- **A8 HUD 分层（全部 119 张）**：顶部标题基线锁 `y=20±2`（`font-size 16` 时占 20–8=12 至 24 的带），底部脚注基线锁 `y=248±2`，两带各 ≥24px；中间 `y∈[48,224]` 只放内容。当前 48/119 张下边距 ≤16px、中位 11 个标签里多数在 `y>230`，脚注已经贴到出血边——先按这条把脚注抬到 248 基线并保证其上方 12px 内无内容。

## 来源

- https://docs.manim.community/en/stable/reference/manim.camera.moving_camera.MovingCamera.html （HTTP 200；frame 定义："a Rectangle … determining which region of space the camera displays"）
- https://docs.manim.community/en/stable/reference/manim.scene.moving_camera_scene.html （HTTP 200；`ChangingCameraWidthAndRestore` 的 `set(width=text.width * 1.2)`、`MovingAndZoomingCamera` 的 `set(width=s.width*2)`、`Restore(self.camera.frame)`）
- https://raw.githubusercontent.com/3b1b/videos/master/_2022/convolutions/discrete.py （HTTP 200；三档 opacity 共存、`conv_arr[:2]/[-2:]` 两端压暗 + `Brace`、`self.camera.frame.scale(1.01)`、`width=FRAME_WIDTH * 0.5 - 1`）
- https://raw.githubusercontent.com/3b1b/videos/master/_2024/transformers/mlp.py （HTTP 200；行扫描 `set_opacity(0.25)` + `rows[index]` 1 + `FadeTransform(last_rect, row_rect)`；`set_backstroke(BLACK, 2/3)`；`phases[1:].set_opacity(0.1)`；`fix_in_frame=True`）
- https://raw.githubusercontent.com/3b1b/videos/master/_2022/visual_proofs/lies.py （HTTP 200；`self.add(FullScreenRectangle())` 作为整帧遮挡）
- https://raw.githubusercontent.com/3b1b/videos/master/_2026/hairy_ball/supplements.py （HTTP 200；`scale(1.25)` / `scale(0.75)+set_fill(opacity=0.5)+shift(DOWN)`；`cubes.set_fill(opacity=0)` + `set_stroke(WHITE,1,0.25)`）
- https://raw.githubusercontent.com/ManimCommunity/manim/main/manim/mobject/types/vectorized_mobject.py （HTTP 200；`set_opacity` 同时改 fill / stroke / background stroke）
- https://docs.manim.community/en/stable/reference/manim.scene.zoomed_scene.ZoomedScene.html （HTTP 200；`zoom_factor=0.15`、`zoomed_display_height/width=3`、`zoomed_display_corner`——放大镜内嵌面板的参数，静止帧里等价于一个固定尺寸的 inset 框）
- https://raw.githubusercontent.com/ManimCommunity/manim/main/manim/_config/utils.py （HTTP 200；`frame_height` 默认 8.0、`frame_width = frame_height * aspect_ratio`——帧由"高度 + 宽高比"定义，所以任何裁切都是一次高度/比例决策）
- https://docs.manim.community/en/stable/reference/manim.mobject.mobject.Mobject.html （HTTP 200；默认 `color=ManimColor('#FFFFFF')`，黑底白线是 3B1B 的默认底，本站米底必须重算梯度）

说明：本切片未取到 3B1B 视频字幕（上游不可访问），全部机制证据来自 `3b1b/videos` 的成片源码、Manim 官方文档与源码文件；未引用任何视频时间点。

verdict: PASS
