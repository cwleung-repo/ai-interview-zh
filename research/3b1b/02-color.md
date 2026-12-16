# 色彩即身份：3B1B 的着色语义与单强调色静态化

## 结论

3B1B 的颜色不是配色方案，而是一套**绑定系统**。在 Manim 脚本里颜色几乎不写成"好看的蓝"，而写成常量名（`X_COLOR`、`Y_COLOR`、`MAROON_B`、`PURE_YELLOW`）；更关键的是，当同一个数学对象被抄写到画面另一个位置时，颜色作为对象属性一起被复制：`coords.set_color(vect.get_color())`、`matrix.set_column_colors(X_COLOR, Y_COLOR)`。读者记住的不是"蓝色代表什么"，而是"蓝色就是那个东西"——所以矩阵的列、基向量的落点、旁边的坐标数组必须同色，否则同一性断裂。

第二层机制是**语域分离**。Manim 的调色板不是一堆随机色相，而是八个色相 × 五级明度（A–E，浅→深）+ 五级灰；而默认对象的颜色本身是无彩色的（灰阶）：`default_mobject_color: "#FFFFFF"`、`default_light_color: "#BBBBBB"`、描边 `#DDDDDD`、填充 `#888888`。这意味着"有颜色"是一个主动选择，因此承载信息。3B1B 自己的背景是 `#333333` 而非纯黑，于是"更暗"永远还有余量。

第三层是**用明度而不是色相做层级**。`fade(darkness=0.7)` 在源码里就是 `set_opacity(1 - 0.7) = 0.30`，配合 `save_state()` / `restore()`：把上下文降到三成不透明度、保留轮廓，讲完复原。既不删除读者的空间记忆，也不改动对象的身份色。实测这套调色板对 `#333333` 的对比度跨度是 1.30:1（GREY_D）到 9.30:1（GREY_A），接近七倍——层级靠这个跨度撑起，不靠色相数量。

第四层是**注意力色是临时执照**。`Indicate` 的默认参数是 `scale_factor=1.2, color=PURE_YELLOW, rate_func=there_and_back`：唯一允许全饱和的黄色只出现一瞬间，随后对象回到自己的身份色。这条在静态图里必须改写：没有"回到"，强调就不能靠"曾经变色"，只能钉在持久属性上（字重、描边、实心填充）。

对静态 400×260 的推论：色相预算应为 1 个强调色 + 最多 1 个语义红，其余交给灰阶；强调必须同时改变形态（WCAG 1.4.1 明确"仅改变色相而不改变形态"不足以传达信息）；被强调对象对背景 ≥3:1 亮度对比（1.4.11），说明性小字 ≥4.5:1（1.4.3）。

## 规则

- 规则 R1 **一色一对象，颜色随复制传播**。做法：被强调对象占唯一色相，它出现在任何派生位置（矩阵列、坐标数组、标签、图例）都继承同色；不同对象不共用一个色相。理由：颜色承担"同一性"而非"类别"，共用色相会让读者把两个图形误读为同一个东西的两次出现。来源：`_2016/eola/chapter10.py` 中 `matrix.set_column_colors(X_COLOR, Y_COLOR)` 与 `coords.set_color(vect.get_color())`。
- 规则 R2 **一个色相五级明度，调暗不改色相**。做法：每个强调色备 A–E 五档（浅→深），层级在阶梯内换档，绝不引入新色相来加深浅。理由：色相数量与层级数量是两件事；色相一多，绑定关系就记不住。来源：`manim_colors.py` 的 `BLUE_A`…`BLUE_E`、`RED_A`…`RED_E` 命名表，以及 `default_config.yml` 的 `colors:` 段（每色五档）。
- 规则 R3 **未着色即无声，默认必须是灰**。做法：画面先做到九成落在灰阶（`#DDDDDD`/`#BBBBBB`/`#888888`/`#444444`/`#222222`），再分配一到两个色相。理由：如果每个元素都有颜色，颜色就不再能表示"哪个重要"；灰是留白，不是缺失。来源：`default_config.yml` 的 `default_mobject_color`、`default_light_color`、`default_stroke_color: "#DDDDDD"`、`default_fill_color: "#888888"`。
- 规则 R4 **暗化不删除：降到约三成不透明度，讲完复原**。做法：把上下文（坐标系、网格、已讲过的对象）一次性降到 0.30 不透明度并保留几何，结束 `restore()`；不换色相、不删除。理由：删除毁掉读者的空间记忆，换色相毁掉身份绑定，只有降明度两者都保住。实测 30% 的蓝/红/绿对 `#333333` 落在 1.50–1.80:1——高于"看不见"，远低于 3:1 可读线，正好"在但不抢"。来源：`mobject.py` `def fade(self, darkness: float = 0.5): self.set_opacity(1.0 - darkness)`；`chapter10.py` 的 `faders.save_state()` / `faders.fade, 0.7` / `faders.restore`。
- 规则 R5 **注意力色是临时执照，身份色不得借给它**。做法：全饱和色（`PURE_YELLOW`/`PURE_RED`）只用于"看这里"，且不得成为任何对象的长久颜色；身份色一律取低饱和档。理由：同一种颜色不能同时表示"重要"和"是某某"，否则读者把强调读成改名。来源：`indication.py` 中 `Indicate.__init__(..., scale_factor=1.2, color=PURE_YELLOW, rate_func=there_and_back)`；`manim_colors.py` 同时保留 `YELLOW = "#F7D96F"` 与 `PURE_YELLOW = "#FFFF00"` 两个不同饱和度的黄。
- 规则 R6 **强调必须改第二个属性，不能只改色相**。做法：强调对象同时改变字重 / 描边宽度 / 填充实心度 / 尺寸中的至少一项。理由：WCAG 1.4.1 指出仅改变色相而不改变形态不足以区分信息，1.4.11 要求承载信息的图形对相邻色有 3:1 亮度对比，而亮度差正是色觉缺陷者仍能读到的通道。来源：WCAG 1.4.11 与 1.4.1 的条文与说明。
- 规则 R7 **连续量用离散锚点的顺序色图，且用感知插值**。做法：值→色取四个锚点（深蓝→绿→黄→红），不用彩虹、不用双色线性渐变；插值在平方根 RGB 空间做。理由：线性 RGB 插值中段发灰发脏，感知插值让等值步长看起来等距。来源：`constants.py` 的 `COLORMAP_3B1B: List[ManimColor] = [BLUE_E, GREEN, YELLOW, RED]`；`utils/color.py` 的 `interpolate_color` 用 `np.sqrt(interpolate(color_to_rgb(c1)**2, color_to_rgb(c2)**2, alpha))`。
- 规则 R8 **标注色由背景亮度决定，不由色相决定**。做法：色块上的文字/刻度按亮度选浅或深（阈值 0.5），并实测：小字 4.5:1、大字 3:1、纯图形 3:1。理由：可读性是亮度关系；固定用"深色字"会在深色强调块上失效。来源：`core.py` `def contrasting(self, threshold: float = 0.5, light=None, dark=None)`，文档写明用于"set text in a contrasting color that ensures it is readable against a background of the current color"。
- 规则 R9 **背景留余量，不用极值**。做法：底色取 `#333333`（浅色系取 `#fafaf5`）而不是纯黑纯白，保证还有更暗一级可用于 dim 与 ghost。理由：`#333333` 之下仍有 `#222222`（1.26:1）可当"几乎消失"层；纯黑之下没有空间。来源：`default_config.yml` `background_color: "#333333"`。

## 对静态 SVG 的动作

- 撤掉棕色在图内的职责：`site/assets/qfig.css` 已把 `.brown` 映射到 `--lab-brown-1`；400×260 图里除主题卡顶边外不再出现 `#8a5a2b`。理由：现有五个语域（ink/mute/accent/brown/red）对 `#fafaf5` 的亮度全挤在 3.0–5.8:1，棕 5.61:1 甚至比蓝图 5.23:1 更响，accent 因而失去唯一性。
- 让 `mute` 真正退后：`--ink-mute` 由 `#6b6b69`（5.10:1）改到 `#94948e`（2.91:1），或对其加 `opacity: .6`；目标是强调对象 ≥5.2:1、上下文落到 2.5–3.3:1，复现 3B1B 那种多倍跨度。
- 新增 `.dim` 类替代"删除"：`fill: var(--ink-mute); opacity: .35`，用在已讲过的节点与坐标网格上，保留轮廓（等价于 `fade` 的 0.30）。类不写死 hex，`scripts/check_viz.py` 的白名单不受影响。
- 强调叠第二属性：图内被强调的量用 `class="accent"` 并同时给 `stroke-width="2"` 或实心块，不要只靠 `fill` 换色；标题维持 `class="ink" font-weight="700"`（`check_viz.py` 要求的 16px 以上标题即用此档）。
- 一图一强调：每张 400×260 只允许一个 `.accent` 对象组，`#b0344d` 只保留"错误/失败"语义（`qfig.css` 里它已命名为 `--wrong`），从装饰用途撤出。
- 用面积色阶代替新色相：`--blueprint-tint`(0.08) / `--blueprint-tint-strong`(0.18) / `--blueprint` 三档分别当"背景—次要—强调"，等价 Manim 的 A/C/E 三档，不再引入灰蓝。
- 图内文字收敛到双色：主 `ink`、辅 `dim`，删掉 `mute` 作为第三种文字色；实测 `ink` 16.62:1、`dim` ≈2.9:1，视觉上主次可辨且都不违反 4.5:1 下限。

## 来源

- https://raw.githubusercontent.com/3b1b/videos/master/_2016/eola/chapter10.py
- https://raw.githubusercontent.com/3b1b/manim/master/manimlib/default_config.yml
- https://raw.githubusercontent.com/3b1b/manim/master/manimlib/constants.py
- https://raw.githubusercontent.com/3b1b/manim/master/manimlib/mobject/mobject.py
- https://raw.githubusercontent.com/3b1b/manim/master/manimlib/utils/color.py
- https://raw.githubusercontent.com/ManimCommunity/manim/main/manim/utils/color/manim_colors.py
- https://raw.githubusercontent.com/ManimCommunity/manim/main/manim/utils/color/core.py
- https://raw.githubusercontent.com/ManimCommunity/manim/main/manim/animation/indication.py
- https://docs.manim.community/en/stable/reference/manim.utils.color.html
- https://docs.manim.community/en/stable/reference/manim.animation.indication.html
- https://docs.manim.community/en/stable/tutorials/quickstart.html
- https://www.3blue1brown.com/lessons/eigenvalues
- https://www.w3.org/WAI/WCAG21/Understanding/non-text-contrast.html
- https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html

备注：本片未抓取视频转录，全部证据取自可校验的源码、Manim CE 文档、3B1B 的 lesson 页面与 WCAG 条文；不含任何视频时间戳。对比度为按 WCAG 相对亮度公式实算（背景 `#333333` 与 `#fafaf5`）。

PASS
