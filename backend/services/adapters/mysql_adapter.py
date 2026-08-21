import time
import datetime
import logging
from typing import Dict, Any, List
from services.adapters.base_adapter import DatabaseAdapter

logger = logging.getLogger(__name__)


class MySQLAdapter(DatabaseAdapter):
    """
    Enterprise Database Adapter for MySQL / MariaDB.
    Uses PyMySQL with SSL options and dynamic information_schema reflection.
    """

    def _get_connection(self):
        import pymysql
        import pymysql.cursors

        host = self.config.get("host") or "localhost"
        port = int(self.config.get("port") or 3306)
        database = self.config.get("database_name") or "mysql"
        user = self.config.get("username") or "root"
        password = self.config.get("password") or ""
        ssl_enabled = bool(self.config.get("ssl_enabled", False))

        ssl_config = {"ssl": {}} if ssl_enabled else {}

        conn = pymysql.connect(
            host=host,
            port=port,
            user=user,
            password=password,
            database=database,
            charset='utf8mb4',
            cursorclass=pymysql.cursors.DictCursor,
            connect_timeout=10,
            read_timeout=15,
            **ssl_config
        )
        return conn

    def test_connection(self) -> Dict[str, Any]:
        start = time.perf_counter()
        try:
            conn = self._get_connection()
            with conn.cursor() as cursor:
                cursor.execute("SELECT VERSION() AS ver, DATABASE() AS db;")
                row = cursor.fetchone()
                version_str = row["ver"] if row else "MySQL"
            conn.close()
            latency = round((time.perf_counter() - start) * 1000, 2)
            return {
                "success": True,
                "message": f"Successfully connected to MySQL server (Version {version_str})",
                "latency_ms": latency,
                "details": {
                    "host": self.config.get("host"),
                    "port": self.config.get("port", 3306),
                    "database": self.config.get("database_name"),
                    "version": version_str
                }
            }
        except Exception as e:
            logger.error(f"MySQL connection test failed: {e}")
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
            db_name = self.config.get("database_name") or "mysql"
            
            schema_dict = {}
            with conn.cursor() as cursor:
                cursor.execute("""
                    SELECT TABLE_NAME
                    FROM information_schema.TABLES
                    WHERE TABLE_SCHEMA = %s AND TABLE_TYPE = 'BASE TABLE'
                    ORDER BY TABLE_NAME;
                """, (db_name,))
                tables = cursor.fetchall()
                
                for t in tables:
                    t_name = t["TABLE_NAME"]
                    cursor.execute("""
                        SELECT COLUMN_NAME, DATA_TYPE, COLUMN_KEY, IS_NULLABLE, COLUMN_COMMENT
                        FROM information_schema.COLUMNS
                        WHERE TABLE_SCHEMA = %s AND TABLE_NAME = %s
                        ORDER BY ORDINAL_POSITION;
                    """, (db_name, t_name))
                    cols = cursor.fetchall()
                    
                    columns_list = []
                    for c in cols:
                        is_pk = (c["COLUMN_KEY"] == "PRI")
                        columns_list.append({
                            "name": c["COLUMN_NAME"],
                            "type": c["DATA_TYPE"].upper(),
                            "key": "PRIMARY KEY" if is_pk else "",
                            "description": c.get("COLUMN_COMMENT") or f"{c['DATA_TYPE']} {'(Optional)' if c['IS_NULLABLE'] == 'YES' else '(Required)'}"
                        })
                    
                    schema_dict[t_name] = {
                        "description": f"MySQL enterprise table '{t_name}' with {len(columns_list)} columns.",
                        "columns": columns_list
                    }

            conn.close()
            return {
                "tables": schema_dict,
                "discovered_at": datetime.datetime.utcnow().isoformat()
            }
        except Exception as e:
            logger.error(f"MySQL schema discovery failed: {e}")
            raise RuntimeError(f"Failed to inspect MySQL database schema: {str(e)}")

    def execute_query(self, sql_query: str, max_rows: int = 500) -> Dict[str, Any]:
        start = time.perf_counter()
        try:
            conn = self._get_connection()
            clean_sql = sql_query.strip().rstrip(';')

            if "limit" not in clean_sql.lower():
                clean_sql = f"{clean_sql} LIMIT {max_rows}"

            with conn.cursor() as cursor:
                cursor.execute(clean_sql)
                rows = cursor.fetchmany(max_rows)
                columns = [desc[0] for desc in cursor.description] if cursor.description else []

            # Format data to json primitives
            data = []
            for row in rows:
                row_dict = {}
                for k, v in row.items():
                    if isinstance(v, (datetime.date, datetime.datetime)):
                        row_dict[k] = v.isoformat()
                    else:
                        row_dict[k] = v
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
            logger.error(f"MySQL query execution failed: {e}")
            latency = round((time.perf_counter() - start) * 1000, 2)
            return {
                "success": False,
                "columns": [],
                "data": [],
                "execution_time_ms": latency,
                "rows_returned": 0,
                "error": f"MySQL Error: {str(e)}"
            }
