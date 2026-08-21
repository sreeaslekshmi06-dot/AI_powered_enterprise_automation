import os
import time
import sqlite3
import datetime
import logging
from typing import Dict, Any, List
from services.adapters.base_adapter import DatabaseAdapter

logger = logging.getLogger(__name__)


class SQLiteCompanyAdapter(DatabaseAdapter):
    """
    Standalone Dedicated Company Database Adapter.
    Connects to a real, isolated SQLite file on the backend for dedicated company instances,
    test databases, and presentation demonstrations (e.g. 'ABC Retail').
    """

    def _get_db_path(self) -> str:
        db_file = self.config.get("database_name") or self.config.get("host") or "abc_retail.db"
        if not db_file.endswith(".db") and not db_file.endswith(".sqlite"):
            db_file = f"{db_file}.db"

        # Check in backend/data/companies/ directory
        base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data", "companies"))
        os.makedirs(base_dir, exist_ok=True)
        return os.path.join(base_dir, os.path.basename(db_file))

    def test_connection(self) -> Dict[str, Any]:
        start = time.perf_counter()
        try:
            db_path = self._get_db_path()
            if not os.path.exists(db_path):
                # If it doesn't exist yet, we can create or check
                return {
                    "success": False,
                    "message": f"Company database file not found at '{os.path.basename(db_path)}'.",
                    "latency_ms": round((time.perf_counter() - start) * 1000, 2),
                    "details": {"path": db_path}
                }

            conn = sqlite3.connect(db_path, timeout=10)
            cursor = conn.cursor()
            cursor.execute("SELECT sqlite_version();")
            version_str = cursor.fetchone()[0]
            cursor.execute("SELECT count(*) FROM sqlite_master WHERE type='table';")
            table_count = cursor.fetchone()[0]
            conn.close()

            latency = round((time.perf_counter() - start) * 1000, 2)
            return {
                "success": True,
                "message": f"Successfully connected to Company Database ({table_count} tables found, SQLite v{version_str})",
                "latency_ms": latency,
                "details": {
                    "database_file": os.path.basename(db_path),
                    "table_count": table_count,
                    "version": version_str
                }
            }
        except Exception as e:
            logger.error(f"SQLite company connection test failed: {e}")
            latency = round((time.perf_counter() - start) * 1000, 2)
            return {
                "success": False,
                "message": f"Database connection failed: {str(e)}",
                "latency_ms": latency,
                "details": {"error": str(e)}
            }

    def get_schema(self) -> Dict[str, Any]:
        try:
            db_path = self._get_db_path()
            if not os.path.exists(db_path):
                raise RuntimeError(f"Company database file does not exist: {os.path.basename(db_path)}")

            conn = sqlite3.connect(db_path, timeout=10)
            cursor = conn.cursor()

            cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';")
            tables = [row[0] for row in cursor.fetchall()]

            schema_dict = {}
            for t_name in tables:
                cursor.execute(f"PRAGMA table_info('{t_name}');")
                columns_info = cursor.fetchall()
                # (cid, name, type, notnull, dflt_value, pk)

                columns_list = []
                for col in columns_info:
                    c_name, c_type, not_null, pk = col[1], col[2], col[3], col[5]
                    columns_list.append({
                        "name": c_name,
                        "type": c_type.upper() if c_type else "TEXT",
                        "key": "PRIMARY KEY" if pk == 1 else "",
                        "description": f"{c_type or 'TEXT'} {'(Required)' if not_null else '(Optional)'}"
                    })

                schema_dict[t_name] = {
                    "description": f"Company database table '{t_name}' with {len(columns_list)} columns.",
                    "columns": columns_list
                }

            conn.close()
            return {
                "tables": schema_dict,
                "discovered_at": datetime.datetime.utcnow().isoformat()
            }
        except Exception as e:
            logger.error(f"SQLite company schema discovery failed: {e}")
            raise RuntimeError(f"Failed to inspect company database schema: {str(e)}")

    def execute_query(self, sql_query: str, max_rows: int = 500) -> Dict[str, Any]:
        start = time.perf_counter()
        try:
            db_path = self._get_db_path()
            if not os.path.exists(db_path):
                return {
                    "success": False,
                    "columns": [],
                    "data": [],
                    "execution_time_ms": round((time.perf_counter() - start) * 1000, 2),
                    "rows_returned": 0,
                    "error": "Company database is currently unavailable."
                }

            conn = sqlite3.connect(db_path, timeout=10)
            cursor = conn.cursor()
            clean_sql = sql_query.strip().rstrip(';')

            cursor.execute(clean_sql)
            columns = [desc[0] for desc in cursor.description] if cursor.description else []
            rows = cursor.fetchmany(max_rows)

            data = []
            for row in rows:
                data.append(dict(zip(columns, row)))

            conn.close()
            latency = round((time.perf_counter() - start) * 1000, 2)
            return {
                "success": True,
                "columns": columns,
                "data": data,
                "execution_time_ms": latency,
                "rows_returned": len(data),
                "error": None
            }
        except Exception as e:
            logger.error(f"SQLite company query execution failed: {e}")
            latency = round((time.perf_counter() - start) * 1000, 2)
            return {
                "success": False,
                "columns": [],
                "data": [],
                "execution_time_ms": latency,
                "rows_returned": 0,
                "error": f"Database Execution Error: {str(e)}"
            }
