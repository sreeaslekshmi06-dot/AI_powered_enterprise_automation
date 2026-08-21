import time
import datetime
import logging
from typing import Dict, Any, List
from services.adapters.base_adapter import DatabaseAdapter

logger = logging.getLogger(__name__)


class PostgreSQLAdapter(DatabaseAdapter):
    """
    Enterprise Database Adapter for PostgreSQL.
    Uses pure-Python pg8000 driver with SSL support and dynamic information_schema reflection.
    """

    def _get_connection(self):
        import pg8000.native
        host = self.config.get("host") or "localhost"
        port = int(self.config.get("port") or 5432)
        database = self.config.get("database_name") or "postgres"
        user = self.config.get("username") or "postgres"
        password = self.config.get("password") or ""
        ssl_enabled = bool(self.config.get("ssl_enabled", False))

        ssl_context = True if ssl_enabled else None
        conn = pg8000.native.Connection(
            user=user,
            host=host,
            port=port,
            database=database,
            password=password,
            ssl_context=ssl_context,
            timeout=10
        )
        return conn

    def test_connection(self) -> Dict[str, Any]:
        start = time.perf_counter()
        try:
            conn = self._get_connection()
            # Run simple heartbeat query
            res = conn.run("SELECT version();")
            version_str = res[0][0] if res and len(res) > 0 else "PostgreSQL"
            conn.close()
            latency = round((time.perf_counter() - start) * 1000, 2)
            return {
                "success": True,
                "message": f"Successfully connected to PostgreSQL ({version_str[:35]}...)",
                "latency_ms": latency,
                "details": {
                    "host": self.config.get("host"),
                    "port": self.config.get("port", 5432),
                    "database": self.config.get("database_name"),
                    "version": version_str
                }
            }
        except Exception as e:
            logger.error(f"PostgreSQL connection test failed: {e}")
            latency = round((time.perf_counter() - start) * 1000, 2)
            return {
                "success": False,
                "message": f"Database connection failed: {str(e)}",
                "latency_ms": latency,
                "details": {"error": str(e)}
            }

    def get_schema(self) -> Dict[str, Any]:
        """Discovers tables, columns, primary keys, and types dynamically from information_schema."""
        try:
            conn = self._get_connection()
            
            # Query tables
            tables_query = """
                SELECT table_name 
                FROM information_schema.tables 
                WHERE table_schema = 'public' 
                  AND table_type = 'BASE TABLE'
                ORDER BY table_name;
            """
            table_rows = conn.run(tables_query)
            
            schema_dict = {}
            for t_row in table_rows:
                t_name = t_row[0]
                
                # Query columns for each table
                cols_query = f"""
                    SELECT column_name, data_type, is_nullable, column_default
                    FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = '{t_name}'
                    ORDER BY ordinal_position;
                """
                col_rows = conn.run(cols_query)
                
                # Query primary keys
                pk_query = f"""
                    SELECT kcu.column_name
                    FROM information_schema.table_constraints tc
                    JOIN information_schema.key_column_usage kcu
                      ON tc.constraint_name = kcu.constraint_name
                     AND tc.table_schema = kcu.table_schema
                    WHERE tc.constraint_type = 'PRIMARY KEY'
                      AND tc.table_name = '{t_name}'
                      AND tc.table_schema = 'public';
                """
                pk_rows = conn.run(pk_query)
                pk_set = set(r[0] for r in pk_rows)

                columns_list = []
                for c_row in col_rows:
                    c_name, c_type, is_null, c_def = c_row[0], c_row[1], c_row[2], c_row[3]
                    is_pk = c_name in pk_set
                    columns_list.append({
                        "name": c_name,
                        "type": c_type.upper(),
                        "key": "PRIMARY KEY" if is_pk else "",
                        "description": f"{c_type} {'(Nullable)' if is_null == 'YES' else '(Required)'}"
                    })

                schema_dict[t_name] = {
                    "description": f"PostgreSQL live table '{t_name}' with {len(columns_list)} columns.",
                    "columns": columns_list
                }

            conn.close()
            return {
                "tables": schema_dict,
                "discovered_at": datetime.datetime.utcnow().isoformat()
            }
        except Exception as e:
            logger.error(f"PostgreSQL schema discovery failed: {e}")
            raise RuntimeError(f"Failed to inspect PostgreSQL database schema: {str(e)}")

    def execute_query(self, sql_query: str, max_rows: int = 500) -> Dict[str, Any]:
        start = time.perf_counter()
        try:
            conn = self._get_connection()
            clean_sql = sql_query.strip().rstrip(';')

            # Safety check: enforce limit if not present
            if "limit" not in clean_sql.lower():
                clean_sql = f"{clean_sql} LIMIT {max_rows}"

            # Execute with statement timeout
            conn.run("SET statement_timeout = '15s';")
            result = conn.run(clean_sql)
            
            # Inspect column descriptions from last executed statement
            columns = [col["name"] for col in conn.columns] if hasattr(conn, "columns") and conn.columns else []
            if not columns and result and len(result) > 0:
                columns = [f"col_{i}" for i in range(len(result[0]))]

            # Format data as list of dictionaries with serializable values
            data = []
            for row in result[:max_rows]:
                row_dict = {}
                for idx, val in enumerate(row):
                    col_name = columns[idx] if idx < len(columns) else f"col_{idx}"
                    # convert dates/decimals to serializable primitives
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
            logger.error(f"PostgreSQL query execution failed: {e}")
            latency = round((time.perf_counter() - start) * 1000, 2)
            return {
                "success": False,
                "columns": [],
                "data": [],
                "execution_time_ms": latency,
                "rows_returned": 0,
                "error": f"PostgreSQL Error: {str(e)}"
            }
