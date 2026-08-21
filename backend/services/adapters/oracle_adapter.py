import time
import datetime
import logging
from typing import Dict, Any, List
from services.adapters.base_adapter import DatabaseAdapter

logger = logging.getLogger(__name__)


class OracleAdapter(DatabaseAdapter):
    """
    Enterprise Database Adapter for Oracle Database.
    Supports Oracle SQL dialect and dynamic data dictionary reflection (USER_TABLES, ALL_TAB_COLUMNS).
    """

    def _get_connection(self):
        try:
            import oracledb
            host = self.config.get("host") or "localhost"
            port = int(self.config.get("port") or 1521)
            service_name = self.config.get("database_name") or "ORCL"
            user = self.config.get("username") or "system"
            password = self.config.get("password") or ""

            dsn = f"{host}:{port}/{service_name}"
            return oracledb.connect(user=user, password=password, dsn=dsn)
        except ImportError:
            try:
                import cx_Oracle
                host = self.config.get("host") or "localhost"
                port = int(self.config.get("port") or 1521)
                service_name = self.config.get("database_name") or "ORCL"
                user = self.config.get("username") or "system"
                password = self.config.get("password") or ""
                dsn = cx_Oracle.makedsn(host, port, service_name=service_name)
                return cx_Oracle.connect(user=user, password=password, dsn=dsn)
            except Exception as e:
                raise RuntimeError(f"Oracle driver (oracledb / cx_Oracle) not installed: {e}")

    def test_connection(self) -> Dict[str, Any]:
        start = time.perf_counter()
        try:
            conn = self._get_connection()
            cursor = conn.cursor()
            cursor.execute("SELECT banner FROM v$version WHERE ROWNUM = 1")
            row = cursor.fetchone()
            version_str = str(row[0]) if row else "Oracle Database"
            conn.close()
            latency = round((time.perf_counter() - start) * 1000, 2)
            return {
                "success": True,
                "message": f"Successfully connected to Oracle Database ({version_str[:35]}...)",
                "latency_ms": latency,
                "details": {
                    "host": self.config.get("host"),
                    "port": self.config.get("port", 1521),
                    "database": self.config.get("database_name"),
                    "version": version_str
                }
            }
        except Exception as e:
            logger.error(f"Oracle connection test failed: {e}")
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

            cursor.execute("SELECT table_name FROM user_tables ORDER BY table_name")
            tables = cursor.fetchall()

            schema_dict = {}
            for t in tables:
                t_name = str(t[0])
                cursor.execute(f"""
                    SELECT column_name, data_type, nullable 
                    FROM user_tab_columns 
                    WHERE table_name = '{t_name}'
                    ORDER BY column_id
                """)
                cols = cursor.fetchall()

                columns_list = []
                for c in cols:
                    c_name, c_type, is_null = str(c[0]), str(c[1]), str(c[2])
                    columns_list.append({
                        "name": c_name.lower(),
                        "type": c_type.upper(),
                        "key": "",
                        "description": f"{c_type} {'(Nullable)' if is_null == 'Y' else '(Required)'}"
                    })

                schema_dict[t_name.lower()] = {
                    "description": f"Oracle enterprise table '{t_name}' with {len(columns_list)} columns.",
                    "columns": columns_list
                }

            conn.close()
            return {
                "tables": schema_dict,
                "discovered_at": datetime.datetime.utcnow().isoformat()
            }
        except Exception as e:
            logger.error(f"Oracle schema discovery failed: {e}")
            raise RuntimeError(f"Failed to inspect Oracle database schema: {str(e)}")

    def execute_query(self, sql_query: str, max_rows: int = 500) -> Dict[str, Any]:
        start = time.perf_counter()
        try:
            conn = self._get_connection()
            cursor = conn.cursor()
            clean_sql = sql_query.strip().rstrip(';')

            cursor.execute(clean_sql)
            columns = [desc[0].lower() for desc in cursor.description] if cursor.description else []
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
            logger.error(f"Oracle query execution failed: {e}")
            latency = round((time.perf_counter() - start) * 1000, 2)
            return {
                "success": False,
                "columns": [],
                "data": [],
                "execution_time_ms": latency,
                "rows_returned": 0,
                "error": f"Oracle Error: {str(e)}"
            }
