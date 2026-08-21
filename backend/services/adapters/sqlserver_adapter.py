import time
import datetime
import logging
from typing import Dict, Any, List
from services.adapters.base_adapter import DatabaseAdapter

logger = logging.getLogger(__name__)


class SQLServerAdapter(DatabaseAdapter):
    """
    Enterprise Database Adapter for Microsoft SQL Server / Azure SQL.
    Supports T-SQL dialect and information_schema reflection.
    """

    def _get_connection(self):
        # Dynamically import pymssql or pyodbc
        try:
            import pymssql
            host = self.config.get("host") or "localhost"
            port = int(self.config.get("port") or 1433)
            database = self.config.get("database_name") or "master"
            user = self.config.get("username") or "sa"
            password = self.config.get("password") or ""

            return pymssql.connect(
                server=host,
                port=port,
                user=user,
                password=password,
                database=database,
                timeout=10,
                login_timeout=10
            )
        except ImportError:
            try:
                import pyodbc
                host = self.config.get("host") or "localhost"
                port = int(self.config.get("port") or 1433)
                database = self.config.get("database_name") or "master"
                user = self.config.get("username") or "sa"
                password = self.config.get("password") or ""
                driver = "{ODBC Driver 18 for SQL Server}"
                conn_str = f"DRIVER={driver};SERVER={host},{port};DATABASE={database};UID={user};PWD={password};TrustServerCertificate=yes;"
                return pyodbc.connect(conn_str, timeout=10)
            except Exception as e:
                raise RuntimeError(f"SQL Server driver (pymssql / pyodbc) not installed: {e}")

    def test_connection(self) -> Dict[str, Any]:
        start = time.perf_counter()
        try:
            conn = self._get_connection()
            cursor = conn.cursor()
            cursor.execute("SELECT @@VERSION;")
            row = cursor.fetchone()
            version_str = str(row[0]) if row else "Microsoft SQL Server"
            conn.close()
            latency = round((time.perf_counter() - start) * 1000, 2)
            return {
                "success": True,
                "message": f"Successfully connected to Microsoft SQL Server ({version_str[:35]}...)",
                "latency_ms": latency,
                "details": {
                    "host": self.config.get("host"),
                    "port": self.config.get("port", 1433),
                    "database": self.config.get("database_name"),
                    "version": version_str
                }
            }
        except Exception as e:
            logger.error(f"SQL Server connection test failed: {e}")
            latency = round((time.perf_counter() - start) * 1000, 2)
            return {
                "success": False,
                "message": f"Database connection failed: {str(e)}",
                "latency_ms": latency,
                "details": {"error": str(e)}
            }

    def get_schema(self) -> Dict[str, Any]:
        try:
            conn = self._get_connection()
            cursor = conn.cursor()

            cursor.execute("""
                SELECT TABLE_NAME
                FROM INFORMATION_SCHEMA.TABLES
                WHERE TABLE_TYPE = 'BASE TABLE'
                ORDER BY TABLE_NAME;
            """)
            tables = cursor.fetchall()

            schema_dict = {}
            for t in tables:
                t_name = str(t[0])
                cursor.execute(f"""
                    SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE
                    FROM INFORMATION_SCHEMA.COLUMNS
                    WHERE TABLE_NAME = '{t_name}'
                    ORDER BY ORDINAL_POSITION;
                """)
                cols = cursor.fetchall()

                columns_list = []
                for c in cols:
                    c_name, c_type, is_null = str(c[0]), str(c[1]), str(c[2])
                    columns_list.append({
                        "name": c_name,
                        "type": c_type.upper(),
                        "key": "",
                        "description": f"{c_type} {'(Nullable)' if is_null == 'YES' else '(Required)'}"
                    })

                schema_dict[t_name] = {
                    "description": f"SQL Server enterprise table '{t_name}' with {len(columns_list)} columns.",
                    "columns": columns_list
                }

            conn.close()
            return {
                "tables": schema_dict,
                "discovered_at": datetime.datetime.utcnow().isoformat()
            }
        except Exception as e:
            logger.error(f"SQL Server schema discovery failed: {e}")
            raise RuntimeError(f"Failed to inspect SQL Server database schema: {str(e)}")

    def execute_query(self, sql_query: str, max_rows: int = 500) -> Dict[str, Any]:
        start = time.perf_counter()
        try:
            conn = self._get_connection()
            cursor = conn.cursor()
            clean_sql = sql_query.strip().rstrip(';')

            cursor.execute(clean_sql)
            columns = [desc[0] for desc in cursor.description] if cursor.description else []
            rows = cursor.fetchmany(max_rows)

            data = []
            for row in rows:
                row_dict = {}
                for idx, val in enumerate(row):
                    col_name = columns[idx] if idx < len(columns) else f"col_{idx}"
                    if isinstance(val, (datetime.date, datetime.datetime)):
                        row_dict[col_name] = val.isoformat()
                    else:
                        row_dict[col_name] = val
                data.append(row_dict)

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
            logger.error(f"SQL Server query execution failed: {e}")
            latency = round((time.perf_counter() - start) * 1000, 2)
            return {
                "success": False,
                "columns": [],
                "data": [],
                "execution_time_ms": latency,
                "rows_returned": 0,
                "error": f"SQL Server Error: {str(e)}"
            }
