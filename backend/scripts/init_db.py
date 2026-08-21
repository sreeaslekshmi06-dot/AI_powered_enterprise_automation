import os
import sys
import datetime
from urllib.parse import urlparse
import pg8000
import bcrypt

# Adjust path to import models from parent directory
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from models import db, User, Product, Customer, Sale

def bootstrap_postgres_db(db_url):
    """
    Connects to the default PostgreSQL server and creates the target database 
    'nlp_sales_db' if it does not already exist.
    """
    if db_url.startswith("sqlite"):
        print("Using SQLite database. Skipping PostgreSQL bootstrap check.")
        return
        
    # Clean the dialect if it contains +pg8000
    cleaned_url_str = db_url.replace("postgresql+pg8000://", "postgresql://")
    url = urlparse(cleaned_url_str)
    dbname = url.path[1:]  # strip leading slash
    
    # Connection details to default postgres server
    conn_params = {
        "user": url.username or "postgres",
        "password": url.password or "postgres",
        "host": url.hostname or "localhost",
        "port": url.port or 5432,
        "database": "postgres"  # Connect to default postgres DB
    }
    
    print(f"Connecting to database server at {conn_params['host']}:{conn_params['port']} to check if '{dbname}' exists...")
    try:
        conn = pg8000.dbapi.connect(**conn_params)
        conn.autocommit = True
        cursor = conn.cursor()
        
        # Check if DB exists
        cursor.execute(f"SELECT 1 FROM pg_database WHERE datname = '{dbname}'")
        exists = cursor.fetchone()
        
        if not exists:
            print(f"Database '{dbname}' does not exist. Creating database...")
            cursor.execute(f"CREATE DATABASE {dbname}")
            print(f"Database '{dbname}' created successfully.")
        else:
            print(f"Database '{dbname}' already exists.")
            
        cursor.close()
        conn.close()
    except Exception as e:
        print(f"Error bootstrapping PostgreSQL database: {str(e)}")
        print("Continuing database migration check inside application context...")

def seed_database():
    app = create_app()
    with app.app_context():
        print("Clearing and creating database schemas...")
        db.drop_all()
        db.create_all()
        
        print("Seeding users...")
        manager_hash = bcrypt.hashpw("manager123".encode('utf-8'), bcrypt.gensalt(10)).decode('utf-8')
        employee_hash = bcrypt.hashpw("employee123".encode('utf-8'), bcrypt.gensalt(10)).decode('utf-8')
        
        manager = User(username="manager", password_hash=manager_hash, role="manager")
        employee = User(username="employee", password_hash=employee_hash, role="employee")
        db.session.add(manager)
        db.session.add(employee)
        
        print("Seeding products...")
        products = [
            Product(product_id=101, product_name="Pro Laptop 15", category="Electronics", price=1299.99, stock=45),
            Product(product_id=102, product_name="Ultra Tablet 10", category="Electronics", price=599.99, stock=12),
            Product(product_id=103, product_name="Smart Watch S4", category="Electronics", price=249.99, stock=85),
            Product(product_id=104, product_name="Noise Cancel Headphones", category="Electronics", price=199.99, stock=8),
            Product(product_id=105, product_name="Ergonomic Desk Chair", category="Furniture", price=349.99, stock=18),
            Product(product_id=106, product_name="Standing Desk Lite", category="Furniture", price=499.99, stock=22),
            Product(product_id=107, product_name="LED Desk Lamp", category="Furniture", price=49.99, stock=120),
            Product(product_id=108, product_name="Running Shoes Runner+", category="Apparel", price=120.00, stock=65),
            Product(product_id=109, product_name="Waterproof Rain Jacket", category="Apparel", price=85.00, stock=14),
            Product(product_id=110, product_name="Classic Leather Belt", category="Apparel", price=45.00, stock=95),
            Product(product_id=111, product_name="Bamboo Fiber Coffee Mug", category="Kitchenware", price=18.50, stock=240),
            Product(product_id=112, product_name="Cast Iron Skillet", category="Kitchenware", price=65.00, stock=35)
        ]
        db.session.add_all(products)
        
        print("Seeding customers...")
        customers = [
            Customer(customer_id=1, customer_name="Apex Global Solutions", segment="Enterprise", join_date=datetime.date(2024, 1, 15)),
            Customer(customer_id=2, customer_name="Starlight Digital", segment="SMB", join_date=datetime.date(2024, 4, 20)),
            Customer(customer_id=3, customer_name="Sarah Jenkins", segment="Consumer", join_date=datetime.date(2024, 6, 11)),
            Customer(customer_id=4, customer_name="Beacon Enterprises", segment="Enterprise", join_date=datetime.date(2024, 9, 2)),
            Customer(customer_id=5, customer_name="David Miller", segment="Consumer", join_date=datetime.date(2024, 11, 30)),
            Customer(customer_id=6, customer_name="Swift Retail Group", segment="SMB", join_date=datetime.date(2025, 1, 8)),
            Customer(customer_id=7, customer_name="Emma Watson", segment="Consumer", join_date=datetime.date(2025, 2, 14)),
            Customer(customer_id=8, customer_name="Nexus Tech Partners", segment="Enterprise", join_date=datetime.date(2025, 3, 22)),
            Customer(customer_id=9, customer_name="Greenwood Logistics", segment="SMB", join_date=datetime.date(2025, 5, 19)),
            Customer(customer_id=10, customer_name="Liam O'Connor", segment="Consumer", join_date=datetime.date(2025, 7, 4))
        ]
        db.session.add_all(customers)
        
        print("Seeding sales transactions...")
        sales = [
            # 2025 Transactions
            Sale(sale_id=1001, product_id=101, customer_id=1, amount=2599.98, quantity=2, region="North", sale_date=datetime.date(2025, 1, 18)),
            Sale(sale_id=1002, product_id=105, customer_id=2, amount=349.99, quantity=1, region="West", sale_date=datetime.date(2025, 1, 22)),
            Sale(sale_id=1003, product_id=108, customer_id=3, amount=240.00, quantity=2, region="East", sale_date=datetime.date(2025, 2, 5)),
            Sale(sale_id=1004, product_id=102, customer_id=4, amount=2999.95, quantity=5, region="South", sale_date=datetime.date(2025, 2, 14)),
            Sale(sale_id=1005, product_id=111, customer_id=5, amount=74.00, quantity=4, region="North", sale_date=datetime.date(2025, 3, 1)),
            Sale(sale_id=1006, product_id=103, customer_id=6, amount=499.98, quantity=2, region="East", sale_date=datetime.date(2025, 3, 15)),
            Sale(sale_id=1007, product_id=106, customer_id=1, amount=1499.97, quantity=3, region="North", sale_date=datetime.date(2025, 4, 2)),
            Sale(sale_id=1008, product_id=109, customer_id=7, amount=85.00, quantity=1, region="South", sale_date=datetime.date(2025, 4, 18)),
            Sale(sale_id=1009, product_id=101, customer_id=8, amount=6499.95, quantity=5, region="West", sale_date=datetime.date(2025, 5, 10)),
            Sale(sale_id=1010, product_id=112, customer_id=9, amount=130.00, quantity=2, region="East", sale_date=datetime.date(2025, 5, 27)),
            Sale(sale_id=1011, product_id=104, customer_id=3, amount=399.98, quantity=2, region="North", sale_date=datetime.date(2025, 6, 12)),
            Sale(sale_id=1012, product_id=107, customer_id=10, amount=149.97, quantity=3, region="West", sale_date=datetime.date(2025, 7, 8)),
            Sale(sale_id=1013, product_id=105, customer_id=4, amount=1749.95, quantity=5, region="South", sale_date=datetime.date(2025, 7, 21)),
            Sale(sale_id=1014, product_id=108, customer_id=6, amount=360.00, quantity=3, region="East", sale_date=datetime.date(2025, 8, 4)),
            Sale(sale_id=1015, product_id=103, customer_id=1, amount=999.96, quantity=4, region="North", sale_date=datetime.date(2025, 8, 30)),
            Sale(sale_id=1016, product_id=102, customer_id=8, amount=1199.98, quantity=2, region="West", sale_date=datetime.date(2025, 9, 12)),
            Sale(sale_id=1017, product_id=110, customer_id=5, amount=45.00, quantity=1, region="South", sale_date=datetime.date(2025, 10, 5)),
            Sale(sale_id=1018, product_id=106, customer_id=9, amount=999.98, quantity=2, region="East", sale_date=datetime.date(2025, 10, 23)),
            Sale(sale_id=1019, product_id=101, customer_id=2, amount=1299.99, quantity=1, region="West", sale_date=datetime.date(2025, 11, 14)),
            Sale(sale_id=1020, product_id=112, customer_id=7, amount=65.00, quantity=1, region="South", sale_date=datetime.date(2025, 12, 2)),
            Sale(sale_id=1021, product_id=104, customer_id=1, amount=999.95, quantity=5, region="North", sale_date=datetime.date(2025, 12, 19)),
            
            # 2026 Transactions
            Sale(sale_id=1022, product_id=101, customer_id=4, amount=3899.97, quantity=3, region="South", sale_date=datetime.date(2026, 1, 7)),
            Sale(sale_id=1023, product_id=103, customer_id=2, amount=249.99, quantity=1, region="West", sale_date=datetime.date(2026, 1, 15)),
            Sale(sale_id=1024, product_id=108, customer_id=10, amount=240.00, quantity=2, region="North", sale_date=datetime.date(2026, 2, 11)),
            Sale(sale_id=1025, product_id=105, customer_id=8, amount=1049.97, quantity=3, region="West", sale_date=datetime.date(2026, 2, 28)),
            Sale(sale_id=1026, product_id=107, customer_id=3, amount=99.98, quantity=2, region="East", sale_date=datetime.date(2026, 3, 5)),
            Sale(sale_id=1027, product_id=102, customer_id=1, amount=1799.97, quantity=3, region="North", sale_date=datetime.date(2026, 3, 24)),
            Sale(sale_id=1028, product_id=111, customer_id=6, amount=185.00, quantity=10, region="East", sale_date=datetime.date(2026, 4, 12)),
            Sale(sale_id=1029, product_id=109, customer_id=9, amount=255.00, quantity=3, region="West", sale_date=datetime.date(2026, 4, 29)),
            Sale(sale_id=1030, product_id=101, customer_id=8, amount=5199.96, quantity=4, region="West", sale_date=datetime.date(2026, 5, 14)),
            Sale(sale_id=1031, product_id=103, customer_id=5, amount=499.98, quantity=2, region="South", sale_date=datetime.date(2026, 5, 22)),
            Sale(sale_id=1032, product_id=106, customer_id=4, amount=1999.96, quantity=4, region="South", sale_date=datetime.date(2026, 6, 3)),
            Sale(sale_id=1033, product_id=110, customer_id=7, amount=135.00, quantity=3, region="East", sale_date=datetime.date(2026, 6, 18)),
            Sale(sale_id=1034, product_id=104, customer_id=2, amount=599.97, quantity=3, region="North", sale_date=datetime.date(2026, 7, 2)),
            Sale(sale_id=1035, product_id=112, customer_id=1, amount=325.00, quantity=5, region="North", sale_date=datetime.date(2026, 7, 20))
        ]
        db.session.add_all(sales)
        
        db.session.commit()
        print("Database seeded with credentials and sales data successfully.")

if __name__ == '__main__':
    from config import Config
    bootstrap_postgres_db(Config.SQLALCHEMY_DATABASE_URI)
    seed_database()
