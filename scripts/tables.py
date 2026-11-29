import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
SCHEMA_PATH = ROOT / "schema" / "tables.schema.json"


def load_schema() -> dict:
    return json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))


def table_names() -> list[str]:
    return list(load_schema()["properties"])


def table_path(name: str) -> Path:
    return DATA_DIR / f"{name}.json"


def serialize_table(records: list[dict]) -> str:
    """One record per line, sorted by id, so that a diff shows whole records."""
    lines = [json.dumps(record, ensure_ascii=False) for record in sorted(records, key=lambda record: record["id"])]
    return "[\n" + ",\n".join(lines) + "\n]\n"


def read_table(name: str) -> list[dict]:
    return json.loads(table_path(name).read_text(encoding="utf-8"))


def write_table(name: str, records: list[dict]) -> None:
    table_path(name).write_text(serialize_table(records), encoding="utf-8")
