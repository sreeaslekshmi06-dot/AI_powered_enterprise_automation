import abc
import time
from typing import Dict, Any, List, Optional


class DatabaseAdapter(abc.ABC):
    """
    Abstract Base Class for Enterprise Company Database Adapters.
    Defines unified interface for connection testing, schema discovery,
    and safe query execution across MySQL, PostgreSQL, SQL Server, Oracle, and Firebase.
    """

    def __init__(self, config: Dict[str, Any]):
        self.config = config
        self.db_type = config.get("db_type", "unknown")
        self.company_id = config.get("company_id")
        self.connection_name = config.get("connection_name", "Enterprise Database")

    @abc.abstractmethod
    def test_connection(self) -> Dict[str, Any]:
        """
        Tests the database connectivity against the live database server.
        Returns:
            {"success": bool, "message": str, "latency_ms": float, "details": dict}
        """
        pass

    @abc.abstractmethod
    def get_schema(self) -> Dict[str, Any]:
        """
        Discovers and retrieves the live database schema (tables, columns, types, keys).
        Returns:
            {
                "tables": {
                    "table_name": {
                        "description": str,
                        "columns": [
                            {"name": "col1", "type": "VARCHAR(100)", "key": "PRIMARY KEY", "description": str}
                        ]
                    }
                },
                "discovered_at": str
            }
        """
        pass

    @abc.abstractmethod
    def execute_query(self, sql_query: str, max_rows: int = 500) -> Dict[str, Any]:
        """
        Executes a validated read-only SQL query against the connected company database.
        Returns:
            {
                "success": bool,
                "columns": List[str],
                "data": List[Dict[str, Any]],
                "execution_time_ms": float,
                "rows_returned": int,
                "error": Optional[str]
            }
        """
        pass

    def close(self):
        """Clean up connection handles or pools."""
        pass
