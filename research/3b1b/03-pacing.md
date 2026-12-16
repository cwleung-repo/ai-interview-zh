# 渐进披露与节奏：从 Succession 到静态分步面板

## 结论

3Blue1Brown 的"一次只改一个概念"不是风格形容词，而是动画引擎里的硬约束。Manim 的 `Succession` 继承 `AnimationGroup` 但把默认 `lag_ratio` 设为 1.0，文档写明月义是"下一段在当前段播完 100% 时才开始"；源码里 `update_active_animation()` 只挂一个 `active_animation`，`next_animation()` 的注释是"在当前动画结束的那一刻被调用"。也就是说，串行是数据结构层面的保证，不是作者的自觉。第二层是"停"：`building_blocks` 教程定义"没有动画的时间区间由一次 `wait()` 决定"，停顿是显式语句而不是余量。第三层是"用到才出现"：`Animation._setup_scene()` 只在 `is_introducer()` 为真时把 mobject 加进场景，`Add` 正是 `introducer=True` 的动画——对象不是预先摆好再揭示，而是由揭示动作本身带进画面。第四层是"延迟成比例"：`build_animations_with_timings()` 里 `lags = run_times[:-1] * lag_ratio`，间隔取自上一段的时长，所以节奏是相对的、可伸缩的，而不是固定秒表。

静态 400×260 没有时间轴，这四层必须整体翻译成空间层：**顺序由位置承担**（阅读方向即时间方向），**停顿由留白与分隔线承担**，**"用到才出现"由标注位置承担**（标签只出现在它所注释的图元旁），**"当前"由唯一的字重承担**。任何一条翻译失败，图就会退化成"一张画满的图 + 底部一条注释带"——这正是目标仓库的现状：119 张 400×260 图里，51 张在 y≥235 处仍有文字（页脚带），只有 19 张出现步骤序号或"步骤"字样，中位数是 11 个 text、8 个 rect，也就是说多数图是"一屏并列的盒子 + 一条事后说明"。

有一条边界必须说清楚：镜头推移、zoom、3D 旋转、连续 morph、`rate_func` 缓动在静态图里没有对应物，不应假装迁移。不能用斜投影或假透视去暗示"前后"，那样只会让静止的图看起来像画错了。本报告不引用任何视频时间戳；证据来自 Manim 源码/docstring、3b1b/videos 的真实场景代码，以及目标仓库图元测量。

## 规则

- 规则 R1 一张图最多三步，每步只改一个量（做法：把现状拆成 3 个纵向步进行，第 n 行 = 第 n-1 行 + 一个图元/一个数值；理由：`Succession` 默认 `lag_ratio=1.0` 且同一时刻只有一个 `active_animation`，观众只需追踪一个变化；来源 https://raw.githubusercontent.com/ManimCommunity/manim/main/manim/animation/composition.py ）
- 规则 R2 每一步后面必须有一个"停"的等价物（做法：步间留 14px 空白 + 一条 1px 分隔线，且每步就地写下该步结论，不把结论攒到最后；理由：Manim 里停顿是显式 `wait()`，"没有动画的时间区间由一次 wait() 决定"，抽样的 2297 行场景文件出现 79 次 `self.wait(...)`，停顿密度高于动画密度；来源 https://docs.manim.community/en/stable/tutorials/building_blocks.html ）
- 规则 R3 步间距按信息量成比例，不要求等距（做法：跨大概念的两步之间用宽间距并加一句过渡词，同量微调的两步紧邻成一簇；理由：`build_animations_with_timings()` 用 `lags = run_times[:-1] * lag_ratio`，延迟取自前一段时长，节奏是相对的而非固定秒表；来源 https://raw.githubusercontent.com/ManimCommunity/manim/main/manim/animation/composition.py ）
- 规则 R4 同帧并列只允许出现在同一层级（做法：两个模型的同一指标可以并排；因果链、累计量、before/after 必须分帧；理由：`AnimationGroup` 默认 `lag_ratio=0`（全部同时）只用于并列揭示，官方 quickstart 里 `Create(square)`、`Transform(square, circle)`、`FadeOut(square)` 是三次独立 `play`；来源 https://docs.manim.community/en/stable/tutorials/quickstart.html ）
- 规则 R5 标注只出现在它第一次被读到的那一行（做法：单位、符号定义、换算常数贴在该图元右侧 8px 或同基线，禁止集中到标题或页脚；理由：`Animation._setup_scene()` 仅在 `is_introducer()` 时把对象加入场景，`Add` 即 `introducer=True`，其示例是 `Succession(Wait(1.0), Add(text_1), Wait(1.0), Add(text_2, text_3))`——引入与停顿交替；来源 https://raw.githubusercontent.com/ManimCommunity/manim/main/manim/animation/animation.py ）
- 规则 R6 每一步只保留一个"当前"，用字重而非出现动画表达（做法：当前步的标签用 ink/700，已读步降为 mute，全图任何时刻只有一个 700 权重标签；理由：视频里 `Write`/`FadeIn` 与图元在同一拍出现，静态图的等价物是唯一强调 token 随阅读顺序单向下移；来源 https://raw.githubusercontent.com/3b1b/videos/master/_2023/optics_puzzles/e_field.py ）
- 规则 R7 分段粒度以"一个概念变化"为界，不以版面填满为界（做法：260px 高度内最多 3 行步进，第 4 个概念另起一张图；理由：3B1B 本人的编辑单元就是一段场景代码——`checkpoint_paste()` 以"剪贴板里的一段代码"为单位重渲染，`skip` 参数把所有 run_time 设为 0 来预览终态，说明一段代码对应一个可讨论的概念块；来源 https://github.com/3b1b/videos ）
- 规则 R8 明示不可迁移项，不要用静态手段伪造运动（做法：需要表达"前后"时用并排两帧 + `opacity 0.3` 的虚线 ghost 保留上一帧位置，禁用斜投影/假透视/多轴 3D；理由：`rate_func` 缓动、镜头 reorient、连续 morph 都依赖时间参数，静态图缺少这个参数，伪 3D 只会引入无法验证的投影假设；来源 https://github.com/3b1b/manim ）

## 对静态 SVG 的动作

- 以 `site/q/t4q8.html`（bf16 全量 112 GB vs LoRA 20 GB）为首个试点：把单张堆叠条改成 3 行步进条，行①只画"权重 14"（0–112 GB 轴先立起来），行②加"梯度 14"并把累计值 28 写在行尾，行③才加 Adam m/v 与主权重到 112；LoRA 列不参与前三行，作为第③行右侧的"只留基座 14"对照并置。
- `t4q8.html` 里 y=250 的页脚 `16 B/参数：2+2+4+4` 必须删掉页脚位置，改写成行③中那 4 个矩形右侧的短标注（每项 ≤6 字），因为它是"分解"而不是"总结"。
- 每行左上角放 12×12 的圆角序号（①②③），只标该行新增的那一步；全图序号不超过 3，且必须与页面正文的叙述顺序一致（阅读方向即时间方向，第一眼看到的必须是第①步）。
- 行与行之间加一条 400px、1px、opacity 0.25 的水平分隔线，间隔 14px；用它取代现在 51/119 张图都有的底部注释带。
- 把 figcaption 的信息二分为"图内标注"和"图下一句"：图元旁的定量标签进图，因果解释留一句在 figcaption；禁止 figcaption 承担符号定义。
- 每行右侧留 8px 净空给 leader 虚线（现成的 `class="dash"`），标签与图元用虚线连接而不是靠颜色暗示对应关系。
- 已读行整体降到 `class="mute"`、新增图元用 `class="accent"`；如果一屏内出现两个 accent 填充，说明该图仍隐含两步同时发生，应拆行。
- 高度预算固定为：标题 24px + 3×66px 行 + 2×14px 间隔 + 底部 12px 余量 = 260px；算不下就减到 2 行并把第 3 个概念移到下一张 400×260，而不是压缩字号。

## 来源

- https://raw.githubusercontent.com/ManimCommunity/manim/main/manim/animation/composition.py
- https://raw.githubusercontent.com/ManimCommunity/manim/main/manim/animation/animation.py
- https://docs.manim.community/en/stable/tutorials/building_blocks.html
- https://docs.manim.community/en/stable/tutorials/quickstart.html
- https://docs.manim.community/en/stable/reference/manim.animation.composition.html
- https://docs.manim.community/en/stable/reference/manim.animation.composition.Succession.html
- https://docs.manim.community/en/stable/reference/manim.animation.composition.LaggedStart.html
- https://docs.manim.community/en/stable/reference/manim.animation.composition.AnimationGroup.html
- https://github.com/3b1b/videos
- https://github.com/3b1b/manim
- https://raw.githubusercontent.com/3b1b/videos/master/_2023/optics_puzzles/e_field.py

PASS
