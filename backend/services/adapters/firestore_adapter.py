import time
import sqlite3
import datetime
import logging
from typing import Dict, Any, List
from services.adapters.base_adapter import DatabaseAdapter
from services import firebase_service

logger = logging.getLogger(__name__)


class FirestoreAdapter(DatabaseAdapter):
    """
    Default / Demo Database Adapter.
    Interfaces with Firebase Firestore live collections (and local JSON dataset bridge).
    Guarantees 100% backward compatibility with all existing dashboard, stock alert, and analytics features.
    """

    def __init__(self, config: Dict[str, Any] = None):
        super().__init__(config or {"db_type": "firebase", "connection_name": "InquireAI Default Firestore"})

    def test_connection(self) -> Dict[str, Any]:
        start = time.perf_counter()
        status = firebase_service.get_connection_status()
        latency = round((time.perf_counter() - start) * 1000, 2)
        is_connected = status.get("firebase_connected", False) or status.get("database", {}).get("collections_accessible", False)
        
        return {
            "success": True,  # Firebase with local dataset fallback is always available for demo
            "message": "Firebase Firestore connection active (Default Demo Engine)" if is_connected else "Default Demo Database active (Local Storage)",
            "latency_ms": latency,
            "details": status
        }

    def get_schema(self) -> Dict[str, Any]:
        return {
            "tables": {
                "products": {
                    "description": "Products catalog, categories, unit prices, and warehouse inventory counts.",
                    "columns": [
                        {"name": "product_id", "type": "INTEGER", "key": "PRIMARY KEY", "description": "Unique product ID"},
                        {"name": "product_name", "type": "VARCHAR(150)", "key": "", "description": "Product model name"},
                        {"name": "category", "type": "VARCHAR(80)", "key": "", "description": "Category (Electronics, Furniture, Apparel, Kitchenware)"},
                        {"name": "price", "type": "DOUBLE PRECISION", "key": "", "description": "Unit price"},
                        {"name": "stock", "type": "INTEGER", "key": "", "description": "Current stock units in warehouse"}
                    ]
                },
                "customers": {
                    "description": "Client profiles, market segment classification, and sign-up dates.",
                    "columns": [
                        {"name": "customer_id", "type": "INTEGER", "key": "PRIMARY KEY", "description": "Unique customer ID"},
                        {"name": "customer_name", "type": "VARCHAR(150)", "key": "", "description": "Client full name"},
                        {"name": "segment", "type": "VARCHAR(50)", "key": "", "description": "Market segment (Enterprise, SMB, Consumer)"},
                        {"name": "join_date", "type": "DATE", "key": "", "description": "Client registration date"}
                    ]
                },
                "sales": {
                    "description": "Individual order transactions, line item revenue amounts, and regions.",
                    "columns": [
                        {"name": "sale_id", "type": "INTEGER", "key": "PRIMARY KEY", "description": "Order receipt ID"},
                        {"name": "product_id", "type": "INTEGER", "key": "FOREIGN KEY", "description": "Purchased item ID"},
                        {"name": "customer_id", "type": "INTEGER", "key": "FOREIGN KEY", "description": "Buyer ID"},
                        {"name": "amount", "type": "DOUBLE PRECISION", "key": "", "description": "Gross revenue amount"},
                        {"name": "quantity", "type": "INTEGER", "key": "", "description": "Quantity purchased"},
                        {"name": "region", "type": "VARCHAR(50)", "key": "", "description": "Operating region (North, South, East, West)"},
                        {"name": "sale_date", "type": "DATE", "key": "", "description": "Date of transaction"}
                    ]
                }
            },
            "discovered_at": datetime.datetime.utcnow().isoformat()
        }

    def execute_query(self, sql_query: str, max_rows: int = 500) -> Dict[str, Any]:
        start_time = time.perf_counter()
        conn = None
        try:
            products = firebase_service.get_all("products")
            customers = firebase_service.get_all("customers")
            sales = firebase_service.get_all("sales")

            conn = sqlite3.connect(":memory:")
            cursor = conn.cursor()

            cursor.execute("""
                CREATE TABLE products (
                    product_id INTEGER PRIMARY KEY,
                    product_name TEXT NOT NULL,
                    category TEXT NOT NULL,
                    price REAL NOT NULL,
                    stock INTEGER NOT NULL
                )
            """)
            cursor.execute("""
                CREATE TABLE customers (
                    customer_id INTEGER PRIMARY KEY,
                    customer_name TEXT NOT NULL,
                    segment TEXT NOT NULL,
                    join_date TEXT NOT NULL
                )
            """)
            cursor.execute("""
                CREATE TABLE sales (
                    sale_id INTEGER PRIMARY KEY,
                    product_id INTEGER,
                    customer_id INTEGER,
                    amount REAL NOT NULL,
                    quantity INTEGER NOT NULL,
                    region TEXT NOT NULL,
                    sale_date TEXT NOT NULL,
                    FOREIGN KEY(product_id) REFERENCES products(product_id),
                    FOREIGN KEY(customer_id) REFERENCES customers(customer_id)
                )
            """)

            for item in products:
                cursor.execute(
                    "INSERT INTO products (product_id, product_name, category, price, stock) VALUES (?, ?, ?, ?, ?)",
                    (item.get("product_id"), item.get("product_name"), item.get("category"), item.get("price"), item.get("stock"))
                )
            for item in customers:
                cursor.execute(
                    "INSERT INTO customers (customer_id, customer_name, segment, join_date) VALUES (?, ?, ?, ?)",
                    (item.get("customer_id"), item.get("customer_name"), item.get("segment"), item.get("join_date"))
                )
            for item in sales:
                cursor.execute(
                    "INSERT INTO sales (sale_id, product_id, customer_id, amount, quantity, region, sale_date) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (item.get("sale_id"), item.get("product_id"), item.get("customer_id"), item.get("amount"), item.get("quantity"), item.get("region"), item.get("sale_date"))
                )
            conn.commit()

            clean_sql = sql_query.strip().rstrip(';')
            cursor.execute(clean_sql)

            columns = [desc[0] for desc in cursor.description] if cursor.description else []
            rows = cursor.fetchmany(max_rows)
            data = [dict(zip(columns, row)) for row in rows]

            execution_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return {
                "success": True,
                "columns": columns,
                "data": data,
                "execution_time_ms": execution_time_ms,
                "rows_returned": len(data),
                "error": None
            }
        except Exception as e:
            logger.error(f"FirestoreAdapter query execution failed: {e}")
            execution_time_ms = round((time.perf_counter() - start_time) * 1000, 2)
            return {
                "success": False,
                "columns": [],
                "data": [],
                "execution_time_ms": execution_time_ms,
                "rows_returned": 0,
                "error": f"Database Error: {str(e)}"
            }
        finally:
            if conn:
                conn.close()
