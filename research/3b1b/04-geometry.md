# 几何优先：用坐标、向量与曲线替代盒子

## 结论

3B1B 的解释力主要来自一个次序：先把空间铺出来，再把对象放进去。坐标轴先出现，数字后加；向量是箭头；函数是曲线；矩阵是"基向量被送到哪里"；变换是同一片空间在动。文字从不单独成图例，而是贴在对象的尖端上（`coords.next_to(v.get_end(), ...)`，chapter3.py 的 `TrackBasisVectorsExample`）。

本站现状可核：`site/q` 下 119 张题图，viewBox 全部是 `0 0 400 260`；平均每图 10.4 个 `<rect>`、12.5 个 `<text>`、0.9 个 `<path>`、4.8 条 `<line>`；64/119 张有 ≥8 个矩形，59/119 张有 ≥12 个文字节点，83/119 张用虚线连接器，而**只有 6/119 张含曲线**。也就是说，词汇表是盒子加箭头，坐标与曲线基本缺席——哪怕题目本身是连续量（batch、token 数、显存、预算、吞吐）。唯一像样的几何样板是 t0q8 的 Chinchilla 图：两支带箭头的轴、一条 iso-compute 贝塞尔曲线、三个点、最优点垂足到两条轴。

静态图拿不到运动和镜头，所以 3B1B 的 morph 只能退化三件东西：同一根轴上的两个位置（实线是现在，虚线是改前）、一个从原点出发的箭头、一条从曲线垂到刻度的虚线。凡是必须"播放一次变换"才看得懂的设计，都不该进 400×260。

判定一张图该是 plot／向量图还是 flow，用这六条测试：
1. 两个量共享单位、且一个随另一个变 → 坐标图（吞吐 vs batch、loss vs token、显存 vs 序列长）。
2. 量跨数量级 → log 轴；永远不要用一排等高盒子表示 1k／100k／1M。
3. 对象有方向和大小（梯度、注意力权重、KV 增长方向）→ 向量图：原点 + 箭头 + 端点标签。
4. 只有先后、分支、失败回退，且顺序不可交换（prepare→approve→commit；网关→缓存→预算→路由→降级）→ 保留 flow。
5. 图里每个 rect 都能改写成"轴上的一个点"→ 它本来就不是流程。
6. 同一对象既要数值又要形状 → 并置在同一张图里用细引线连起来，不做两个盒子。

不迁移的部分：镜头推拉（ZoomedScene）、`apply_transposed_matrix` 的整网格形变、按时间分层的 progressive disclosure、LaTeX 公式的宽排版（400px 内会挤成一片）。静态替代品分别是：同一轴上的幽灵位置（`leave_ghost_vectors` 的静态对应）、箭头方向、刻度、12–14px 等宽数字。

## 规则

- 规则 R1 坐标先于对象。做法：400×260 内先画两条带箭头的轴，x 长 336、y 长 190，左边和下边各留 32px 给刻度文字；先只画轴与刻线，数字按需要再出现，轴名贴在轴末端而不是图例区。理由：Manim 的 `Axes` 默认 `x_length=12, y_length=6, tips=True`，`NumberLine` 默认 `include_numbers=False`、`tick_size=0.1`、`include_ticks=True`，`LinearTransformationScene` 默认 `show_coordinates=False`——坐标系先生效，数字是后加的图层，所以网格在没有数字时也读得懂；这一课开篇引 Weyl："The introduction of numbers as coordinates is an act of violence."，先有空间再有数字正是对这句话的操作化。来源 https://docs.manim.community/en/stable/reference/manim.mobject.graphing.coordinate_systems.Axes.html 与 https://www.3blue1brown.com/lessons/vectors
- 规则 R2 矩阵画成"基向量的落点"，不画成四个数字框。做法：一个原点 + 两支箭头（î、ĵ），各自尖端贴一列坐标；列的颜色与它对应的箭头同色，列从矩阵位置用一条引线直接连到尖端。理由：chapter3.py 里 `ColumnsToBasisVectors.move_matrix_columns()` 把 `Matrix` 的两列取成独立 VMobject、分别染 `X_COLOR`/`Y_COLOR`，再用 `Transform` 把坐标标签送到向量尖端（`path_arc=np.pi/2`）；`LinearTransformationScene` 里 `i_hat_color='#83C167'`、`j_hat_color='#FC6255'`，颜色承担身份，不承担装饰；`Matrix` 本身是带括号的排版对象（`v_buff=0.8, h_buff=1.3, left_bracket='['`），条目之间靠间距分组，不靠边框。来源 https://github.com/3b1b/videos/blob/master/_2016/eola/chapter3.py 与 https://docs.manim.community/en/stable/reference/manim.mobject.matrix.Matrix.html
- 规则 R3 跨数量级就换 log 轴，让比较变成"点在线的哪一侧"。做法：一条轴按 decade 等距（10⁹/10¹⁰/10¹¹/10¹²），刻度写作 10^k 而不是全数字；参考线（iso-compute、roofline 上限）画成曲线，比较位置画成点，点落在线上方/下方即是结论。理由：`LogBase(base=10, custom_labels=True)` 的 `function(value) == 10**value`，标签默认长成 `10^2`；3B1B 讲行列式时也把"面积被放大几倍"当成可读的几何量而不是代数结论（"measure the factor by which the area of a given region increases or decreases"）。来源 https://docs.manim.community/en/stable/reference/manim.mobject.graphing.scale.LogBase.html 与 https://www.3blue1brown.com/lessons/determinant
- 规则 R4 标签贴对象，不设图例。做法：数值标签放在箭头尖端外 8px、与对象同色（`\vec{v}` 的坐标列就贴在 `v.get_end()` 右侧）；公式用一支短箭头指到它描述的那个点，而不是写在标题区。理由：chapter3.py 的 `coords.next_to(v.get_end(), np.sign(...)*RIGHT)` 与 nn/part2.py 的 `Arrow(formula.get_bottom(), dot.get_center())` 都是同一手法——读图时眼睛不需要在图例和图形之间来回跳。来源 https://github.com/3b1b/videos/blob/master/_2017/nn/part2.py
- 规则 R5 先给候选集，再只留一个。做法：在一个点周围画 4–8 支等长灰色箭头，全部同权；被选中的那支改实线加粗并配文字，反方向用同一支箭头旋转 180° 画成红色虚线，两者之间画一段带圆点的小圆弧表示这就是转 π。理由：nn/part2.py 的 `TwoVariableInputSpace.ask_about_direction()` 先摆 `compass_directions(8)` 的 8 支白箭头，`show_gradient()` 里只把 `arrows[3]` 用 `Transform` 换成绿色箭头、其余 `FadeOut`，再 `anti_arrow.rotate(np.pi, about_point=dot.get_center())` 得到红色负梯度；梯度课正文说 "taking the negative of that vector gives you the direction to step which decreases most quickly"；Manim 把这种角度关系做成对象 `Angle(line1, line2, radius=None, quadrant=(1,1), dot=False)`，画的是弧加圆点，不是"180°"这个词。来源 https://www.3blue1brown.com/lessons/gradient-descent 与 https://docs.manim.community/en/stable/reference/manim.mobject.geometry.line.Angle.html
- 规则 R6 读一个数用垂足，不用数字盒子。做法：先画曲线，再在曲线上画点，从点垂一条虚线到轴，值写在轴的刻度处（或写在这条虚线与轴的交点旁），不在旁边再开一个矩形写 "w=3"。理由：nn/part2.py 的 `SingleVariableCostFunction.find_exact_solution()` 用 `get_vertical_line_to_graph(x, graph, line_class=DashedLine)` 把 `w_min` 落到轴上，再用 `Arrow` 把 `dC/dw=0` 指到那个点；轴标签 `x_axis_label="$w$"` 是 `GraphScene` 的属性而不是自由文字。来源 https://docs.manim.community/en/stable/reference/manim.mobject.graphing.number_line.NumberLine.html
- 规则 R7 用单位面积量化缩放。做法：先画一个 1×1 的单位方格，再画它被变换后的形状；面积比写在形状内（"2.4×"），整张网格一起形变，说明"任何区域同倍数"。理由：`LinearTransformationScene.add_unit_square` 是内置方法，行列式课把"unit square 变成什么"当作整段论证的核心，因为网格线保持平行等距，所以一个方格的比例就是全空间的比例。来源 https://docs.manim.community/en/stable/reference/manim.scene.vector_space_scene.LinearTransformationScene.html
- 规则 R8 连续量用位置，离散顺序才用箭头。做法：batch、并发、预算这类量画在轴上两个点之间，改前位置留虚线；只有不可交换的先后（审批门、状态机、降级链）才连箭头。理由：3B1B 用 movement 表示函数（线性变换课："a great way to understand functions of vectors is to use movement"），静态里 movement 只剩"旧位置留影"这一个合法退化形式，`LinearTransformationScene(leave_ghost_vectors=True)` 正是把这条退化做成了开关；其余情况硬画箭头会把连续量误读成步骤。来源 https://docs.manim.community/en/stable/reference/manim.scene.vector_space_scene.LinearTransformationScene.html 与 https://www.3blue1brown.com/lessons/linear-transformations
- 规则 R9 箭头按长度定粗细，别照搬 6px。做法：400px 宽内箭头长度 ≥40px 才留尖端，短线只画成 2px 线段或圆点；箭头描边取 2–3px，尖端长度不超过线段长度的 1/4。理由：`Arrow` 默认 `stroke_width=6`、`buff=0.25`，尖端受 `max_tip_length_to_length_ratio=0.25` 和 `max_stroke_width_to_length_ratio=5` 双重约束——长度一短就被上限压成黑块；而 `Vector` 把 `buff` 覆盖成 0，是为了让尾巴精确落在原点上（`Vector(direction=[1,0,0], buff=0)`，Bases: Arrow）。图里所有"从原点出发"的量都该用 buff=0 的语义，其他连接线才留 1–2px 缝。来源 https://docs.manim.community/en/stable/reference/manim.mobject.geometry.line.Arrow.html 与 https://docs.manim.community/en/stable/reference/manim.mobject.geometry.line.Vector.html

## 对静态 SVG 的动作

- A1 t3q9（可逆/不可逆审批门）：删掉 y=88 上 4 个 84×60 的 rect（x=12/109/206/303）、4 条竖 dash 和 y=160 的时间轴线；换成一条 y=150、x=24→384 的可逆性数轴，刻度 0..4 对应 只读／草稿／预演／写库／支付；0–2 段画 3px 实线，3–4 段画 3px 红色；审批门画成 x=252 处一条 y=104–196 的竖虚线加一个实心三角；原"可逆:讀/草稿/預演"胶囊改成轴上方 14px 一行字，不加框。
- A2 t0q8（Chinchilla）：保留现有构造——两支带箭头的轴、一条 iso-compute 曲线、三个点与垂足，这是全站少见的正确样板——把两支线性轴改成 log–log，x/y 各标 10⁹…10¹² 四个 decade；三个点**都**加垂足虚线到两条轴（现在只有最优点有）；"N（参数）"“D（token）”从 (48,38)/(372,224) 移到轴末端；文字从 9 个压到 6 个。
- A3 吞吐/延迟 vs batch（roofline 类）：轴起点 (48,210)，前段 45° 上升、膝点后折平的 L 形曲线一条；膝点画 r=5 的点并直接写 `(batch*, tok/s)`；删掉"小/中/大 batch"三个 rect，改成一个"memory-bound / compute-bound"的分区只在轴上方各出现一次。
- A4 KV／attention：T×T 矩阵画成 8px 方格网（30×22 格，占 240×176），行=query、列=key，最右一列加 accent 表示"新 token 只追加一列"，格子 opacity 表示权重；右侧 x=352 一条竖数轴表示缓存字节随 S 线性增长，刻度在轴右侧竖排。
- A5 网关降级链：这是合法的 flow，保留箭头，但把 4 个 rect 压到 96×34 并让主链路都落在同一条 y=120 基线上；只有降级分支才换 y（y=196）；虚线只用于非默认路径。
- A6 before/after 对照：任何"改前/改后"都在同一根轴上取两点，实线=现在、虚线=改前，中间不另开盒子（对照 t3q9 现在用两排盒子表达同一件事）。
- A7 文字预算：现在平均 12.5 个 `<text>`，几何化后压到 ≤7：标题 16px 一句、轴名 2 个（13px）、端点标签 ≤4 个（13–14px，与对象同色）；标签一律贴尖端外 8px，禁止在图内另开说明块。

## 来源

- https://www.3blue1brown.com/lessons/vectors
- https://www.3blue1brown.com/lessons/linear-transformations
- https://www.3blue1brown.com/lessons/determinant
- https://www.3blue1brown.com/lessons/gradient-descent
- https://github.com/3b1b/videos/blob/master/_2016/eola/chapter3.py
- https://github.com/3b1b/videos/blob/master/_2017/nn/part2.py
- https://docs.manim.community/en/stable/reference/manim.mobject.graphing.coordinate_systems.Axes.html
- https://docs.manim.community/en/stable/reference/manim.mobject.graphing.number_line.NumberLine.html
- https://docs.manim.community/en/stable/reference/manim.mobject.geometry.line.Vector.html
- https://docs.manim.community/en/stable/reference/manim.mobject.geometry.line.Angle.html
- https://docs.manim.community/en/stable/reference/manim.mobject.geometry.line.Arrow.html
- https://docs.manim.community/en/stable/reference/manim.mobject.graphing.scale.LogBase.html
- https://docs.manim.community/en/stable/reference/manim.mobject.matrix.Matrix.html
- https://docs.manim.community/en/stable/reference/manim.scene.vector_space_scene.LinearTransformationScene.html

PASS
