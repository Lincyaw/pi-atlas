# PI 地图：数据与页面设计

本文是 PI 地图的设计：数据怎样分表、双语和图片怎样表达、地图页怎样读数据。范围只限计算机方向。

## 1. 页面

站点只有一个页面：一张全球地图，静态托管，中英双语。

- 一位 PI 是一个点，放在所在机构的位置上；同一机构的点在屏幕上自动散开，不互相遮盖。
- 点的样式随荣誉档位变化，档位越高样式越丰富；点的颜色和形状表示招聘状态。
- 顶栏放检索框、研究方向筛选、Fellow 开关和地区快捷视图；左下角的图例同时是状态和档位的筛选开关。
- 点击一个点，右侧滑出详情：照片、姓名、职位、研究简介与方向、名下岗位（状态、截止日期、要求、链接）、导师线索、机构与排名、荣誉、研究组、合作者。窄屏时详情从底部弹出。
- 选中一个点时，地图从它连线到数据里与此人合著过的人，线越粗合著越多；其他点变淡。
- 选中的 PI 写进地址的 `#`，链接可以直接分享。

## 2. 数据流

```mermaid
flowchart LR
  A[调研 agent] -->|结果与照片| I[inbox/]
  I -->|scripts/merge_inbox.py| D[data/ 各表]
  I -->|裁成方形头像| M[media/people/]
  D -->|scripts/collaborations.py + Semantic Scholar| C[data/collaborations.json]
  D --> K[scripts/check.py]
  D --> P[index.html 在浏览器中连接各表]
  C --> P
  M --> P
```

- `data/` 是唯一的数据源，一张表一个 JSON 文件。
- 表的结构写在 `schema/tables.schema.json`，`check` 用它校验每一行，外键也由它声明。
- 数据只有几百行，页面直接读各表，在浏览器里连接，不需要构建步骤。
- `inbox/` 放调研 agent 交回的结果和下载的原始照片，属于中间产物，不入库；`merge_inbox.py` 把它并进各表，可以重复运行。
- `collaborations.json` 只由 `collaborations.py` 生成：它按人员的 Semantic Scholar 作者编号取论文列表，数出每两人合著的论文数和年份范围。请求缓存在 `.cache/`。

## 3. 表

| 表 | 一行是 | 字段 |
|---|---|---|
| `institutions` | 一个机构或校区 | `id`、`name`、`short`、`aliases`、`kind`、`parent`、`country`、`city`、`coordinates`、`location_note`、`website`、`qs_cs` |
| `people` | 一个人 | `id`、`name`、`aliases`、`title`、`summary`、`topics`、`institutions`、`groups`、`honors`、`links`、`ids`、`photo`、`lead` |
| `postings` | 一则招聘岗位 | `id`、`title`、`status`、`people`、`institutions`、`group`、`topics`、`deadline`、`deadline_text`、`start_from`、`city`、`location_note`、`url`、`page`、`note` |
| `groups` | 一个研究组、实验室或院系 | `id`、`name`、`focus`、`url` |
| `honors` | 一种荣誉 | `id`、`name`、`short`、`kind`、`fellow`、`tier` |
| `topics` | 一个研究方向 | `id`、`name` |
| `collaborations` | 两人之间的合著关系 | `id`、`people`、`papers`、`first_year`、`last_year` |

规则：
- 引用都用 `id`。关系本身带属性的写成对象数组，例如 `people.honors` 的每一项是 `{id, year, note}`，`postings.people` 的每一项是 `{id, role}`；只是一组 id 的写成字符串数组，例如 `people.institutions`。
- 没有的字段直接省略，不写 `null`。
- 闭集合（岗位状态、角色、机构类型）是 Schema 里的枚举，显示名称写在页面的界面文案里。
- 研究方向是一张表，不是枚举：人员和岗位都用 `topics` 引用它，加一个方向只需加一行。地图上一个点的方向是此人的方向加上其岗位的方向。

人员与岗位分开：
- **岗位**是一则真实的招聘信息，状态取 `open`（在招）、`rolling`（滚动）、`group`（组级）、`unverified`（待核实）、`closed`（已截止）。没有具名 PI 的岗位只挂机构和研究组。
- **导师线索**是对一个人的判断：没有公开岗位，但可以主动联系。它存在人员的 `lead` 里，状态取 `potential`（可联系）或 `inactive`（已荣休或离任）。
- 地图上点的状态取此人名下最积极的岗位状态，顺序为在招、滚动、组级、待核实、已截止；没有岗位时取导师线索的状态。
- 点的位置取此人 `institutions` 中第一个有坐标的机构。

## 4. 双语

- 需要翻译的文字统一用 `Text` 对象：`{zh, en, mt}`。`zh`、`en` 至少有一个；`mt` 列出机器翻译的语言。迁移时按原文的文字判断语言，含汉字的放进 `zh`，其余放进 `en`。
- 人名不翻译：`name.en` 是拉丁字母写法，必填；`name.zh` 是中文名，`name.native` 是母语写法，都可选。
- `aliases` 收各种语言的简称和别名，只用于检索。
- 国家只存 ISO 3166-1 代码，显示名称由浏览器的 `Intl.DisplayNames` 按当前语言给出。
- 当前语言缺译时，页面显示另一种语言的原文。英文界面显示中文原文时标出「ZH」；中文界面显示英文原文时不标，因为职位和实验室名称在中文里也常写英文。机器翻译的文字标出「MT」。

## 5. 照片

- 照片放在 `media/people/<人员 id>.jpg`，是 320×320 的方形头像，由 `merge_inbox.py` 从下载的原图裁出。
- `people.photo` 记录文件路径、来源页面、署名和许可。没有照片时，页面画姓名首字母。
- `check` 确认 `photo.file` 指向的文件存在。

## 6. 荣誉档位

- `honors.tier`：3 为国家科学院或工程院（FRS、FREng、Leopoldina 等）；2 为主要国际学会 Fellow（ACM、IEEE、AAAI、AAAS）和跨国或地区性学院（Academia Europaea、HKAEng）；1 为其他学会 Fellow 和讲席类荣誉。
- `honors.fellow` 标出头衔本身是否是 Fellow，「只看 Fellow」按它筛选。
- 一个人的显示档位按 `tier` 之和分 0–4 档：和为 0、1、2、3–4、5 及以上。阈值在页面代码里，按地图效果调整。

## 7. 截止日期

- `deadline` 只在原文给出日期时出现：`date`（YYYY-MM-DD）、`time`（HH:MM，可选）、`tz`（IANA 时区，可选）、`kind`（`hard` 截止、`priority` 优先审、`review_start` 开始评审）。
- 原文没有日期的（「招满即止」「无固定截止」「未公布」）写进 `deadline_text`。
- 「入职 2026-12-15 或以后」写进 `start_from`，不是截止日期。

## 8. 文件

```
pi/
  index.html          地图页
  assets/             页面的脚本、样式、世界地图和第三方库
  data/               各表
  media/people/       照片
  schema/             表的结构
  scripts/            check.py（校验）、format.py（统一格式）、merge_inbox.py（合并调研结果）、collaborations.py（计算合作关系）
  docs/               本文
```

- 每个表文件是一个 JSON 数组，一行一条记录，按 `id` 排序，便于看差异；`format.py` 负责写成这个格式，`check.py` 发现格式不符时报错。
- 页面的视觉沿用 aegis-bench-site 的设计规范：令牌、线条图标、胶囊控件、玻璃弹层、∞ 流光边。

## 附录：迁移原有的四个文件

| 原文件 | 去向 |
|---|---|
| `records.json` 的 88 行岗位 | `postings` |
| `records.json` 的 92 行导师线索 | 对应人员的 `lead` |
| `records.json` 合写的多人 | 拆成多个人员；「导师未公开」和「Agentic AI 实验室」不建人员 |
| `records.json` 合写的机构 | 拆成多个机构；「NUS × Imperial」是岗位的两个机构 |
| `records.json` 的 `honor` | 按「；」拆开，对照 `honors`，年份和备注单列 |
| `geography.json` | 机构的 `coordinates`、`location_note`、`website`；合写机构的坐标给说明里点名的那一个 |
| `schools.json` | 机构的 `qs_cs`；合写机构说明里列出的组成机构名次分别写入 |
| `labs.json` | `groups`，按 URL 去重 |

原文件在 `legacy/`，核对无误后删除。迁移完成后各表又补了调研数据，迁移脚本已删除，不能再重新迁移。
