from __future__ import annotations

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import db as db_mod


def main() -> int:
    db_mod.init_db()
    print(f"Active DB Engine : {db_mod.ACTIVE_DB_ENGINE}")
    print(f"Status           : {db_mod.MYSQL_STATUS_MESSAGE}")
    if db_mod.ACTIVE_DB_ENGINE != "mysql":
        print("\nTo connect MySQL 8.0:")
        print("  1. Open backend/.env")
        print("  2. Set MYSQL_PASSWORD=<your local MySQL root password>")
        print("  3. Run this script again or restart uvicorn")
        return 1
    with db_mod.get_connection() as db:
        row = db.fetchone("SELECT COUNT(*) AS cnt FROM appointments")
        print(f"MySQL Appointments Rows: {row['cnt'] if row else 0}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
