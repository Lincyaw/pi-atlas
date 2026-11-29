# PI 地图

一张全球地图，标出计算机方向的 PI、他们所在的机构和博后岗位。点一个点，右侧弹出详情。设计见 [docs/DESIGN.md](docs/DESIGN.md)。

## 查看

页面用 `fetch` 读数据，需要通过 HTTP 打开，不能直接双击 `index.html`：

```bash
python3 -m http.server 8931
# 浏览器打开 http://127.0.0.1:8931/
```

整个目录可以原样放到任何静态托管上，例如 GitHub Pages。

## 改数据

数据在 `data/` 下，一张表一个文件，一行一条记录。表的结构和每个字段的含义写在 `schema/tables.schema.json`。

改完运行：

```bash
python3 scripts/format.py   # 统一成一行一条、按 id 排序
uv run scripts/check.py     # 校验结构、外键、照片文件；没有 uv 时用 pip 装 jsonschema 后 python3 运行
```

常见改动：

| 要做的事 | 改哪里 |
|---|---|
| 加一位 PI | `people.json` 加一行；有岗位时在 `postings.json` 加一行并在 `people` 里引用他 |
| 加 PI 照片 | 图片放进 `media/people/<人员 id>.jpg`，在这个人的记录里写 `photo`：`file`、`source`，可加 `credit`、`license` |
| 补英文 | 在对应的 `Text` 对象里加 `en`；机器翻译的同时写 `"mt": ["en"]` |
| 加一种荣誉 | `honors.json` 加一行，写明 `tier` 和 `fellow` |
| 加一个研究方向 | `topics.json` 加一行，再在人员或岗位的 `topics` 里引用 |
| 合并调研结果 | 结果放进 `inbox/results/`、照片放进 `inbox/photos/`，运行 `uv run scripts/merge_inbox.py` |
| 更新合作关系 | 给人员写上 `ids.semantic_scholar`，运行 `python3 scripts/collaborations.py`；它会重写 `collaborations.json`，不要手改这张表 |

## 目录

```
index.html      地图页
assets/         页面脚本、样式、世界地图（Natural Earth 1:50m）和 d3
data/           各表
media/people/   照片
schema/         表的结构
scripts/        check.py、format.py、merge_inbox.py、collaborations.py
inbox/          调研结果和原始照片，中间产物，不入库
legacy/         迁移前的四个 JSON，核对后删除
```
