import logging
from typing import Dict, Any, Optional
from services.adapters.base_adapter import DatabaseAdapter
from services.adapters.firestore_adapter import FirestoreAdapter
from services.adapters.postgres_adapter import PostgreSQLAdapter
from services.adapters.mysql_adapter import MySQLAdapter
from services.adapters.sqlserver_adapter import SQLServerAdapter
from services.adapters.oracle_adapter import OracleAdapter
from services.adapters.sqlite_company_adapter import SQLiteCompanyAdapter

logger = logging.getLogger(__name__)


def create_adapter(config: Dict[str, Any]) -> DatabaseAdapter:
    """
    Factory method to instantiate the appropriate DatabaseAdapter based on db_type.
    """
    db_type = (config.get("db_type") or "firebase").strip().lower()

    if db_type in ("postgres", "postgresql", "pgsql"):
        return PostgreSQLAdapter(config)
    elif db_type in ("mysql", "mariadb"):
        return MySQLAdapter(config)
    elif db_type in ("sqlserver", "mssql", "azure_sql"):
        return SQLServerAdapter(config)
    elif db_type in ("oracle", "orcl"):
        return OracleAdapter(config)
    elif db_type in ("sqlite", "custom", "test_db", "abc_retail"):
        return SQLiteCompanyAdapter(config)
    else:
        return FirestoreAdapter(config)


def get_adapter_for_company(company_id: Optional[int]) -> DatabaseAdapter:
    """
    Retrieves the active enterprise database adapter configured for the given company_id.
    If no custom connection is saved or if company_id is None, returns the default FirestoreAdapter.
    """
    if not company_id:
        return FirestoreAdapter({"db_type": "firebase", "connection_name": "InquireAI Default Firestore"})

    try:
        from models import CompanyDatabase
        db_config = CompanyDatabase.query.filter_by(company_id=company_id, is_active=True).first()
        if db_config and db_config.db_type != 'firebase':
            # Build decrypted config dictionary
            config = db_config.to_dict(include_sensitive=True)
            return create_adapter(config)
    except Exception as e:
        logger.warning(f"Error fetching CompanyDatabase configuration for company {company_id}: {e}")

    # Fallback to default Firestore
    return FirestoreAdapter({"db_type": "firebase", "connection_name": "InquireAI Default Firestore"})
