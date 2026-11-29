# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=10"]
# ///
# Merges the collected results in inbox/results/*.json into the tables, and turns each collected photo into a square
# portrait in media/people/. Translations are marked as machine translated. Prints what it could not take.
import json
import sys

from PIL import Image, ImageOps

from tables import ROOT, load_schema, read_table, write_table

PORTRAIT_SIZE = 320
MIN_PHOTO_SIDE = 64
# A portrait keeps the face: a tall picture is cut nearer its top than its bottom.
PORTRAIT_TOP_SHARE = 0.2
LINK_KINDS = ("homepage", "scholar", "dblp")

schema = load_schema()
people = {person["id"]: person for person in read_table("people")}
postings = {posting["id"]: posting for posting in read_table("postings")}
topic_ids = {topic["id"] for topic in read_table("topics")}
problems, proposed = [], []


def add_english(text: dict, english: str | None) -> None:
    if english and "en" not in text:
        text["en"] = english
        text["mt"] = sorted({*text.get("mt", []), "en"})


def known_topics(owner: str, chosen: list[str]) -> list[str]:
    unknown = [topic for topic in chosen if topic not in topic_ids]
    if unknown:
        problems.append(f"{owner}: unknown topics {unknown}")
    return [topic for topic in dict.fromkeys(chosen) if topic in topic_ids]


def save_portrait(person_id: str, source_file: str) -> str | None:
    with Image.open(ROOT / source_file) as image:
        picture = ImageOps.exif_transpose(image).convert("RGB")
    width, height = picture.size
    side = min(width, height)
    if side < MIN_PHOTO_SIDE:
        problems.append(f"{person_id}: photo is only {width}x{height}")
        return None
    left = (width - side) // 2
    top = int((height - side) * PORTRAIT_TOP_SHARE)
    portrait = picture.crop((left, top, left + side, top + side)).resize((PORTRAIT_SIZE, PORTRAIT_SIZE), Image.Resampling.LANCZOS)
    target = f"media/people/{person_id}.jpg"
    portrait.save(ROOT / target, "JPEG", quality=84, optimize=True)
    return target


def merge_posting(posting_id: str, found: dict) -> None:
    posting = postings.get(posting_id)
    if posting is None:
        problems.append(f"unknown posting {posting_id}")
        return
    topics = known_topics(posting_id, found.get("topics", []))
    if topics:
        posting["topics"] = topics
    add_english(posting["title"], found.get("title_en"))
    for field in ("note", "deadline_text"):
        if field in posting:
            add_english(posting[field], found.get(f"{field}_en"))


def merge_person(person: dict, found: dict) -> None:
    person_id = person["id"]
    for key, field in (("name_zh", "zh"), ("name_native", "native")):
        if found.get(key):
            person["name"][field] = found[key]
    if "title" in person:
        add_english(person["title"], found.get("title_en"))
    if found.get("summary"):
        person["summary"] = {lang: found["summary"][lang] for lang in ("zh", "en") if found["summary"].get(lang)}
    topics = known_topics(person_id, found.get("topics", []))
    if topics:
        person["topics"] = topics
    proposed.extend(f"{person_id}: {topic.get('zh')} / {topic.get('en')}" for topic in found.get("proposed_topics", []))
    links = person.get("links", {})
    for kind in LINK_KINDS:
        url = found.get("links", {}).get(kind)
        if url and url != links.get("profile"):
            links[kind] = url
    if links:
        person["links"] = links
    ids = person.get("ids", {})
    found_authors = found.get("semantic_scholar")
    if found_authors:
        ids["semantic_scholar"] = list(dict.fromkeys([*ids.get("semantic_scholar", []), *([found_authors] if isinstance(found_authors, str) else found_authors)]))
    if found.get("orcid"):
        ids["orcid"] = found["orcid"]
    if ids:
        person["ids"] = ids
    photo = found.get("photo")
    if photo and photo.get("file") and photo.get("source"):
        portrait = save_portrait(person_id, photo["file"])
        if portrait:
            person["photo"] = {"file": portrait, "source": photo["source"]} | ({"credit": photo["credit"]} if photo.get("credit") else {})
    lead = person.get("lead")
    if lead and found.get("lead"):
        for field in ("label", "note", "deadline_text"):
            if field in lead:
                add_english(lead[field], found["lead"].get(f"{field}_en"))
    for posting_id, posting_found in found.get("postings", {}).items():
        merge_posting(posting_id, posting_found)
    if found.get("notes"):
        problems.append(f"{person_id}: {found['notes']}")


def in_schema_order(record: dict, definition: str) -> dict:
    return {field: record[field] for field in schema["$defs"][definition]["properties"] if field in record}


for result_file in sorted((ROOT / "inbox" / "results").glob("*.json")):
    for found in json.loads(result_file.read_text(encoding="utf-8")):
        if "id" not in found:
            for posting_id, posting_found in found.get("postings", {}).items():
                merge_posting(posting_id, posting_found)
        elif found["id"] in people:
            merge_person(people[found["id"]], found)
        else:
            problems.append(f"{result_file.name}: unknown person {found['id']}")

write_table("people", [in_schema_order(person, "Person") for person in people.values()])
write_table("postings", [in_schema_order(posting, "Posting") for posting in postings.values()])
print("\n".join(["proposed topics:", *proposed, "", "notes and problems:", *problems]), file=sys.stderr)
