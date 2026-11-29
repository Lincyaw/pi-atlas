# PI Atlas: data and page design

This document describes the design of PI Atlas: how the data is split into tables, how both languages and the photos are represented, and how the map page reads the data. The scope is computer science only.

## 1. The page

The site is a single page: a world map, served statically, in Chinese and English.

- Each PI is a point at the place of their institution; the points of one institution spread out on screen so that none covers another.
- The ornament of a point grows with the person's honour level; its colour and shape give the recruitment status.
- The toolbar holds the search field, the research-topic filter, the Fellow switch and the quick regional views; the legend at the bottom left doubles as a filter by status and by honour level.
- Selecting a point slides in the details on the right: photo, name, title, research summary and topics, the person's postings (status, deadline, requirements, links), the supervisor lead, institutions and their ranks, honours, groups and co-authors. On a narrow screen the details rise from the bottom.
- While a point is selected, the map draws a link from it to every person in the data they have co-authored with, thicker for more joint papers, and dims the other points.
- The selected PI is written into the address after `#`, so a link can be shared.

## 2. Data flow

```mermaid
flowchart LR
  A[research agents] -->|results and photos| I[inbox/]
  I -->|scripts/merge_inbox.py| D[data/ tables]
  I -->|cropped to square portraits| M[media/people/]
  D -->|scripts/collaborations.py + Semantic Scholar| C[data/collaborations.json]
  D --> K[scripts/check.py]
  D --> P[index.html joins the tables in the browser]
  C --> P
  M --> P
```

- `data/` is the only source of the data, one JSON file per table.
- The structure of the tables is in `schema/tables.schema.json`; `check` validates every record against it, including the references it declares.
- The data is a few hundred records, so the page reads the tables directly and joins them in the browser, with no build step.
- `inbox/` holds what the research agents return and the original photos they download. It is a working area and is not committed; `merge_inbox.py` merges it into the tables and can be run again safely.
- `collaborations.json` is produced only by `collaborations.py`: it fetches each person's papers by their Semantic Scholar author ids and counts the papers and years every two people share. Records with more than 30 authors (proceedings front matter, community reports) are left out. Requests are cached in `.cache/`.

## 3. Tables

| Table | One record is | Fields |
|---|---|---|
| `institutions` | an institution or a campus | `id`, `name`, `short`, `aliases`, `kind`, `parent`, `country`, `city`, `coordinates`, `location_note`, `website`, `qs_cs` |
| `people` | a person | `id`, `name`, `aliases`, `title`, `summary`, `topics`, `institutions`, `groups`, `honors`, `links`, `ids`, `photo`, `lead` |
| `postings` | a job posting | `id`, `title`, `status`, `people`, `institutions`, `group`, `topics`, `deadline`, `deadline_text`, `start_from`, `city`, `location_note`, `url`, `page`, `note` |
| `groups` | a research group, lab or department | `id`, `name`, `focus`, `url` |
| `honors` | a kind of honour | `id`, `name`, `short`, `kind`, `fellow`, `tier` |
| `topics` | a research topic | `id`, `name` |
| `collaborations` | the co-authorship of two people | `id`, `people`, `papers`, `first_year`, `last_year` |

Rules:
- References use `id`. A relation with attributes of its own is an array of objects, e.g. each item of `people.honors` is `{id, year, note}` and each item of `postings.people` is `{id, role}`; a plain list of ids is an array of strings, e.g. `people.institutions`.
- A field with no value is left out, never written as `null`.
- Closed sets (posting status, role, institution kind) are enums in the schema; their display names live in the page's interface text.
- Research topics are a table, not an enum: people and postings reference them through `topics`, and adding a topic means adding one line. A point's topics are the person's topics plus those of their postings.

People and postings are kept apart:
- A **posting** is an actual job announcement, with status `open`, `rolling`, `group` (a group- or institute-level call), `unverified` or `closed`. A posting without a named PI hangs only on its institution and group.
- A **supervisor lead** is a judgement about a person: no public posting, but worth contacting. It is stored in the person's `lead`, with status `potential` or `inactive` (retired or departed).
- A point's status is the most active status among the person's postings, in the order open, rolling, group, unverified, closed; without postings it is the lead's status.
- A point is placed at the first institution in the person's `institutions` that has coordinates.

## 4. Two languages

- Text that needs translating is always a `Text` object: `{zh, en, mt}`. At least one of `zh` and `en` is present; `mt` lists the languages that were machine translated. During the migration each text went to `zh` if it contained Chinese characters and to `en` otherwise.
- Names are not translated: `name.en` is the Latin spelling and is required; `name.zh` is a Chinese name and `name.native` the name in the person's own script (e.g. Japanese kanji, Korean hangul), both optional.
- `aliases` collect short names and alternative names in any language, for search only.
- Countries are stored as ISO 3166-1 codes; the browser's `Intl.DisplayNames` gives their names in the current language.
- When a text lacks the current language, the page shows the other language. Chinese shown in the English interface is marked "ZH"; English shown in the Chinese interface is not marked, because titles and lab names are often written in English in Chinese text too. Machine-translated text is marked "MT".

## 5. Photos

- Photos are at `media/people/<person id>.jpg`, as 320×320 square portraits that `merge_inbox.py` crops from the downloaded originals.
- `people.photo` records the file, the page it came from, the credit and the licence. Without a photo the page draws the person's initials.
- `check` confirms that the file named in `photo.file` exists.

## 6. Honour levels

- `honors.tier`: 3 for a national academy of sciences or engineering (FRS, FREng, Leopoldina, …); 2 for a major international society Fellow (ACM, IEEE, AAAI, AAAS) and for transnational or regional academies (Academia Europaea, HKAEng); 1 for other society Fellows and named chairs.
- `honors.fellow` marks whether the title itself is a Fellow; the Fellow switch filters by it.
- A person's display level comes from the sum of their tiers, in five levels: a sum of 0, 1, 2, 3–4, and 5 or more. The thresholds are in the page code and can be tuned to the look of the map.

## 7. Deadlines

- `deadline` is present only when the source gives a date: `date` (YYYY-MM-DD), `time` (HH:MM, optional), `tz` (IANA time zone, optional) and `kind` (`hard`, `priority` for priority review, `review_start` for the start of review).
- Wording without a date ("until filled", "no fixed deadline", "not announced") goes into `deadline_text`.
- "Starting 2026-12-15 or later" goes into `start_from`; it is not a deadline.

## 8. Files

```
pi/
  index.html          the map page
  assets/             page scripts, styles, the world map and third-party libraries
  data/               the tables
  media/people/       portraits
  schema/             the structure of the tables
  scripts/            check.py (validation), format.py (table format), merge_inbox.py (merging collected results), collaborations.py (co-authorship)
  docs/               this document
```

- Each table file is a JSON array with one record per line, sorted by `id`, so that a diff shows whole records; `format.py` writes this format and `check.py` reports a file that departs from it.
- The look of the page follows the design rules of aegis-bench-site: its tokens, line icons, pill controls, glass popovers and the ∞ gradient edge.

## Appendix: migration of the original four files

| Original | Destination |
|---|---|
| the 88 posting rows of `records.json` | `postings` |
| the 92 supervisor-lead rows of `records.json` | the `lead` of each person |
| rows of `records.json` naming several people | split into several people; "导师未公开" (PI not named) and "Agentic AI 实验室" create no person |
| rows of `records.json` naming several institutions | split into several institutions; "NUS × Imperial" is the two institutions of one posting |
| the `honor` text of `records.json` | split at "；", matched against `honors`, with year and note kept apart |
| `geography.json` | the institutions' `coordinates`, `location_note` and `website`; for a combined entry, the coordinates go to the institution its note names |
| `schools.json` | the institutions' `qs_cs`; ranks of member institutions listed in a combined entry's note are recorded on each |
| `labs.json` | `groups`, deduplicated by URL |

The originals are in `legacy/` and are to be deleted once checked. The tables have since gained collected data and the migration script has been removed, so the migration cannot be run again.
