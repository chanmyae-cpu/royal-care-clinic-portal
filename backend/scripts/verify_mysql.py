from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import db as db_mod


def main() -> int:
    db_mod.init_db()
    print(f"Active DB Engine : {db_mod.ACTIVE_DB_ENGINE}")
    print(f"Status           : {db_mod.MYSQL_STATUS_MESSAGE}")
    if db_mod.ACTIVE_DB_ENGINE != "mysql":
        print("\nTo connect your local MySQL 8.0 server:")
        print("  Option 1 (Guided): Run `.\\scripts\\connect_mysql.ps1` in backend/")
        print("  Option 2 (Manual): Set MYSQL_PASSWORD in backend/.env and re-run `python scripts/verify_mysql.py`")
        return 1

    tables = [
        "users",
        "doctors",
        "specialties",
        "clinic_settings",
        "appointments",
        "notifications",
    ]
    with db_mod.get_connection() as db:
        for table in tables:
            row = db.fetchone(f"SELECT COUNT(*) AS cnt FROM {table}")
            print(f"MySQL {table:<16}: {row['cnt'] if row else 0} rows")
    print("\nMySQL 8.0 verification succeeded cleanly.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
