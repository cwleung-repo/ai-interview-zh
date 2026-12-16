# 从 3Blue1Brown 学到的可视语法

来源是 9 份针对 3B1B 视频源码、Manim 文档/源码和课程文字版的证据报告（`/tmp/3b1b-swarm/`），不是“看起来很像”的模仿。所有引用的 82 个 URL 在汇总时重新请求，均返回 200。

## 可迁移的 10 条规则

1. **先坐标，后对象。** 有数量关系就先给共享轴、单位、刻度，再画对象；不能把“容量/延迟/差值”塞进等高盒子。连续量用位置或长度，只有不可交换的先后才用箭头。（3B1B vectors / determinant；Manim `Axes`、`LinearTransformationScene`）
2. **一图只冻结一个状态变化。** 动画的中间帧不搬进静图；只留终态 + 一层虚线幽灵前态，其余删除。幽灵与实体同坐标、同尺寸，只降透明度/线型。（`Transform`、`leave_ghost_vectors`、3B1B 线性变换课）
3. **时间轴换成空间轴。** 最多三步、同屏可见；每步只引入一个新对象，步间留白/分隔线，当前步用 700 字重，已读步降为 mute。不要用“正在生长”的曲线假装动画。（`Succession`、`LaggedStart`、`wait()`）
4. **颜色是身份，不是装饰。** 同一对象跨行/跨面板固定同色；一个焦点用饱和 accent，其余同族降到 0.35 不透明度而不是换色相；禁止隔行交替色（斑马纹）。颜色必须和形状/字重冗余编码。（3B1B `_2016/eola` 列染色；Manim `Indicate`、`fade`）
5. **标签贴对象，不建图例。** 数值标签放在对象端点外 6–8 units；单位必须写在画布上，不能留给图注；同一事实只写一次；组用括号/对齐表达，不逐元素套框。（`next_to`/`buff` 系统；`SurroundingRectangle` 305 次 vs `Legend` 0 次）
6. **相机换成插图，且声明倍率。** 需要放大时保留全景轴，在角落放同比例的 inset，标注 `×N`；inset 只读一个量，不重复主图标签；比例问题（5.6× 差距）不能用 3× inset 解决，要用共享基线。（`ZoomedScene`、`MovingCamera`）
7. **按阅读画幅排版，不搬 16:9。** 400×260 是 1.54，不是 1.78；内容收进 x∈[16,384]、y∈[16,244]，标题 16/700、正文 14、最小 12；332 px 手机渲染下仍要可读。（Manim `frame_width = frame_height × aspect_ratio`）
8. **图型由关系决定。** 函数关系→轴+曲线；跨数量级→log 轴；方向+大小→向量；面积缩放→单位方格；不可交换顺序→状态机/门；名词列表不是流程。矩形只在“容器/对象”本身就是答案时使用。（`Axes`、`LogBase`、`Vector`、`Angle`、`add_unit_square`）
9. **标题写位移/结论，图注写理由。** 画布标题 ≤1 行、≤18 个 CJK 字；标题里的数字必须与几何对得上；图注只写因果/取舍，不复述图形；删掉“如图”“可以看到”。（3B1B lesson 标题 + 课程正文；`BraceLabel` 的量纲做法）
10. **不伪造运动。** 静态图没有 `path_arc`、缓动、镜头、音轨；不要用假 3D、多轴透视、闪烁 class 或 CSS keyframes 冒充。表达不了就直接写进图注或另起一张图。（`Transform.replace_mobject_with_target_in_scene`、`Indicate` 的 `there_and_back`）

## 对本站五张图的重画处方

- **t4q0**：删三条全宽等权框；改成“四模型常驻”的共享基线账本：SFT 1×、策略/参考/奖励/价值四条从 0 基线出发的条，右端标 `≈3–4×`；红字移进条内，不再做页脚。
- **t9q1**：把 8 个 Q 头与 2 个 KV 头画成同一列网格的两层；8→2 用虚线幽灵保留消失的 6 列，只给被合并的 1 个 KV 头 accent；删 `q0…q7`/`kv0…kv7` 名字。
- **t3q6**：删嵌套矩形；改定性权衡图：x=覆盖范围、y=检索成本，三点为工作/情节/语义记忆；不写 128k/10⁷/10⁹ 这类题目没有给出的容量数字，不伪造 log 刻度；accent 只给查询起点。
- **t6q6**：删三条同构 lane；改成“一份 PII 记录 → 6 个副本实体”的清单，5 个已删（虚线）＋1 个备份仍实心并压红叉；删除带变成可数对象，不是一行 tspan。
- **t2q1**：删两个同尺寸框；两路召回画成三条共享名次轴，RRF 只重排、不补召回；把“两路都错”画成一个漏召回的空槽，而不是底部红字。

## 不迁移清单

- 连续推拉/auto_zoom、`LaggedStart` 错峰、`ShowPassingFlash` 经过感：静态没有时间参数，只能留“终态 + 幽灵 + 一个亮点”。
- 16:9 影院构图与 1920×1080 细节密度：332 px 手机渲染会把 2 px 细节压到 0.35 px。
- 音轨承担的论证：静图必须把旁白说出的关系画出来或写进图注。
- 长铺垫与 `wait(10)`：静图只有约 3 秒扫视，最多三步同屏。

## 已落地

`t3q6` 已按上述第 1/7/8 条重画为定性范围—检索成本图：3 个点、2 条轴、7 个标签，0 裁剪/0 重叠，accent 只给查询起点；原图错配的“图谱/向量库”层级与伪造容量数字一并修正，改为题目答案中的工作/情节/语义三层。

## 来源（抽样）

- https://www.3blue1brown.com/lessons/vectors
- https://www.3blue1brown.com/lessons/linear-transformations
- https://www.3blue1brown.com/lessons/determinant
- https://www.3blue1brown.com/lessons/gradient-descent
- https://www.3blue1brown.com/lessons/attention
- https://docs.manim.community/en/stable/reference/manim.scene.moving_camera_scene.MovingCameraScene.html
- https://docs.manim.community/en/stable/reference/manim.mobject.graphing.coordinate_systems.Axes.html
- https://docs.manim.community/en/stable/reference/manim.animation.transform.Transform.html
- https://docs.manim.community/en/stable/reference/manim.animation.indication.Indicate.html
- https://github.com/3b1b/videos
