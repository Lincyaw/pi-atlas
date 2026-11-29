# /// script
# requires-python = ">=3.11"
# ///
# Counts the papers each pair of people in data/people.json wrote together, from their Semantic Scholar author ids, and
# writes data/collaborations.json. Each author's papers are cached in .cache/semantic-scholar/; delete a file there to
# fetch it again.
import json
import time
import urllib.error
import urllib.request
from collections import defaultdict

from tables import ROOT, read_table, write_table

BATCH_API = "https://api.semanticscholar.org/graph/v1/author/batch?fields=papers.year,papers.authors"
CACHE_DIR = ROOT / ".cache" / "semantic-scholar"
# The batch endpoint takes many ids at once; small batches keep each response a few megabytes.
BATCH_SIZE = 20
REQUEST_GAP_S = 3
RETRY_WAITS_S = [15, 30, 60, 120, 240, 300]
# A record with more authors than this is a proceedings front matter, a community report or a large consortium paper,
# which says nothing about two people working together.
MAX_AUTHORS = 30


def post_json(url: str, body: dict) -> list:
    request = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "User-Agent": "pi-atlas/1.0"})
    for wait in [*RETRY_WAITS_S, None]:
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            if error.code != 429 or wait is None:
                raise
            time.sleep(wait)
    raise RuntimeError("unreachable")


def cache_papers(authors: list[str]) -> None:
    missing = [author for author in authors if not (CACHE_DIR / f"{author}.json").exists()]
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    for start in range(0, len(missing), BATCH_SIZE):
        chunk = missing[start:start + BATCH_SIZE]
        for author, record in zip(chunk, post_json(BATCH_API, {"ids": chunk}), strict=True):
            if record is None:
                raise SystemExit(f"Semantic Scholar has no author {author}")
            (CACHE_DIR / f"{author}.json").write_text(json.dumps(record["papers"]), encoding="utf-8")
        time.sleep(REQUEST_GAP_S)


def author_papers(author: str) -> list[dict]:
    return json.loads((CACHE_DIR / f"{author}.json").read_text(encoding="utf-8"))


# One person may own several Semantic Scholar profiles; a paper listed under two of them counts once, by its paperId.
person_of_author = {author: person["id"] for person in read_table("people") for author in person.get("ids", {}).get("semantic_scholar", [])}
cache_papers(list(person_of_author))
joint_years = defaultdict(dict)
for author, person in person_of_author.items():
    for paper in author_papers(author):
        if len(paper["authors"]) > MAX_AUTHORS:
            continue
        partners = {person_of_author[a["authorId"]] for a in paper["authors"] if a.get("authorId") in person_of_author} - {person}
        for partner in partners:
            joint_years[tuple(sorted((person, partner)))][paper["paperId"]] = paper.get("year")

collaborations = []
for (first, second), papers in joint_years.items():
    years = [year for year in papers.values() if year]
    if not years:
        continue
    collaborations.append({"id": f"{first}+{second}", "people": [first, second], "papers": len(papers), "first_year": min(years), "last_year": max(years)})
write_table("collaborations", collaborations)
print(f"{len(set(person_of_author.values()))} people with a Semantic Scholar id, {len(collaborations)} pairs who wrote together")
