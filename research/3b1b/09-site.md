# 当前五图审计：3B1B 的坐标、幽灵与单点强调

审计对象：`knowledge/viz/` 的 t4q0、t9q1、t3q6、t6q6、t2q1（渲染于 400×260，class 调色板见 `assets/qfig.css`）。只读源码，不改仓库。

## 结论

五张图共用同一套"框 + 短语"语法：形状只声明"有这个东西"，不承载"差多少、从哪到哪"。3B1B 的三件主力工具在五图里全部缺席——共享坐标与单位（每集先给轴和"任选一段距离作为 1"的刻度）、把前一态留成幽灵（线性变换那集明确在背景保留一份静态网格）、用列对齐取代连线（TransformMatchingTex 只让不匹配的部分移动）。结果是五图"事实正确、机制读不出"。

逐图最硬的一条（都可从源码复算）：

- **t4q0**：全图唯一的量化主张（3–4× 显存）落在 y=246 的一行红字上。四根 70/70/52/52 的条没有基线、没有单位；颜色按 accent/brown/accent/brown 隔行交替，等于斑马纹，策略与奖励同色、参考与价值同色，语义恰好错位。三只 372×42 的全宽框把"三步流水线"画成三个等权容器，而 SFT 是一次监督、PPO 是四模型常驻的循环，两者不可能等权。
- **t9q1**：几何本身诚实——132 units = 3×34 + 30，正好压住上排 4 个 Q 头，`组 = 4` 不是谎话。但"合并"用两个大白框表达，8→2 的消失没有幽灵化；Q 与合并后的 K/V 都是白框，颜色只剩两条 4×24 的 accent 细条，身份无从追踪；底部 3 句 14px 占 y=196–236，15% 的画布用来复述图注。
- **t3q6**：标题"越往下越大，也越慢"与图形相反——底部是 200 宽、标"最快"的工作记忆，正确说法是"越往上越大、也越慢"。三个嵌套矩形（368/284/200）既暗示了不存在的集合包含（工作记忆不是向量库的子集），宽度比例 1.84 : 1.42 : 1 也与 128k / 10⁷ / 10⁹ 的真实量级无关。延迟箭头画在 x=386，而外框右缘是 384；"延迟 ↑"文本右端 398，距画布边 2 units。
- **t6q6**：三条 lane 的几何完全同构（3×24 入口框 + 3×44 处理框 + 3×14 迷你文档 + 6 个箭头 polygon），"各自脱敏"只写在文字里，画法没有任何差别。删除带是 368×34 的横条，向下四根 10-unit 刻线，四个副本写成一串 y=250 的 tspan 文本（索引·缓存·向量·备份）——副本没有实体，删除就没有"追到每个副本"的视觉含义。14px 基线 250、descender 约 254，距下缘只剩 6 units（0.83 倍渲染时约 5 CSS px），底边几乎贴死。
- **t2q1**：互补的两路画成同尺寸同色的两个框（120×36、class 相同），"各取前 k"被放进 RRF 框里，把召回器的参数写成融合器的属性。四条连线 polygon 头为 0，线端直接贴框。失败模式"两路都错时，融合救不了"只是 y=234 的红字，画布上不存在"漏召回"这个对象。

**不迁移清单**（3B1B 有、静态没有）：auto_zoom 的连续推拉位移；LaggedStart 的错峰时间；ShowPassingFlash 的"经过感"；16:9 / 1920×1080 的坐标密度与景深。静态只能保留三样东西：终态、前一态的幽灵、一个饱和的焦点。

方法说明：本轮视觉检查被图像守卫拦截，以下全部数字取自 SVG 源码的坐标与元素计数；字宽按等宽字体估算（CJK 1em、Latin 0.6em、空格 0.6em），任何一条都可以用同一公式复算。

## 规则

- **规则 R1 坐标先于容器。** 做法：凡"数量"主张（显存倍数、容量、名次、副本数），先画一条共享基线与单位刻度（≤5 刻度、只标端点），再把量画成从基线出发的长度或点；删除等高方框。理由：3B1B 讲向量时先给 x/y 轴，再"任选一段距离代表 1"，之后所有箭头都在同一坐标系里比较；Manim 的 `Axes` 把 `x_range/y_range` 映射到 `x_length=12 / y_length=6`，量由坐标承载而不是由框宽承载。来源：vectors 课程文字版；`Axes` 文档（`coords_to_point`）。
- **规则 R2 幽灵前一态。** 做法："改造后"实心，"改造前"与它同列、同尺寸，用 1 unit 虚线或 25–35% 不透明度；禁止另开 before/after 两个面板。理由：3B1B 在讲线性变换时明说要在背景保留一份静态网格副本，好追踪"东西最后跑到哪"；Manim 的 `FadeTransform` 就是让源淡入目标（`dim_to_match`）并最终把源置 0。来源：linear-transformations 课程；`FadeTransform` 文档。
- **规则 R3 对齐即连接。** 做法：上下两排对象共享列网格时，只靠列对齐 + ≤4 条 1.5px 引线表达"谁服务谁"；跨行从属才画线，从属数 >4 改用括号或分组条；连线数 >8 就重排。理由：`TransformMatchingTex` 以相同 `tex_string` 匹配子对象、只让不匹配的部分变形，说明"共享部分保持原位"本身可读；`Transform` 也只有真正移动的点才走 `path_arc`。来源：`TransformMatchingTex`、`Transform` 文档。
- **规则 R4 一张图只冻结一个状态变化。** 做法：复合标题拆成"一个结论 + 一句图注"；第二机制移到图注或第二张图；画布内不画多段运动虚线、进度箭头、闪烁点。理由：`LaggedStart` 用 `lag_ratio`（默认 0.05）把多个动画错开，观众才能把每次变化归给一个原因；静态没有时间轴，只能靠"只有一个东西在变"。来源：`LaggedStart`、`Indicate` 文档。
- **规则 R5 颜色=身份，饱和度=焦点。** 做法：同一对象跨行同色（K/V 始终 brown、Q 始终 accent）；只有当前对象满饱和，同族的其余对象降到 0.35；禁止隔行换色。理由：3B1B 用颜色追踪同一对象在变换前后的去向；`Indicate` 是"临时改色 + 放大 1.2 倍"的单次强调，静态等价物就是"一个持久饱和的对象 + 其余降饱和"；`set_opacity_by_tex` 也把透明度绑到命名的子串，而不是绑到整个容器。来源：`Indicate`、`MathTex` 文档。
- **规则 R6 标题写位移，图注写理由。** 做法：标题用"X 从 A 到 B"或"Y 因为 Z"；SVG 标题与 figcaption 首句不得互相复述；标题里的数字必须与图里的几何对得上。理由：3B1B 的小节标题本身就是主张或问题（"Transformations Are Functions" / "What makes a transformation 'linear'?"），紧接着正文第一句"Transformation suggests movement!"——标题指出该看的位移，正文给理由。来源：linear-transformations 课程。
- **规则 R7 静态取景靠尺寸层级。** 做法：主对象 ≥220 units 宽（画布 55%），附属 ≤0.6×；四边留 16 units，文字右缘 ≤384；标题基线 22、16/700，标签 14、注 14。理由：`MovingCamera.auto_zoom(mobjects, margin)` 的作用就是自动缩放到刚好容纳对象、并留出 margin；静态没有相机，只能把"缩放"换成尺寸层级与留白。来源：`MovingCamera` 文档。
- **规则 R8 不迁移动作，只迁一个"经过点"。** 做法：删掉所有动画面包屑；要表达"流到某处"时，在路径上留一段 20–40 units 的 accent 亮段，而不是整条箭头变色。理由：`ShowPassingFlash` 是把一条彩色副本沿路径扫过（`time_width` 控制亮段长度），静态能留下的只有"此刻亮段在哪"；3B1B 自己也说二维函数可视化"often difficult to communicate the idea on a static medium like a blackboard"。来源：`ShowPassingFlash` 文档；vectors 课程。

## 对静态 SVG 的动作

共用基线：viewBox 400×260；标题 16/700、基线 y=22、左缘 16；所有标签 14（手机 332 px 宽下约 11.6 CSS px，不得再引入 12 unit 文本）；文字右缘 ≤384；只用 class 色（`ink/mute/box/accent/brown/red/line/dash`），不写死色值；每图 ≤9 个 text 节点。

### A. t4q0 → 一张"显存账"（机制：四个模型常驻 ≈ 3–4 倍 SFT 显存）

| 元素 | 坐标/尺寸 | 规格 |
|---|---|---|
| 标题 | x=16 y=22 | 16/700：`四模型常驻：显存约 3–4× SFT`（宽 243，止于 259） |
| 流程眉 | x=16 y=50 | 14/mute：`SFT → RM → PPO`（只剩顺序，不再给三只框） |
| 幽灵条 | x=16 y=84 w=80 h=20 | `class="dash"`，代表 1× SFT |
| 幽灵标签 | x=104 y=99 | 14/mute：`SFT 1×` |
| 单位落线 | x=96, y=104→122 | `dash`，把 1× 的边界落到主条上 |
| 主条 | x=16→304, y=122 h=28 | 四段各 72：π / π_ref / r / V |
| 分隔 | x=88、160、232，y=122→150 | `dash` 竖线，1 unit，读作"同一账户的四段" |
| 条下标签 | y=170 | 14，居中于各段：`π 策略`(52) `参考`(124) `奖励 r`(196) `价值 V`(268) |
| 合计 | x=312 y=138 | 14/ink：`≈3.6×`（止于 365） |
| 单位尺 | y=190，x=16→344 | `line` + 5 根 4-unit 刻度（16/96/176/256/336），只标右端点 `4×`（x=336 y=208） |

颜色角色：π = accent 实心；π_ref = accent @0.35（同族、冻结）；r = brown（外部输入）；V = mute @0.45（支撑）。全图 1 个饱和对象，符合 R5。
**删除**：三只 372×42 全宽框（y=40/90/140）及其 6 条 14px 短语（`指令对 → 格式`、`偏好对 → 标量奖励`、`采样 → 策略（减 β·KL）`）；`常驻模型` 行标签（y=202）；x=386 的虚线（与框右边框 14+372=386 共线，实际不可见）；四根 70/70/52/52 的散条与 `策略 π/参考 π_ref/奖励 r/价值 V` 旧标签；y=246 的红色结论句；figcaption 首句 `RLHF 的三段流水线。`（复述 SVG 标题）。
**验收**：text 节点 13→9（标签组 4：标题 / 流程眉 / 四模型 / 单位）；3.6 与 4× 之间的差额由 figcaption 用一句"参考可低精度或放 CPU，所以是 3–4× 而非 4×"承担，画布内不再写脚注；主条右端落在刻度尺 3.6 处（256 与 336 之间，距 4× 32 units）；画布内 red 计数 0；四段标签的右缘均不越段界。

### B. t9q1 → "8 收 2"的一次折叠（机制：Q 头不动，1 个 KV 头服务 4 个 Q 头）

| 元素 | 坐标/尺寸 | 规格 |
|---|---|---|
| 标题 | x=16 y=22 | 16/700：`GQA：Q 头不动，1 个 KV 头服务 4 个 Q 头`（宽 339，止于 355） |
| 列网格 | x=88 + 34k，w=25 | 8 列，末列止于 351 |
| Q 行 | y=56 h=26 | 8 个 `accent` @0.18（同族、未改动） |
| 行标签 | x=16 y=73 | 14/ink：`Q 8 头`（止于 64） |
| K/V 行 | y=104 h=26，x=88 w=127 / x=224 w=127 | 2 个 `brown` 填充带（无描边，读作"合并后的头"，不是两只容器） |
| 行标签 | x=16 y=121 | 14/ink：`K/V 2` |
| 梳齿 | x=100.5/134.5/168.5/202.5，y=82→104 | 4 条 `line`，只画左组：4 个 Q 头挂在 1 个 KV 带上 |
| 幽灵行 | y=164 h=26 | 8 个 `dash` @0.4，不写任何文字 |
| 行标签 | x=16 y=181 | 14/mute：`改前 8 个`（止于 83） |
| 注 | x=16 y=222 | 14/ink：`K/V 投影与读取各少 4×`（止于 178） |

**删除**：39 处硬编码 `fill/stroke`（`#111111/#6b6b6b/#3553ff`，暗色主题下约 1.1:1，REVIEW-VIZ 已测）；两条 4×24 accent 细条（读作刻度、不读作语义）；`kv 0–3` / `kv 4–7` 两个框内标签（组的名由梳齿 + 标题承担）；重复两次的 `组 = 4`；y=142–148 的 6 条短虚线括号（悬在组框下 10 units，什么也没连）；y=196/216/236 的三句 14px 说明；两个组框的描边（保留矩形，改填充）。
**验收**：8 + 2 + 8 = 18 个 rect，但只有 3 个颜色角色（accent/brown/mute）；text 节点 11→5；127 = 3×34 + 25，与上排 4 列严格对齐；右缘 355 < 384；梳齿只出现一次（解释一次、第二次靠模式复现）。

### C. t3q6 → 一张 log-log 权衡图（机制：容量越大，延迟越高；查询先近后远）

| 元素 | 坐标/尺寸 | 规格 |
|---|---|---|
| 标题 | x=16 y=22 | 16/700：`三层记忆：容量越大，延迟越高`（止于 240） |
| y 轴 | x=56, y=56→196 + 三角头 | `line`，头在 (56,56) |
| x 轴 | y=196, x=56→368 + 三角头 | 头在 (368,196) |
| 轴名 | `延迟（log）` x=68 y=50；`容量（log）` x=368 y=214（anchor=end） | 14/mute，止于 149 / 287…368 |
| 刻度 | x 轴 88/200/320；y 轴 160/116/68 | 4-unit 短刻度，不写数字（量级放进点标签，避免伪造精度） |
| 三点 | (88,160) accent r=5；(200,116) ink r=5；(320,68) ink r=5 | accent 只给"查询起点" |
| 折线 | 88,160 → 200,116 → 320,68 | `dash` 1px，趋势线不是数据线 |
| 点标签 | `① 上下文 128k` x=100 y=176；`② 向量库 10⁷` x=212 y=132；`③ 图谱 10⁹` x=308 y=64（anchor=end） | 14/ink；①② 贴折线下方空侧（净空 ≥6 units），③ 在右上角只能贴点的左上方 |
| 注 | x=56 y=236 | 14/mute：`先近后远，命中即停`（止于 182） |

**删除**：三个嵌套矩形（368/284/200，兼有"集合包含"的误导与 1.84:1.42:1 的伪比例）；`容量最大` / `按相似度取` / `最快` 三条右侧注记（复述宽度与位置已表达的内容）；x=386 的延迟箭头与其 `延迟 ↑`（右端 398，距边 2 units）；标题`越往下越大，也越慢`（与图形相反，改为结论句）；原来那条 y=232 的整句（压成折线上的 8 字注记）。
**验收**：3 个点、2 条轴、每轴 3 刻度、text 节点 9→7；无文本越过 384；"容量"不再由矩形宽度编码，而由点的 x 位置与标签量级共同承担；工作记忆不再被画成向量库的子集。

### D. t6q6 → 一张副本清单（机制：删除要追到 6 个副本，漏一个＝没删）

| 元素 | 坐标/尺寸 | 规格 |
|---|---|---|
| 标题 | x=16 y=22 | 16/700：`删除要追到 6 个副本；漏一个＝没删`（止于 285） |
| 源记录 | x=16 y=52 w=72 h=56 | `box` + 3 条 `mute` 横线（24→80，y=66/86/96）+ 1 条 accent 填充条（x=24 y=74 w=56 h=3）= 那条 PII |
| 母线 | x=120 y=70→166 | `line`；源→母线 (88,80)→(120,80)；三行分支 (120→140) y=70/118/166；行内跨隙 (236→260) |
| 副本 | 96×28，两列 x=140/260，三行 y=56/104/152 | 5 个 `dash`（已删）+ 1 个 `box`（备份，仍在） |
| 名 | 居中 x=188 / x=308，基线 75/123/171 | 14：索引/缓存/向量库/日志/训练集/备份 |
| 红叉 | (266,158)-(350,174) 与 (350,158)-(266,174) | `red` 1.5px，压在那只仍实心的备份上（Cross 的静态等价物） |
| 注 | x=260 y=196 | 14/red：`备份最常被漏`（止于 344） |
| 回执 | x=16 y=236 + 红叉 (78,230)-(88,240) | 14/ink：`回执 5/6`（止于 76），叉用 `red` |

**删除**：三条竖 lane 的全部 9 只框、6 个 polygon 箭头、9 条连线（三套同构=零信息）；3 只 44×14 迷你文档矩形；368×34 的全宽删除带（y=192）；四根 10-unit 刻线（y=226→236）；y=250 那串 7 个 tspan 的 `索引·缓存·向量·备份`（副本从"文字列表"变成 6 个可数对象）；复合标题。
**验收**：6 只副本都是实体（可点、可数、可压叉）；只有 1 只实心 + 1 个红叉；text 节点 9 + 7 tspan → 9；最下文字基线 236（descender 240，留 20）；accent 只有源记录上那 3 units 的 PII 条。

### E. t2q1 → 三条名次轴（机制：两路互补，RRF 只重排名、不补召回）

| 元素 | 坐标/尺寸 | 规格 |
|---|---|---|
| 标题 | x=16 y=22 | 16/700：`两路互补；RRF 只重排名，不补召回`（止于 278） |
| 名次轴 | 1–6 在 x=112+50k，y=50；`line` y=56 x=100→376 | 一根轴供三行共用（不是三根） |
| 行 | y=76 / 124 / 180，点 r=9 | 三行、每行 6 格 |
| BM25 | brown@112、accent@162、`box`@212/262/312/362 | 只中一路的词面命中排第 1 |
| 向量 | accent@112、`box`@162/212/262/362、brown@312 | 同一个词面项在语义路掉到第 5 |
| RRF | accent@112、`box`@162、brown@212、`box`@262/312、`dash`圈@362 + `?` | 融合把"两路都中"顶到 1 |
| 连线 | accent (162,85)→(112,171)；(112,133)→(112,171)；brown (312,133)→(212,171) | 3 条细线，靠颜色续接，不画满 4 条以避开穿过灰点 |
| 行标签 | x=16，基线 81/129/185 | 14：`BM25` / `向量` / `RRF` |
| 点注 | x=124 y=185 `两路都中`；x=224 y=185 `只中一路` | 14/ink，紧贴各自 RRF 点（点右缘 121/221） |
| 注 | x=112 y=224 | 14/red：`两路都没召回 → 融合救不了`（止于 297） |

**删除**：4 只框（query 76×28、BM25 120×36、向量 120×36、RRF 94×46）；RRF 框内的 `各取前 k`（参数属于两个召回器，不属于融合器）；4 条无 polygon 头的 line（端点直接贴框边）；y=210 与 y=234 两句页脚（`词面命中补语义漂移…`、`两路都错时，融合救不了`）；小写 `query`（与全图中文标签不一致）。
**验收**：三行共用一根名次轴；两个身份色（accent/brown）各出现在三行；连线 3 条 < 8；text 节点 8→8 但去掉两句页脚、增加 1 个 `?`，画布内无"框"；第 6 格是"真答案不在两路"的空洞，不是第 6 名。

## 来源

- https://www.3blue1brown.com/lessons/vectors — 轴与"任选一段距离作为 1"的刻度；"difficult to communicate … on a static medium like a blackboard"（R1/R8）
- https://www.3blue1brown.com/lessons/linear-transformations — "keep a static copy of the grid in the background"；"Transformation suggests movement!"（R2/R6）
- https://docs.manim.community/en/stable/reference/manim.mobject.graphing.coordinate_systems.Axes.html — `x_length/y_length`、`coords_to_point`（R1）
- https://docs.manim.community/en/stable/reference/manim.animation.transform.FadeTransform.html — "Fades one mobject into another"，`dim_to_match`，源最终置 0（R2）
- https://docs.manim.community/en/stable/reference/manim.animation.transform_matching_parts.TransformMatchingTex.html — "Two submobjects match if their `tex_string` matches"（R3）
- https://docs.manim.community/en/stable/reference/manim.animation.transform.Transform.html — `path_arc` / `replace_mobject_with_target_in_scene`（R3）
- https://docs.manim.community/en/stable/reference/manim.animation.composition.LaggedStart.html — `lag_ratio` 默认 0.05、总时长不变（R4）
- https://docs.manim.community/en/stable/reference/manim.animation.indication.Indicate.html — "temporarily resizing and recoloring"，scale 1.2，#FFFF00（R4/R5）
- https://docs.manim.community/en/stable/reference/manim.animation.indication.Circumscribe.html — "Draw a temporary line surrounding the mobject"，buff 0.1（R4）
- https://docs.manim.community/en/stable/reference/manim.mobject.text.tex_mobject.MathTex.html — `set_opacity_by_tex` 把透明度绑到命名子串（R5）
- https://docs.manim.community/en/stable/reference/manim.camera.moving_camera.MovingCamera.html — `auto_zoom(mobjects, margin)` 自动取景并留 margin（R7）
- https://docs.manim.community/en/stable/reference/manim.animation.indication.ShowPassingFlash.html — 彩色副本 + `time_width` 沿路径扫过（R8）
- https://docs.manim.community/en/stable/reference_index/mobjects.html — `Cross` / `SurroundingRectangle` 等形状原语索引（D 的红叉）
- https://raw.githubusercontent.com/3b1b/videos/master/README.md — "code used to generate the explanatory math videos"（确认 3B1B 场景即 Manim 代码）

## 判定

`ISSUES`

证据（均可复算）：t3q6 标题与图形方向相反，且 `延迟 ↑` 右端 398 越出 384 安全线；t4q0 的 3–4× 主张没有任何坐标承载，四根条无基线、无单位、颜色隔行交替；t6q6 的删除目标是一串 y=250 的 tspan 文本而非 6 个可数副本，14px 基线距下缘 10 units、descender 只剩 6；t9q1 用 39 处硬编码色值（暗色主题 ≈1.1:1），底部 3 句占 15% 画布；t2q1 四条连线无箭头、`各取前 k` 归错容器、失败模式只在页脚红字里。五图中只有 t9q1 用了一次"幽灵"（8 个 KV 虚框），但它没有"改前"标记、也没有用列对齐把合并后的 4 列挂到 1 个头上；其余四图没有前一态。真正缺席的是共享坐标：没有一张图用同一根带单位的轴把三个量摆在一起比较——这正是 3B1B 与本站当前语法的全部差距。
