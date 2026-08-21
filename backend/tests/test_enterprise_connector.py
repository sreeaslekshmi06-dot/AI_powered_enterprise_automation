import os
import sys
import unittest
import json

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from models import db, Company, User, CompanyDatabase
from services.adapters.adapter_factory import create_adapter, get_adapter_for_company
from services.adapters.firestore_adapter import FirestoreAdapter
from services.adapters.sqlite_company_adapter import SQLiteCompanyAdapter
from services.agent import NL2SQLAgent
from services.sql_validator import SQLSecurityValidator, SQLValidationError


class TestEnterpriseDatabaseConnector(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.app.config['TESTING'] = True
        cls.app_context = cls.app.app_context()
        cls.app_context.push()
        db.create_all()

        # Seed or get test company "ABC Retail"
        company = Company.query.filter_by(name="ABC Retail Test Corp").first()
        if not company:
            company = Company(name="ABC Retail Test Corp", domain="abcretail.com")
            db.session.add(company)
            db.session.commit()
        cls.company_id = company.id

        # Configure ABC Retail company database
        conn_config = CompanyDatabase.query.filter_by(company_id=cls.company_id).first()
        if not conn_config:
            conn_config = CompanyDatabase(company_id=cls.company_id)
            db.session.add(conn_config)

        conn_config.db_type = 'sqlite'
        conn_config.connection_name = 'ABC Retail Production'
        conn_config.database_name = 'abc_retail.db'
        conn_config.host = 'localhost'
        conn_config.is_active = True
        conn_config.last_status = 'connected'
        db.session.commit()

    @classmethod
    def tearDownClass(cls):
        cls.app_context.pop()

    def test_01_firestore_adapter_default(self):
        """Verify default FirestoreAdapter operates smoothly without breaking existing features."""
        adapter = FirestoreAdapter()
        test_res = adapter.test_connection()
        self.assertTrue(test_res["success"], "Firestore default adapter test failed")

        schema = adapter.get_schema()
        self.assertIn("products", schema["tables"])
        self.assertIn("customers", schema["tables"])
        self.assertIn("sales", schema["tables"])

        query_res = adapter.execute_query("SELECT product_name, price FROM products LIMIT 3")
        self.assertTrue(query_res["success"])
        self.assertGreater(len(query_res["data"]), 0)

    def test_02_sqlite_company_adapter_connection_and_schema(self):
        """Verify dedicated SQLite company adapter connects to ABC Retail DB and discovers schema."""
        adapter = SQLiteCompanyAdapter({
            "db_type": "sqlite",
            "database_name": "abc_retail.db",
            "connection_name": "ABC Retail Production"
        })
        test_res = adapter.test_connection()
        self.assertTrue(test_res["success"], f"ABC Retail connection test failed: {test_res.get('message')}")

        schema = adapter.get_schema()
        self.assertIn("products", schema["tables"])
        self.assertIn("sales", schema["tables"])
        self.assertIn("inventory", schema["tables"])
        self.assertIn("regions", schema["tables"])
        self.assertIn("customers", schema["tables"])

    def test_03_natural_language_top_selling_products(self):
        """Verify agent translates 'top 5 selling products this month' and runs against ABC Retail DB."""
        agent = NL2SQLAgent()
        res = agent.run(
            "Show the top 5 selling products this month",
            user_role="manager",
            company_id=self.company_id
        )
        self.assertTrue(res["success"], f"NL query failed: {res.get('error')}")
        self.assertIsNotNone(res["sql"])
        self.assertIn("sales", res["sql"].lower())
        self.assertGreater(len(res["data"]), 0)
        self.assertIn("product_name", res["columns"])
        self.assertIn("total_sales", res["columns"])
        self.assertGreater(len(res["insights"]), 0)

    def test_04_natural_language_low_stock_inventory(self):
        """Verify agent handles inventory table queries on ABC Retail database."""
        agent = NL2SQLAgent()
        res = agent.run(
            "Which products in inventory are below reorder level?",
            user_role="manager",
            company_id=self.company_id
        )
        self.assertTrue(res["success"], f"Inventory query failed: {res.get('error')}")
        self.assertIn("inventory", res["sql"].lower())
        self.assertGreater(len(res["data"]), 0)

    def test_05_permission_blocking_for_employee(self):
        """Verify fine-grained permission enforcement blocks unauthorized employee table access."""
        restricted_perms = {
            "can_access_products": True,
            "can_access_customers": False,
            "can_access_sales": False
        }
        # Attempt to validate query referencing customers
        with self.assertRaises(SQLValidationError) as ctx:
            SQLSecurityValidator.validate_query(
                "SELECT customer_name, segment FROM customers",
                user_role="employee",
                user_permissions=restricted_perms
            )
        self.assertIn("permission to access customer data", str(ctx.exception))

    def test_06_sql_injection_and_write_operation_blocking(self):
        """Verify AST security validator prevents DROP, DELETE, UPDATE, and comments."""
        dangerous_queries = [
            "DROP TABLE products",
            "DELETE FROM sales WHERE sale_id = 1",
            "UPDATE products SET price = 0",
            "SELECT * FROM products; DROP TABLE customers;",
            "SELECT * FROM products -- malicious comment"
        ]
        for q in dangerous_queries:
            with self.assertRaises(SQLValidationError):
                SQLSecurityValidator.validate_query(q, user_role="admin")

    def test_07_unavailable_database_error_handling_no_mock_fallback(self):
        """Verify that when a configured company DB is unavailable, it returns honest error with zero mock data."""
        bad_adapter = SQLiteCompanyAdapter({
            "db_type": "sqlite",
            "database_name": "non_existent_company_database.db"
        })
        res = bad_adapter.execute_query("SELECT * FROM products")
        self.assertFalse(res["success"])
        self.assertEqual(res["data"], [])
        self.assertIn("unavailable", res["error"].lower())

    def test_08_live_analytics_reports_and_stock_alerts(self):
        """Verify analytics, reports, and stock alerts compute from live company DB (ABC Retail)."""
        from routes.query import get_live_company_dataset
        # Create a mock user object with company_id
        class MockUser:
            id = 1
            role = "manager"
            company_id = self.company_id
            permissions = None

        mock_user = MockUser()
        dataset = get_live_company_dataset(mock_user)

        self.assertEqual(dataset["db_type"], "sqlite")
        self.assertGreater(len(dataset["products"]), 0)
        self.assertGreater(len(dataset["sales"]), 0)
        self.assertGreater(len(dataset["customers"]), 0)

        # Check that stock is read dynamically
        low_stock = [p for p in dataset["products"] if int(p.get("stock", 0)) <= int(p.get("reorder_level", 20))]
        self.assertGreater(len(low_stock), 0)


if __name__ == '__main__':
    unittest.main()

