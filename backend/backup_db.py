import json
import sys
from datetime import date, datetime
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import inspect, text
from database import engine


def _json_serializer(obj):
    if isinstance(obj, (date, datetime)):
        return obj.isoformat()
    raise TypeError(f"Type {type(obj)} not serializable")


def backup_database():
    """
    Export all existing tables and rows from globetrottr_db into
    backend/data/globetrottr_db_backup.json before running migrations.
    """
    inspector = inspect(engine)
    tables = inspector.get_table_names()
    backup_data = {
        "exported_at": datetime.now().isoformat(),
        "tables": {},
    }

    with engine.connect() as conn:
        for table_name in tables:
            rows = conn.execute(text(f"SELECT * FROM {table_name}")).fetchall()
            backup_data["tables"][table_name] = [
                dict(row._mapping) for row in rows
            ]

    output_dir = BACKEND_DIR / "data"
    output_dir.mkdir(parents=True, exist_ok=True)
    backup_path = output_dir / "globetrottr_db_backup.json"

    with open(backup_path, "w", encoding="utf-8") as f:
        json.dump(backup_data, f, indent=2, default=_json_serializer)

    print(f"Database backup saved to: {backup_path}")
    for table_name, table_rows in backup_data["tables"].items():
        print(f"  - {table_name}: {len(table_rows)} rows backed up")


if __name__ == "__main__":
    backup_database()
