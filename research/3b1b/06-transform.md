# 变换即证明：把 morph 翻成静态的「前后对 + 幽灵」

## 结论

在 3b1b 的片子里，变形不是转场，是论证。他把「同一性」做成一个可见事件：同一坐标系里，一个物件从「之前」连续走到「之后」，观众亲眼看到「这两张图是同一个东西的两种读法」。这不是风格判断，是库里的默认值——`Transform` 的 `replace_mobject_with_target_in_scene` 默认 `False`，文档写明 "Otherwise, `target_mobject` is never added and `mobject` just takes its shape"，即场景里始终只有一个对象，它改了形状。`ReplacementTransform` 把旧对象移出场景，`TransformFromCopy` 先 `mobject.copy()` 再让副本飞过去、源原地不动。三个类只差一个布尔量，却是三种不同的断言：它还在这儿（只是形变）／它被换掉了／它作为参照留在原地。静态图落笔前必须先选一个；要证明同一性，就只能选「源留下、副本到达」，也就是幽灵加实体。

静态没有 alpha 轴，所以只能把时间换成一个空间轴：同一坐标系、同一基线、左右并置。代价是精度换了地方。观众不再看中间帧，而是靠「哪些像素在两侧重合」推断「没变」，靠「哪些不重合」读出「变了什么」。因此一张对照图的分辨率不在线条，在重合精度：基线差 2px、字号差 1 级、同一个盒子 x 偏 6px，都会被读成第二个论点。3b1b 自己在正文里已经把这件事写下了：讲线性变换时他要求 "keep a static copy of the grid in the background, just to help keep track of where everything ends up relative to where it starts"。幽灵不是怀旧，是坐标系。

第二件不能省的是路径。端点不决定路径：`TransformPathArc` 的例子把同一个目标位用 `examples = [-90, 0, 30, 90, 180, 270]` 六种弧角走一遍，注释写着 "Positive angles move counter-clockwise, negative angles move clockwise"；`ApplyComplexFunction` 干脆把转角从函数里算出来（`self.path_arc = np.log(func1).imag`）。+90° 与 −270° 落点相同、含义相反。静态图若只用一根直箭头连前后两态，就把「转过去」压成了「挪过去」，丢掉的恰好是被证明的那个量。箭头要弯，弧上要带角度。

第三件是对应关系必须画出来。动画靠「同一时刻」免费给出配对：Fourier 那一页说缠绕图上的向量 "its length is changing to match the height of the sine graph up top at the corresponding time"——共同时刻线就是配对凭证。静态没有这条线，等价表示之间就得共享一根显式轴（t、i、j）再加至少三对同色小点；否则「这两张图是一回事」只是标题里的一句断言。`TransformMatchingShapes` 把机制说透了：配对默认按归一化后的形状哈希算（"after translation to the origin, fixing the submobject height at 1 unit, and rounding the coordinates to three decimal places"），形状对不上就得靠 `key_map` 手工声明。静态图永远处在「手工声明」这一侧。

不可搬：三维相机绕行、连续形变里的中间态（除非中间态本身就是论点）、时间轴与音频、用动画遮掩缺失的坐标轴。可搬：前后并置、幽灵、弧上的角度、配对点、以及「只让一个量不动」。

## 规则

- 规则 R1 变形只用来断言同一性，不用来做转场。做法：一张对照图只允许两种合法读法——「这两态是同一个东西」或「这一步改变了什么」；两者都说不出的，删掉其中一态。理由：`Transform` 的语义是同一 mobject "will be mutated to become the target_mobject"；拿它做转场等于向读者承诺一个不成立的同一性。来源：https://docs.manim.community/en/stable/reference/manim.animation.transform.Transform.html
- 规则 R2 旧态不删，降级成幽灵。做法：旧态留原位，`class="ghost"`：`stroke=mute`、`stroke-dasharray:4 3`、`fill-opacity:0`、字号尺寸不缩；新态用实线；幽灵与实体之间只连一根弧。理由：`ReplacementTransform` 与 `Transform` 的唯一差别就是「旧对象是否留在场景」，而读位移必须有参照物；删掉旧态，读者就没有「相对哪儿」。来源：https://docs.manim.community/en/stable/reference/manim.animation.transform.ReplacementTransform.html
- 规则 R3 除被证明移动的那一个元素，两侧像素级重合。做法：对照图里允许的坐标差只有一个；轴、基线、同组盒子、字号、行距在两态必须同值，出现第二处漂移就重排。理由：`Transform.begin()` 在插值前先 `align_data_and_family` 把源与目标的结构对齐，结构不一致根本没法插值；静态同理——结构不重合，读者插不出「中间」，只能读出「两张图」。来源：https://github.com/3b1b/manim/blob/master/manimlib/animation/transform.py
- 规则 R4 弧度是信息，不是装饰。做法：旋转用弧线箭头并在弧上标角度（+90°／−90°）；两元素换位用两条不同半径的弧分道，不用一条直线穿过。理由：端点相同而路径不唯一，曲率是唯一能区分「转过去」与「挪过去」的量；`path_arc=0` 时库走 `straight_path`，非零才走 `path_along_arc`，`CyclicReplace` 默认就给 `path_arc=90*DEG`，正是为了避免换位看起来像对穿。来源：https://docs.manim.community/en/stable/reference/manim.animation.transform.Transform.html
- 规则 R5 一张对照图只设一个不变量，并让它一动不动。做法：图注点名不变量（面积／长度／方向／个数／顺序），让它成为两态中位置、颜色、尺寸都不变的唯一元素；被证明的量用一个数值对写出（`1 → 6`）。理由：Determinant 一页全靠「1×1 方格 → 2×3 矩形」这一个被跟踪区域，结论读成 2×3=6；不变量不动，变化量才有参照；不变量一多等于没有。来源：https://www.3blue1brown.com/lessons/determinant/
- 规则 R6 等价表示之间必须共享一根显式轴和至少三对配对点。做法：两态共享同一根轴或同一组索引标注（t、i、j），并在 ≥3 对对应点上用同色小圆点，起点与终点各标一次。理由：动画用「对应时刻」自动配对（Fourier 页原文 "at the corresponding time"），静态没有共同时刻线；`TransformMatchingShapes` 的配对靠形状哈希，配不上要 `key_map` 手工给。来源：https://www.3blue1brown.com/lessons/fourier-transforms/
- 规则 R7 等式里的项迁移，只让一个项动，其余每一项像素级不动。做法：迁移的项在旧位留 ghost，新位实体，弧上标运算符号（`−b²` 要写出负号）；等号、其余项、上下标位置全部原样。理由：项迁移本身就是等式的证明步骤，被证明的是「其余不变、只这一项换了位置与符号」；`TransformMatchingTex` 的匹配键是 `tex_string`（"Two submobjects match if their `tex_string` matches."），示例 `MatchingEquationParts` 正是把 `b²` 从左搬到右并且翻号。来源：https://docs.manim.community/en/stable/reference/manim.animation.transform_matching_parts.TransformMatchingTex.html
- 规则 R8 只在单侧出现的元素只能淡出或消失，不能平移。做法：允许有位移的元素必须在两态都存在且真对应；只在旧态有的，留 ghost 或不留，绝不飞向另一边。理由：让没有对应物的元素移动等于凭空造一条对应关系；`TransformMatchingShapes` 把这件事拆成两个开关 `transform_mismatches` / `fade_transform_mismatches`，默认不把不匹配的部分变形。来源：https://docs.manim.community/en/stable/reference/manim.animation.transform_matching_parts.TransformMatchingShapes.html
- 规则 R9 全局断言靠同构实例的重复，不靠「同理」。做法：说「处处如此」时画 ≥3 个同尺寸同间距的实例，只让数值变；一个英雄例子加一句「同理」不算证明。理由：Determinant 页的推广原文是 "whatever happens to one square in the grid happens to any other square... grid lines remain parallel and evenly spaced"——重复本身是归纳步骤；静态图里重复的一致性就是那个步骤的可视化。来源：https://www.3blue1brown.com/lessons/determinant/
- 规则 R10 位移不改变身份：源与副本同长、同向、同色。做法：证明「位置不属于身份」时画两份完全同长同向同色的箭头，只把尾巴挪开，用虚线连两个尾巴，箭头本身不改长度与角度。理由：Vectors 页原文 "as long as those two facts are the same you can move it around and it's still the same vector"——被断言的是长度与方向两项，任何其他差异都会污染结论。来源：https://www.3blue1brown.com/lessons/vectors/

## 对静态 SVG 的动作

- 在 `qfig.css` 增一个 `.ghost`：`stroke: var(--mute)`、`stroke-dasharray: 4 3`、`fill-opacity: 0`、`opacity: 1`。幽灵最小可辨尺寸：盒子 ≥22 高、文字 ≥12 单位、线宽 ≥1.2，因为缩到 50% 转灰度后幽灵必须还在（DESIGN.md 规则 12）。
- `t0q13`（Pre-LN vs Post-LN）：现在两行各有一条残差基线（y=80 与 y=160），同一个「注意力」盒在第一行 x=140..206、第二行 x=65..131，读者读不出是同一个盒子。改为共享基线 y=80；注意力盒在两态固定 x=140..206、y=38..60（像素级重合）；RMSNorm 幽灵留在 Pre 位 x=65..131，实体画在 Post 位 x=275..341；两者之间一根弧，起点 (131,49)，从 + 号下方 y≈100 绕到 (275,160)，弧上写「+ 主层之后」。删掉第二行重复的「注意力」文字，标签预算省 1 个。
- `t0q11`（四种解码）：六根柱子已在四格里逐像素复制（x=20/39/58/77/96/115，高 30/19/10/6/4/3），这是本站已经做对的「不变量」；但「留下谁」只靠透明度暗示，切割线没画。改为四格同基线、每格叠一条竖切割线（argmax x=32、k=3 x=70、top-p x=80），切割线的位置成为唯一变量；线右侧统一降到 mute，删掉全部 `opacity="0.34"`。
- `t0q1`（KV 缓存）：现在是 5 个 token 列 × 3 层 × K/V 两格（列 x=48..175，行 y=48/76/104）。「追加」要画成累积：保留层 1／层 2 两行，既有 5 列全部改 ghost，新增第 6 列实体放在 x=178/190 并标 `+1 token`；原 y=134 那条直箭头改成「整条重算」的长弧（绕上方，标 `×n`），与短弧「O(1) 追加」并置，弧长比就是成本比。
- 全局：对照图的 `accent` 只放在「之后」那一侧，不放「之前」。静态没有时序，强调必须落在结论所在的一侧，否则读者先读到的是被否定的旧态。
- 全局：凡是表达「同一对象换了表示」的箭头，一律改成弧 + 端点配对圆点（起点 r=3 `class="box"`、终点 r=3 `class="accent"`）；直箭头只留给因果与时序，这条把 R4 变成可执行的替换。
- 标题写「什么没变、什么变了」：`t0q13` 改为「Post-LN 只把归一化挪到加法之后：子层与残差直通不变」。对照图标题不写「A 与 B 对比」——对比不是结论，标题是静态图唯一的时间轴。

## 来源

- https://docs.manim.community/en/stable/reference/manim.animation.transform.Transform.html
- https://docs.manim.community/en/stable/reference/manim.animation.transform.ReplacementTransform.html
- https://docs.manim.community/en/stable/reference/manim.animation.transform_matching_parts.TransformMatchingShapes.html
- https://docs.manim.community/en/stable/reference/manim.animation.transform_matching_parts.TransformMatchingTex.html
- https://github.com/3b1b/manim/blob/master/manimlib/animation/transform.py
- https://www.3blue1brown.com/lessons/linear-transformations/
- https://www.3blue1brown.com/lessons/determinant/
- https://www.3blue1brown.com/lessons/vectors/
- https://www.3blue1brown.com/lessons/fourier-transforms/

PASS
