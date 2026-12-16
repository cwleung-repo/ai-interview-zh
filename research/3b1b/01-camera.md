# 相机、缩放、坐标系与对象连续性（3B1B / Manim）

## 结论

在 Manim 里"相机"不是一个视点，而是画幅内一只可平移、可缩放的矩形：缩放写作 `self.camera.frame.animate.set(width=...)`，平移是 `move_to()`，恢复是 `Restore(self.camera.frame)`；`Camera.resize_frame_shape()` 每次改尺寸都按画幅宽高比重算另一条边。也就是说，3B1B 的每一次"推近"都没有改变画幅比例，只改变了这只矩形覆盖的世界范围。

第二件事同样关键：放大不是为了让画面"更清楚"，而是把某个量送进可读尺度。"The paradox of the derivative" 的放大发生在 t=3 的 ds/dt 上，官方课程页的配图说明直接写 `Zoomed in image of rise over run at t=3`，被读出的是 rise/run，不是"更细的曲线"。第三件是地址系统：`coords_to_point` / `c2p` 让每个对象都有一个数据坐标，位置由坐标系算出；连刻度文字也是 `NumberPlane().get_coordinate_labels()` 生成的，不是手摆的像素。

静态 SVG 没有时间轴，只能用三样东西替代时间：同一帧内同时出现全局与局部（focal rect + inset）、把旧状态留在原地（ghost）、用同一套坐标地址保证"跨面板还是同一个对象"。400×260 的硬约束先算清楚：画幅比 1.5385（不是 16:9 的 1.7778），标题 16px/基线 y=22 占掉约 30px，正文 14px、行高约 20px，真正可画的正文高度只有约 200px，即 10 行。不可迁移清单：连续插值、rate_func 缓动、`self.wait()` 的停顿节奏、`begin_ambient_camera_rotation` 的环境旋转、旁白与音效；任何"用 CSS 动画补回来"的方案都应否决。

证据说明：本切片没有拿到视频字幕，引用的是 3b1b 官网课程页的正文/配图说明、`3b1b/videos` 仓库的真实场景源码，以及 Manim Community 的 API 文档；不编造时间戳。

## 规则

- 规则 R1 相机=矩形，缩放必须等比：`camera.frame` 的宽高由 `set(width=…)` 与 `resize_frame_shape()` 联动，改一边就按画幅比例改另一边（源码注释 "Changes frame_shape to match the aspect ratio"）/ 做法：任何局部视图都写成一个比例数，400×260 下取 96×62.4 或 136×88.4，误差 <1% / 理由：非等比拉伸会让"斜率、角度、平行"这类论证直接失真 / 来源 S1 S2 S9
- 规则 R2 焦距三件套：焦点框 + 插图 + 显式倍率：ZoomedScene 默认把插图做成右上角 3×3 面板（`zoomed_display_corner=UR`、`corner_buff=0.5`、`image_frame_stroke_width=3`）并 `add_display_frame()` 描边；倍率是一个标量 `get_zoom_factor() = frame.height / display.height` / 做法：母图画 focus rect，右侧画 inset，两者中线对齐，中间一条 10px 连接线，插图角上写 "×3" / 理由：默认面板用 `stretch_to_fit_width/height` 把任意裁剪区压成正方形，且倍率只有一个数，读者无法反推裁剪范围，必须自己声明 / 来源 S1
- 规则 R3 被放大的东西必须是一个可命名的量：`DsOverDtGraphically` 继承 `ZoomedScene`，`zoom_factor=4`（注释 "#Before being shrunk by dt"），放大后先把 `little_rectangle` 对齐到 ds/dt 三角形，再 `scale(zoom_factor*self.dt)`——裁剪框边长就等于被讨论的 dt，之后才画 `dt`/`ds` 括号与 `ds/dt` 公式 / 做法：每个 inset 只读一个量（斜率、差值、比值、利用率），并把该量的式子写进 inset / 理由：裁剪框由参数决定时，图与公式是同一条论证；否则放大只是装饰 / 来源 S4 S6
- 规则 R4 字号与几何尺度解耦：源码先把线放大到 `1./self.dt` 再写 `$dt$`、`$ds$` 与括号，最后整组 `scale(self.dt)` 缩回，文字始终按可读尺寸渲染而几何缩到 0.1 / 做法：inset 内正文保持 12–14px，不随放大倍数缩小；几何可放大 3 倍，字不能 / 理由：400×260 里 14px 已是下限，按比例缩字会把 inset 变成噪点 / 来源 S4
- 规则 R5 位置由坐标系算，不由像素摆：`Axes.coords_to_point()` / `c2p` 把数据坐标映射到场景点，`point_to_coords()` 反向读取；`ShowGridCreation` 里连刻度都用 `plane.get_coordinate_labels()` 生成 / 做法：先定一套比例尺（如 1.5179 px/GB，或 x 轴每 24px 一格），所有 y、所有标签、所有参考线都从同一张数据表算 / 理由：共享地址是"同一对象出现在两个面板"的前提，也是读者唯一能复算的画法；每根柱各写一个绝对 y 则无法比较 / 来源 S3 S7
- 规则 R6 旧状态必须留在同一帧（ghost）：`LinearTransformationScene(leave_ghost_vectors=True)` 的文档定义是 "Indicates the previous position of the basis vectors following a transformation"；源码里 `TransformInfiniteGridWithBackground` 让前景网格变形、背景网格不动，正文也直说 "keep a static copy of the grid in the background, just to help keep track of where everything ends up relative to where it starts" / 做法：改前位置用 1px、`stroke-dasharray="3 4"`、opacity 0.35 的灰线保留，标签降 11px 但不删 / 理由：静态图没有"上一帧"，删掉旧态等于删掉论证 / 来源 S5 S7 S9
- 规则 R7 对象身份跨面板不变，其余降级：`always_redraw` 用"每帧从源对象重建"保证派生对象不漂移；`MoveAroundAllVectors(focus_on_one_vector=True)` 在聚焦单向量时先删掉其余向量，再 `add(vector.copy().set_color(GREY_D))` 留一个灰影 / 做法：多面板里同一实体固定同色同标签（v、KV、W₁），第二次出现不改名不换色；非主角一律 `class="mute"` / 理由：读者靠身份追踪对象，不靠坐标记忆 / 来源 S7 S8
- 规则 R8 相机语法是"进入—停留—还原"，静态图只能靠"同时可见"：`MovingAndZoomingCamera`、`MovingCameraOnGraph` 等官方例子都以 `move_to(ORIGIN).set(width=14)` 或 `Restore(self.camera.frame)` 收尾 / 做法：400×260 里永远保留全局视图作底图，局部只以 inset 或角标存在，禁止出现"只有局部"的图 / 理由：动画用"拉回全景"结束一次推理，静态图必须把全景与局部叠在同一帧 / 来源 S2
- 规则 R9 插图解决不了"看不出差距"：ratio 型问题（112 GB vs 20 GB）要靠共享基线 + 一条贯穿两柱的参考线；ZoomedScene 只解决"细节读不清" / 做法：先判断问题是分辨率还是比例，比例问题禁用 inset / 理由：5.6 倍的差距放进 3 倍放大框仍是 5.6 倍，只是更难比较 / 来源 S6 S9

## 对静态 SVG 的动作

- 动作 A1 给比值图加一条贯穿参考线：沿用 t4q8 的 y=228 基线与已验证的比例尺 1.5179 px/GB（28 GB→42.5px、14 GB→21.25px 与其现有 rect 完全一致），从 (92,58)（112 GB 顶）拉一条 1px 虚线到 (308,58)，让"差 92 GB ≈ 139.6px"（= 两柱顶端的高度差）在图上是一段长度，而不是两个数字。
- 动作 A2 一帧内全景+局部：主视图 x 8–248 / y 44–244；focus rect x=150、y=104、w=96、h=62.4（比例 1.5385）；inset x=256、y=91、w=136、h=88.4（同比例，两者中线同为 y=135.2）；中间一条 10px 连接线（x 246→256，y=135.2，2px accent）；插图右上角 11px 写 "×3"。
- 动作 A3 inset 只读一个量：裁剪区内其余元素统一 opacity 0.3，inset 里只画三件东西——两条边（同母图配色）、一个括号、一行 12px 公式（如 `Δ = 112 − 20`），公式中两个符号复用母图对应色。
- 动作 A4 旧状态用虚线灰保留：所有改前/改后对比，旧位置画 `stroke-dasharray="3 4"`、opacity 0.35、1px 的 mute 线；新状态用 accent，且全图 accent 只出现两处（被测量的量 + 结论数字），其余全 mute。
- 动作 A5 刻度由数据表生成：y 轴只在 x=64 画一条 1px mute 竖线，刻度每 24px（≈15.8 GB @1.5179），标签 14px、text-anchor=end、x=58；柱从 x=92 起，两柱左缘间距保持 152px（中间 88px 空隙留给参考线与括号）；不允许再出现手摆的 y 值。
- 动作 A6 用底部注释带换成结论句与图例：删掉 y=250 的 "16 B/参数：2+2+4+4+4"（并入 figcaption），标题改成结论句（16px/700、y=22、单行 ≤18 个汉字），腾出的 10px 放 11px 图例"虚线=改前"。
- 动作 A7 多步不要塞三格：400 减去 2×8 边距与 2×8 间隙后，三格各约 122px，14px 汉字每行仅约 8 字，标签放不下；需要三步时用"一个主图 + 一个 inset + 一句结论标题"，把第 2、3 步交给正文有序列表，图只承担一步一个量。
- 动作 A8 禁止用 CSS 动画伪造推镜：不要在 figure 上加 `@keyframes`、`transition` 或滚动触发；需要"顺序"时用 z-order、透明度层级（1.0 / 0.55 / 0.3）和箭头方向编码，读者静态阅读即可完成揭示。

## 来源

- https://docs.manim.community/en/stable/reference/manim.scene.zoomed_scene.ZoomedScene.html
- https://docs.manim.community/en/stable/reference/manim.scene.moving_camera_scene.html
- https://docs.manim.community/en/stable/reference/manim.mobject.graphing.coordinate_systems.Axes.html
- https://docs.manim.community/en/stable/reference/manim.scene.vector_space_scene.LinearTransformationScene.html
- https://docs.manim.community/en/stable/reference/manim.animation.updaters.mobject_update_utils.html
- https://raw.githubusercontent.com/3b1b/videos/master/_2017/eoc/chapter2.py
- https://raw.githubusercontent.com/3b1b/videos/master/_2016/eola/chapter3.py
- https://www.3blue1brown.com/lessons/derivatives
- https://www.3blue1brown.com/lessons/linear-transformations

PASS
