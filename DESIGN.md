# 图示设计规则（本站 400×260 SVG）

从知觉、认知负荷、排版、色彩、编码、架构图、参考解释器和反模式八组研究汇总；每条都写成可执行规则。

## 规则

1. **一图一机制。** 画布只回答一个问题；出现第二套坐标、两条主线或三种并列方案，就拆图。Mayer segmenting d≈0.67–0.79；400×260 只够一个机制。
2. **一个焦点。** 全图一个 `accent` 元素/路径，其余降为 `ink`/`mute`；强调超过两个就互相抵消。NN/g visual hierarchy。
3. **标签预算 9 个。** 1 个结论标题 + ≤4 组标签 + 轴/单位；其余进图注。27 个标签不是信息，是标签汤（Cowan 工作记忆 3–5 组块）。
4. **直接标注，删图例和底注带。** 标签贴在被标物 ≤6 单位；画布内不写长句，图注只写“为什么/所以”。Mayer spatial contiguity d≈0.79，coherence d≈0.86。
5. **数量只走位置与长度。** 同一基线的条/点；不用微格子明暗、面积或 3D 编码。Cleveland & McGill：position > length > angle > area > color。
6. **禁止微格二维码。** 矩阵超过 6×6 或单格 <18×18，改为 4–6 条横带或 3–5 行标签；格子是纹理，不是可读量。
7. **标题写结论。** 16–18 单位、700 字重，格式“A 比 B 更…”或“X 因为 Y”；没有结论标题就没有阅读顺序。
8. **三级字号，不缩字。** 16–18 标题 / 14 标签 / 12–14 轴注；文字对背景 ≥4.5:1；手机不小于 12 CSS px。
9. **箭头必须有语义。** 每条箭头能说出“A→B 是因果/时序/数据流”；交叉 >8 条就改分层或矩阵。装饰箭头删除。
10. **容器最多一层。** 能用留白分组就不画框；禁止框中框。分组靠 proximity，不靠给每个节点套框。
11. **颜色只编码一个维度。** 语义色 ≤4 类：结构 ink、次要 mute、容器 box、焦点 accent；red 只给错误，brown 只给输入；不能只靠颜色区分。
12. **先缩到 50% 再转灰度。** 主结构仍在才算合格；颜色/细线/微标记消失就重做。

## 对本页面的动作

- 每张图先删：底注带、重复 caption、装饰箭头、无值微格。
- 标题改为结论句；第一眼落在唯一 accent。
- 标签超过 9 个：合并同组、移入 caption、或拆图。
- 400×260 画布在桌面最大渲染 560 px；手机 332 px，字号不得低于 12 CSS px。
- 图注只写因果/取舍，不复述图形。

## 来源

- NN/g Gestalt proximity / similarity / common region / visual hierarchy: https://www.nngroup.com/articles/gestalt-proximity/
- Tufte, data-ink and smallest effective difference: https://www.edwardtufte.com/notebook/analytical-design-and-human-factors/
- Cleveland & McGill 1984: http://euclid.psych.yorku.ca/www/psy6135/papers/ClevelandMcGill1984.pdf
- Heer & Bostock 2010: https://vis.stanford.edu/files/2010-MTurk-CHI.pdf
- Mayer multimedia principles: https://onlinelibrary.wiley.com/doi/full/10.1111/jcal.12197
- WCAG contrast: https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html
- Data to Viz caveats: https://www.data-to-viz.com/caveats.html
- Distill / Ciechanowski / AI Engineering from Scratch reference teardowns: https://distill.pub/2017/momentum/ , https://ciechanow.ski/gears/ , https://www.aiengineeringfromscratch.com/inside-an-ai-agent

## 实现门

- 390 px 宽屏上，14-unit 标签至少渲染 12 CSS px；移动端 SVG 允许向两侧各借 8 px。
- 旧的内联色值必须经 `qfig.css` 映射到主题 token；亮色与暗色主题都要验。
- 每张图的第一行文字是 16-unit、700 重量的结论标题，不靠图外的“图示”标签。

## 3B1B 派生规则

见 `DESIGN-3B1B.md`：坐标先于容器、幽灵前态、颜色绑定身份、标签贴对象、相机改插图、按阅读画幅而非 16:9。
