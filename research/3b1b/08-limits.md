# 3B1B 静态移植的边界：哪些原则在 400×260 参考图里失效

## 结论

3B1B 的视觉语法有三条**承重**通道，不是装饰：时间（`Transform` 插值、`self.wait()` 停顿、`Indicate` 瞬时变色）、画幅（Manim 默认 1920×1080@60fps、16:9 下 14.22×8 逻辑单位、`MovingCameraScene` 推拉）、音轨（voiceover 脚本 + `add_subcaption` 按时间戳绑定）。静态 400×260 参考图一条都没有；它只有位置、层级、留白和常驻标注。因此可移植的是**决策层**（先几何后标签、一图一机制、颜色=身份、幽灵前态），不可移植的是**投递层**（时间、相机、人声）。把投递层硬搬进静图，产物就是"分步故事板 + 20 多个标签 + 零焦点"——本仓 129 张图的实测正是这个失效形态（中位 13 个 `<text>`，99 张超 9 标签，17 张无 accent）。下面每条都写成"失效机制 → 替代物"。

## 规则

- **规则 R1 只搬"末帧 + 一层幽灵"，不搬中间帧**（做法：静态图只画动画收敛后的终态，外加一层灰色虚线前态和一个对应箭头；理由：3B1B 的等价性由 4 秒连续 `apply_matrix` 在过程中证明，静图没有中间帧，只能用两态对照 + 标签对应来证明；来源：3b1b/videos `_2024/linalg/eigenlecture.py` L326–342，`ghost_plane = NumberPlane(faded_line_ratio=0)`、`plane.animate.apply_matrix(mat), run_time=4`、随后 `FadeOut(VGroup(...))`；另见 `SVGMobject`：SVG 只承载几何，动画层不随文件走，所以静态化要导出末帧而不是把时间轴塞回 SVG）
- **规则 R2 相机推拉不能搬，改用同坐标系插图或小多图**（做法：需要放大时在角落放一个 88×56 的插图框，主图保留全幅坐标轴，插图只提高刻度密度、不复制标签；理由：`MovingCameraScene` 的存在理由就是"camera must be moved around"，放大时观众仍保有全幅记忆；400×260 里放大即丢上下文；来源：Manim `MovingCameraScene` 文档 + `default.cfg`（1920×1080））
- **规则 R3 16:9 影院构图不能搬，按阅读列宽排版**（做法：内容压进 360×234 安全区，画幅比 1.54 而非 1.78，左右对比一律改上下对比；理由：Manim 的逻辑画幅不是常数，而是 `frame_width = frame_height(8.0) × aspect_ratio`，16:9 下才得 14.22；换成 400×260 应得 12.31。视频是全屏 16:9，参考图实际渲染桌面 560 px、手机约 332 px；332/1920=0.173，1080p 上 2 px 的细节到手机只剩 0.35 px，影院构图里的细线、细箭头、双列并置全部失效；来源：`_config/utils.py`（frame_width 由 aspect 推导、frame_height 默认 8.0）+ `default.cfg`（pixel 1920×1080、frame_rate 60）+ `output_and_config` 教程（-qh = 1920x1080 60FPS）+ 本仓 `assets/qfig.css` `.qfig svg{max-width:560px}`）
- **规则 R4 音轨承担的信息必须落到画面上**（做法：标题写结论句、图注 ≤150 字只写"为什么/所以"、删掉"如图""可以看到"这类依赖解说的指代；理由：3B1B 有大量论证只存在于人声里，Manim 的 voiceover 指南把 narration script 作为第一类输入、`add_sound`/`add_subcaption` 按时间戳绑定；静图没有音轨，凡是被旁白说出的关系都必须被画出或写出；来源：`add_voiceovers` 指南 + `Scene.add_sound` / `Scene.add_subcaption` 文档）
- **规则 R5 长铺垫不能搬：≤3 步、同屏可见、结论先行**（做法：最多三段，横排或竖排同时可见，第一行就是结论；理由：视频里 `self.wait(10)` 是合法的"no operation"动画，用 10 秒空白让观众消化上一镜；静图没有等待，只有约 3 秒扫视，铺垫越长读者越先离开；来源：`eigenlecture.py` L316、L318 的 `self.wait(10)` + `Scene.wait(duration=1.0)` 文档）
- **规则 R6 瞬时强调不能搬：颜色只做身份，全图一个 accent**（做法：一个 accent 元素组，其余走 ink/mute/box/line 类；理由：`Indicate` 的定义是 "temporarily resizing and recoloring"，默认 `color=#FFFF00`、`rate_func=there_and_back`，颜色会回到原状——颜色在 3B1B 语法里是**有时限的动作**；静态颜色一旦落笔就是永久语义，"闪一下"会变成"这块永远高亮"；来源：Manim `Indicate` 文档 + `rate_functions`（`there_and_back`、`wiggle`、`there_and_back_with_pause`））
- **规则 R7 清场不能搬：静态最多保留两态，其余删**（做法：除末态与一层幽灵外全部删除；理由：视频用 `FadeOut` 免费清场，下一镜从空舞台开始；静图不能 un-draw，于是每多一镜就多一堆常驻标签——本仓 99/129 张超 9 标签、17 张 accent=0，正是"不清场"的累积后果；来源：`eigenlecture.py` L342 `self.play(FadeOut(...))` + 本仓 129 图实测）
- **规则 R8 观感优先不能升级为"精确让位"**（做法：保留刻度值、单位、量纲，示意图显式标"非等比/示意"，删掉纯观感曲线与装饰；理由：Manim README 自述目标是 explanatory math videos（解释性），`rate_functions` 里 `wiggle`、`there_and_back_with_pause` 这类函数只为观感存在，3B1B 的宗旨是"deep understanding"而非可查证；参考图会被拿去核对数字，漂亮不能替代可核对；来源：3b1b/manim README + `rate_functions` + 3blue1brown.com/about）

## 对静态 SVG 的动作

- **末帧化**：删掉任何"分步出现"的隐藏 class/分步 span，终态即唯一状态；当前中位 13 个 `<text>` 说明图里仍在画故事板，目标 ≤9 个标签。
- **相机推近 → 88×56 插图框**：放右上角，主图保留全局轴；插图不复制主图标签（一次可省 4–6 个标签，如 t9q1 这类 20+ 标签图必须先删 `q0…q7`）。
- **画幅与字号**：所有文字/箭头收进 x∈[16,384]、y∈[16,244]；标题 16 单位/700，正文 14，最小 12；线宽 ≥1.5 单位，箭头头 ≥5 单位，保证 332 px 下仍可辨。
- **标题与图注**：首行 16 单位/700 的结论句（≤22 字），图注 ≤150 字只写因果/取舍，删"如图""可以看到""这里"。
- **颜色清场**：1 个 accent 组 + 类化 token；清掉 791 处硬编码 `fill=`/`stroke="#…"`（暗色主题下这些整块消失）。
- **幽灵态只留一层**：虚线前态 + 一个箭头 + 一个差值标签（如 `Δ=4`），不再画第 3、第 4 个中间态。
- **流程压缩**：6 步以上流水线压成 3 节点 + 1 条反馈箭头，节点用 ≤6 字动词短语（"切分/编码/解码"），不写全句。
- **变化量用采样点而非"动画中"曲线**：同一基线画 3 个参数采样点（如 k=1/4/16），轴注写参数值，禁止画一条"正在生长"的曲线。

## 来源

- https://docs.manim.community/en/stable/reference/manim.scene.scene.Scene.html
- https://docs.manim.community/en/stable/reference/manim.scene.moving_camera_scene.MovingCameraScene.html
- https://docs.manim.community/en/stable/reference/manim.animation.indication.Indicate.html
- https://docs.manim.community/en/stable/reference/manim.utils.rate_functions.html
- https://docs.manim.community/en/stable/guides/add_voiceovers.html
- https://docs.manim.community/en/stable/tutorials/output_and_config.html
- https://docs.manim.community/en/stable/reference/manim.mobject.svg.svg_mobject.SVGMobject.html
- https://raw.githubusercontent.com/ManimCommunity/manim/main/manim/_config/default.cfg
- https://raw.githubusercontent.com/ManimCommunity/manim/main/manim/_config/utils.py
- https://raw.githubusercontent.com/3b1b/videos/master/_2024/linalg/eigenlecture.py
- https://github.com/3b1b/manim
- https://www.3blue1brown.com/about

PASS
