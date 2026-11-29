# PI Atlas

A world map of computer-science PIs, their institutions and their postdoc openings. Select a point to open the person's details on the right and see who among the other PIs they have co-authored with. The design is in [docs/DESIGN.md](docs/DESIGN.md).

Live site: https://profile.aoyangfang.top/pi-atlas/

## Viewing

The page loads its data with `fetch`, so it has to be opened over HTTP rather than by double-clicking `index.html`:

```bash
python3 -m http.server 8931
# then open http://127.0.0.1:8931/
```

The whole directory can be served as-is by any static host; this repository is published with GitHub Pages from the root of `main`.

## Changing the data

The data lives in `data/`, one file per table and one record per line. The structure of every table, and what each field means, is in `schema/tables.schema.json`.

After a change, run:

```bash
python3 scripts/format.py   # one record per line, sorted by id
uv run scripts/check.py     # checks structure, references and photo files; without uv, pip install jsonschema and use python3
```

Common changes:

| To do | Where |
|---|---|
| Add a PI | Add a line to `people.json`; for a posting, add a line to `postings.json` that lists the person under `people` |
| Add a photo | Put a square portrait at `media/people/<person id>.jpg` and give the person a `photo` with `file` and `source`, optionally `credit` and `license` |
| Add English text | Add `en` to the `Text` object; for a machine translation also write `"mt": ["en"]` |
| Add an honour | Add a line to `honors.json` with its `tier` and `fellow` |
| Add a research topic | Add a line to `topics.json`, then reference it from a person's or a posting's `topics` |
| Merge collected results | Put result files in `inbox/results/` and downloaded photos in `inbox/photos/`, then run `uv run scripts/merge_inbox.py` |
| Update co-authorship | Give people their `ids.semantic_scholar`, then run `python3 scripts/collaborations.py`; it rewrites `collaborations.json`, which is never edited by hand |

## Layout

```
index.html      the map page
assets/         page scripts, styles, the world map (Natural Earth 1:50m) and d3
data/           the tables
media/people/   portraits
schema/         the structure of the tables
scripts/        check.py, format.py, merge_inbox.py, collaborations.py
docs/           the design
inbox/          collected results and original photos; working files, not committed
legacy/         the four JSON files the tables were migrated from; to be deleted once checked
```
