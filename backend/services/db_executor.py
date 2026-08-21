import time
import logging
from services.adapters.firestore_adapter import FirestoreAdapter

logger = logging.getLogger(__name__)

class DBQueryExecutor:
    @staticmethod
    def execute_read_only_query(sql_query: str, max_rows: int = 500, adapter=None) -> dict:
        """
        Executes a validated read-only SQL query against the database adapter.
        Defaults to FirestoreAdapter to preserve full backward compatibility.
        """
        if adapter is None:
            adapter = FirestoreAdapter()
            
        return adapter.execute_query(sql_query, max_rows=max_rows)

