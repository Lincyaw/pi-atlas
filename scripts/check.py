# /// script
# requires-python = ">=3.11"
# dependencies = ["jsonschema>=4.18"]
# ///
import sys
from collections import Counter

from jsonschema import Draft202012Validator, ValidationError, validators

from tables import ROOT, load_schema, read_table, serialize_table, table_names, table_path

tables = {name: read_table(name) for name in table_names()}
ids = {name: {record["id"] for record in records} for name, records in tables.items()}


def check_reference(validator, table, instance, schema):
    if instance not in ids[table]:
        yield ValidationError(f"{instance!r} is not an id in {table}")


def check_file(validator, required, instance, schema):
    if required and not (ROOT / instance).is_file():
        yield ValidationError(f"{instance!r} does not exist")


TableValidator = validators.extend(Draft202012Validator, {"x-ref": check_reference, "x-file": check_file})

problems = []
for name, records in tables.items():
    path = table_path(name).relative_to(ROOT)
    if path.read_text(encoding="utf-8") != serialize_table(records):
        problems.append(f"{path}: not in table format; run `python3 scripts/format.py`")
    for record_id, count in Counter(record["id"] for record in records).items():
        if count > 1:
            problems.append(f"{path}: id {record_id!r} appears {count} times")

for error in TableValidator(load_schema()).iter_errors(tables):
    table, index, *rest = error.absolute_path
    record_id = tables[table][index].get("id", f"#{index}")
    location = "/".join(str(part) for part in rest)
    problems.append(f"data/{table}.json: {record_id}{'/' + location if location else ''}: {error.message}")

on_map = {member["id"] for posting in tables["postings"] for member in posting.get("people", [])}
for person in tables["people"]:
    if "lead" not in person and person["id"] not in on_map:
        problems.append(f"data/people.json: {person['id']}: has neither a lead nor a posting, so the map cannot give it a status")

print("\n".join(problems) or f"ok: {', '.join(f'{len(records)} {name}' for name, records in tables.items())}")
sys.exit(1 if problems else 0)
