# 3B1B 标注与排版：MathTex / 标签定位 / 单位 / 直接标注 / 最小装饰 / 阅读顺序

## 结论

3B1B 的标注不是"给对象贴个名字"，是"把标签拴在被标物的量纲上"。可直接数出来的证据：6 个 transformer 场景文件（14,277 行，`_2024/transformers/`）里 `next_to` 出现 425 次、`buff=` 426 次，而 `Legend(` 出现 **0** 次、`SurroundingRectangle(` 89 次 —— 他从不建图例，靠几何指认（描一个矩形、打一个括号）说明"我说的是这一块"。42 个随机抽取的 `_2021–_2024` 场景文件里 `Legend(` 同样是 0 次，`SurroundingRectangle(` 305 次，`to_edge(` 547 次。

反过来看本站 129 张图：`font-style` 出现 **0** 次、`baseline-shift` **0** 次、`dominant-baseline` **0** 次、`<tspan>` 只有 21 个 —— 全站没有一个斜体符号、没有一个真上标，所以"符号层"根本还不存在，`S = QKᵀ / √d_k` 只能用 unicode `ᵀ` 硬凑（`t0q0`）。

排版是**两套字族**，不是一套字号：同一批 42 个文件里 `Text(` 829 次（Pango 渲染的散文 sans）、`Tex(` 714 次（LaTeX 数学模式，Computer Modern 衬线斜体）、`TexText(` 110 次。`TexText` 这个类存在的唯一理由就是让 `TexText("Distribution of $x$")` 这样的句子"散文留在 sans、符号走数学斜体"——散文和符号永不同族。

字号级差是 1.5–3 倍：831 个 `font_size=` 的中位数 36，p10–p90 是 24–72，峰值 36/24/60/30/72；`brace.get_text("96", font_size=96, buff=MED_SMALL_BUFF)` 里的 96 与 36 之比是 2.67，72 与 24 之比是 3.0。**这个级差不能照搬到 400×260**：本站 332 px 渲染下 12 CSS px 下限要求最小字号 ≥14.5 单位（12/(332/400)=14.46），而三级 1.5 倍阶梯会是 14.5/21.8/32.6，260 单位的高度里放不下。所以静态图只能支付两级字号，层级必须改由字重、颜色、位置承担。

最重要的一条不对称：**视频里的单位是旁白说的，不是画上去的**。`brace.get_tex(R"\text{All words, } \sim 50\text{k}")` 画面上只有 `~50k`，"五万个什么"在语音里；`brace.get_text("96", font_size=96)` 只印 "96"，"96 个头"也只在语音里。静态图没有音轨，单位必须落进字形——这是"不能迁移"的核心一条，也是静态图必须多付的那几个字。

## 规则

- 规则 R1 **标签贴着被标物，间隙走固定阶梯，不手调坐标。** 做法：所有文字的位置由"被标物的边 + 一个来自 0.1/0.25/0.5/1.0 四级阶梯的间隙"决定，禁止写绝对坐标。理由：`manimlib/default_config.yml` 把 `small_buff 0.1 / med_small_buff 0.25 / med_large_buff 0.5 / large_buff 1.0`、`default_mobject_to_mobject_buff 0.25` 定成常数，场景源码里 426 次 `buff=` 全部落在这几个值上——间隙是**系统**，不是审美。来源 https://raw.githubusercontent.com/3b1b/manim/master/manimlib/default_config.yml
- 规则 R2 **不建图例，用几何指认。** 做法：需要说明"注意这里"时，在被指物上描一圈 2 单位描边（`rhs_rect = SurroundingRectangle(rhs2); rhs_rect.set_stroke(RED, 2)`），而不是在角落放色块钥匙。理由：42 个场景文件 `Legend(` 0 次、`SurroundingRectangle(` 305 次，图例是二维查表、描边是零次眼跳。来源 https://github.com/3b1b/videos/blob/master/_2024/transformers/attention.py
- 规则 R3 **字族分工：散文一套、符号一套、标识符一套。** 做法：中文散文用正文衬线正体；变量/矩阵符号用**同一衬线的斜体**（数学斜体的本体就是衬线斜体）；`d_model`、`W_Q`、`RTX 4090` 这类标识符给等宽。理由：`Text` 829 / `Tex` 714 / `TexText` 110 的用法分布说明混排是常态，而混排必须靠 `<tspan>` 切族，不能整句换字体。来源 https://docs.manim.community/en/stable/reference/manim.mobject.text.tex_mobject.MathTex.html
- 规则 R4 **字号级差 ≥1.5×，但 400×260 只买得起两级；层级改用字重。** 做法：标题 17 单位/700，标签 14 单位/600，注 14 单位/400；不再设 12 单位第三档。理由：3B1B 级差 1.5–3× 是在 8 单位高的画框里（可放 96 旁边 36），400×260 加 12 CSS px 地板后放不下三级；把 12→14 后 17:14=1.21×，靠 700/600/400 与 ink/mute 拉开。来源 https://github.com/3b1b/videos （831 个 `font_size=` 实测：中位数 36、p10–p90 24–72）+ https://docs.manim.community/en/stable/reference/manim.mobject.graphing.number_line.NumberLine.html （标注字号是独立参数 `font_size`，可逐层设定）
- 规则 R5 **一个数只配一个单位，近似用 ≈；一图只用一种单位。** 做法：数字后 1 个单位（`96 头`、`1.5 GB`、`32 ms`，中间用窄空格）；近似值写 `≈` 而非 `=`。理由：源码里 `\text{All words, } \sim 50\text{k}` 用 `\sim` 明示"这是个量级"，量纲标签挂在 Brace 上，字和括住的范围是同一件事。来源 https://docs.manim.community/en/stable/reference/manim.mobject.svg.brace.BraceLabel.html
- 规则 R6 **量纲标签要比正文大一号，并括住所量的全部范围。** 做法：讲"这一段有多长/多少"时，给这一整段一个括号或引线，标签放在外缘正中，字号比正文高一级。理由：`BraceLabel` 的默认 `font_size=48`（正文 36）、`buff=0.2`，即"量纲标注是提升，不是注脚"；该类默认 `label_constructor=MathTex`，说明量是数学对象。来源 https://docs.manim.community/en/stable/reference/manim.mobject.svg.brace.BraceLabel.html
- 规则 R7 **符号在首次出现的句子里定义，不进术语表。** 做法：第一次用 `E`、`W_Q`、`S` 时，在句内就地给定义，图的第一次使用处也重复一次；不做右上角符号表。理由：课程页写法是 "Let's go ahead and denote these embeddings with the letter `\vec{E}`"，符号是句子的宾语而非词汇表条目；3B1B 画面里也没有 glossary。来源 https://www.3blue1brown.com/lessons/attention
- 规则 R8 **标签是临时的；静态图的预算按"最终帧"算。** 做法：9 个标签的上限指的是"同屏可见"，不是"全文出现过"；同一含义重复出现时只留一处。理由：6 个 transformer 文件里 128 个场景共创建 365 个文字对象、`FadeOut(` 225 次（0.62/对象）——视频靠退场维持稀疏；静态图没有退场机制，只能靠删。来源 https://github.com/3b1b/videos
- 规则 R9 **标题是短语，不是句子；句子留给旁白/图注。** 做法：画布内标题 ≤1 行、≤18 个 CJK 字，写成"X 因为 Y"的短语；"可审计 vs 低延迟"这类取舍句放图注或画面内底部一行 14 单位。理由：他的画布标题是 `Text("Spoiler")`、`Text("Why?")`、`Text("Generating functions!")` 这种 1–3 词；本站的"结论句标题"是为补偿无音轨而加的补丁，不能同时又要句子又要两行。来源 https://github.com/3b1b/videos/blob/master/_2024/transformers/attention.py
- 规则 R10 **同组元素用空间分组，不重复写字；分组靠组合与括号，不靠框。** 做法：两个组都是"4 个一项"时，画一条贯穿的分组线或一块浅底，只标一次"组 = 4"；不给每个元素套框。理由：6 个 transformer 文件里 `VGroup(` 600 次、`Brace(` 45 次、`Rectangle(` 仅 12 次、`RoundedRectangle(` **0** 次，连"文字+框"的 `Label` 类都一次没用 —— 分组是布局事实，不是绘图动作；3B1B 用 `VGroup` + 括号表示"这 4 个是一组"，从不逐元素打印组名，而 `t9q1` 在 x=170 与 x=306 各写一次"组 = 4"，是同一事实写两遍。来源 https://github.com/3b1b/videos/blob/master/_2024/transformers/attention.py + https://docs.manim.community/en/stable/reference/manim.mobject.geometry.labeled.Label.html

## 对静态 SVG 的动作

- **页边距改成 14 单位。** 3B1B `default_mobject_to_edge_buff: 0.5` 单位 = 画框宽的 3.52%，在 400 宽上就是 14.1 px。把所有文字外框收进 x∈[14,386]、y∈[14,246]；`t9q1` 现在的 x=8 要被推到 14，`t7q4` 的 x=16 已合规，统一到 14。
- **最小字号提到 14.5 单位（或把 viewBox 改 360×234 后 13）。** 332 px 渲染 = 0.83 缩放，14 单位只有 11.6 CSS px；12 单位只有 10.0 px。要么全局 12→14.5、14→17（并 `getBBox()` 复检溢出），要么 viewBox 收窄到 360×234 让 13 单位 = 12.0 px。这两条只能选一条，不能既保 400×260 又保三级 12 单位。
- **删掉 y≥190 的句子堆。** `t9q1` 在 y=196/216/236 堆了三行整句（"一个 KV 头服务 4 个 Q 头"等），这是底注带，违反 DESIGN 规则 4；改成 190 以下只留 ≤1 行 14 单位，其余进图注。同图 x=170 与 x=306 的两处"组 = 4"删掉一处，改由一条贯穿 x=138–338 的分组线承担（规则 R10）。
- **标签偏移改用 3 / 7 / 14 单位阶梯**（0.1 / 0.25 / 0.5 单位换算），不再手写 `x=170.0 y=129.0` 这类绝对坐标：文字用 `text-anchor="start|middle|end"` 贴被标物的左/中/右缘，再退一个阶梯值。对照：`t0q0` 的 K1–K4 在 y=48 与格子顶只差 6 单位，合规；但它没有任何一处用 `dominant-baseline`，垂直居中靠手算 y，换字号就崩。
- **把 `t0q0` 的公式拆成 tspan。** 现在 `S = QKᵀ / √d_k` 是 14 单位、`class="mute"`、与标签同族的纯文本（unicode 上标 ᵀ、`√`、`_k` 硬凑）；全站 129 张图 `font-style`/`baseline-shift` 都是 0 次。改成：`S`/`Q`/`K`/`d` 用 serif `font-style="italic"`，运算符 `=` `/` 用正体，上标 `T` 用 `<tspan baseline-shift="super">`，颜色升到 `ink`（公式是内容不是注脚），字号 13–14 不自造第三档。
- **给 `.qfig svg text` 补显式字族。** `assets/site.css` 里现在没有任何 `.qfig svg` 规则（只有 `.lab-svg` 一套），SVG 文字继承容器，因此无法把"散文/符号/标识符"三层分开。加三条：默认 `--font-body`（衬线正体）、`.sym` 用同族 `italic`、`.ident` 用 `--font-mono`。
- **每图只留一个带单位的数。** 选一个真数字（`96 头`、`1.5 GB`、`32 ms`），单位跟在数字后 1 个窄空格，近似写 `≈`；同图再出现数字时改成序数（`2×`、`4×`）而不带单位。理由：3B1B 只给一个 `96` 加括号，其余量交给旁白；静态图只能给一个。
- **删掉所有图例与色块钥匙，改用 2 单位描边。** 现存 `fill="#111111"`／`#6b6b6b` 硬编码的 16 张图（`t9q1` 39 处、`t9q0` 59 处）在暗色主题下对比度约 1.1:1，既不是图例也不是标注，是隐形文字；改 class 后只保留"一个 accent、一个 red 描边"作为指认装置（对应 `rhs_rect.set_stroke(RED, 2)`）。
- **把 741 个 `class="box"` 压到每图 ≤1 个容器。** 全站 129 图里 `box` 出现 741 次、`line` 493 次，而 3B1B 在 14,277 行场景代码里只画过 12 个 `Rectangle(`、0 个 `RoundedRectangle(`，分组全靠 600 个 `VGroup`。做法：能用一条 1 单位分组线或一块 8% 浅底表达的组，删掉它的圆角框；图中只留最外一层容器，其余用接近度分组（DESIGN 规则 10 的"容器最多一层"）。
- **超 9 个标签时先删逐元素名。** `t9q1` 的 27 个标签里 `q0…q7 / kv0…kv7` 占 16 个，删掉后剩 11 个，再并"组 = 4"到一处即 9 个；几何不动，只删字。这与规则 R8 的"365 个对象 / 225 次退场"同源：稀疏是被删出来的。

## 来源

- https://docs.manim.community/en/stable/reference/manim.mobject.text.tex_mobject.MathTex.html
- https://docs.manim.community/en/stable/reference/manim.mobject.text.text_mobject.Text.html
- https://docs.manim.community/en/stable/reference/manim.mobject.graphing.number_line.NumberLine.html
- https://docs.manim.community/en/stable/reference/manim.mobject.svg.brace.BraceLabel.html
- https://docs.manim.community/en/stable/reference/manim.mobject.geometry.labeled.Label.html
- https://raw.githubusercontent.com/3b1b/manim/master/manimlib/default_config.yml
- https://github.com/3b1b/videos
- https://github.com/3b1b/videos/blob/master/_2024/transformers/attention.py
- https://www.3blue1brown.com/lessons/attention

PASS
