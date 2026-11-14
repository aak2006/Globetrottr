import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import inspect, text
from database import Base, engine
from models.db_models import (
    TripRecord,
    GeneratedOptionRecord,
    TravellerPreferenceRecord,
    TripTravellerRecord,
    NotificationRecord,
    NotificationRecipientRecord
)


def run_migrations():
    """
    Safely migrate existing database schema without deleting user data.
    """
    # Ensure all tables defined in SQLAlchemy metadata exist
    Base.metadata.create_all(bind=engine)

    inspector = inspect(engine)
    dialect = engine.dialect.name

    with engine.begin() as conn:
        # 1. Add missing columns to traveller_preferences
        existing_pref_cols = {
            col["name"] for col in inspector.get_columns("traveller_preferences")
        }

        if "name" not in existing_pref_cols:
            conn.execute(
                text("ALTER TABLE traveller_preferences ADD COLUMN name VARCHAR")
            )
            print("Added column 'name' to traveller_preferences.")

        if "email" not in existing_pref_cols:
            conn.execute(
                text("ALTER TABLE traveller_preferences ADD COLUMN email VARCHAR")
            )
            print("Added column 'email' to traveller_preferences.")

        if "activity_level" not in existing_pref_cols:
            conn.execute(
                text(
                    "ALTER TABLE traveller_preferences "
                    "ADD COLUMN activity_level VARCHAR NOT NULL DEFAULT 'medium'"
                )
            )
            print("Added column 'activity_level' to traveller_preferences.")

        # 2. Ensure generated_options.status has no NULLs
        conn.execute(
            text(
                "UPDATE generated_options SET status = 'pending_approval' "
                "WHERE status IS NULL"
            )
        )

        # 3. Clean up any legacy duplicate (trip_id, style) rows in generated_options
        # before adding the unique constraint, preferring canonical '{trip_id}_{style}' IDs
        rows = conn.execute(
            text(
                "SELECT option_id, trip_id, style, status "
                "FROM generated_options ORDER BY trip_id, style"
            )
        ).fetchall()

        grouped = {}
        for row in rows:
            key = (row.trip_id, row.style)
            grouped.setdefault(key, []).append(row)

        for (trip_id, style), group in grouped.items():
            if len(group) > 1:
                canonical_id = f"{trip_id}_{style}"
                # Keep canonical option_id if present, else keep approved, else first
                keep = next(
                    (r for r in group if r.option_id == canonical_id),
                    next(
                        (r for r in group if r.status == "approved"),
                        group[-1]
                    )
                )
                for r in group:
                    if r.option_id != keep.option_id:
                        conn.execute(
                            text(
                                "DELETE FROM generated_options WHERE option_id = :oid"
                            ),
                            {"oid": r.option_id}
                        )
                        print(
                            f"Removed legacy duplicate option '{r.option_id}' "
                            f"for ({trip_id}, {style}), kept '{keep.option_id}'."
                        )

        # 4. Add unique constraint on generated_options(trip_id, style) if on PostgreSQL
        if dialect == "postgresql":
            existing_uniques = {
                u["name"] for u in inspector.get_unique_constraints("generated_options")
            }
            if "unique_trip_option_style" not in existing_uniques:
                conn.execute(
                    text(
                        "ALTER TABLE generated_options "
                        "ADD CONSTRAINT unique_trip_option_style UNIQUE (trip_id, style)"
                    )
                )
                print("Added unique constraint 'unique_trip_option_style' on generated_options.")

    print("Database migration completed successfully!")


if __name__ == "__main__":
    run_migrations()
