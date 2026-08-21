"""
Firebase Setup & Data Upload Script
====================================
This script will:
1. Verify your firebase_credentials.json is in place
2. Connect to your Firestore project
3. Upload all product, customer, and sales data to Firestore
4. Verify the upload by reading it back

BEFORE RUNNING:
- Place your Firebase serviceAccountKey.json in:
  c:\\Users\\DELL\\Desktop\\NLP\\backend\\firebase_credentials.json
"""

import sys
import os
import json

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
sys.stdout.reconfigure(encoding='utf-8')

CRED_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), "firebase_credentials.json")

# ─── STEP 1: Verify credentials ──────────────────────────────────
print("=" * 60)
print("STEP 1: Checking for Firebase credentials")
print("=" * 60)

if not os.path.exists(CRED_PATH):
    print(f"\n❌ ERROR: firebase_credentials.json not found at:")
    print(f"   {CRED_PATH}")
    print()
    print("HOW TO GET YOUR FIREBASE SERVICE ACCOUNT KEY:")
    print()
    print("  1. Go to: https://console.firebase.google.com/")
    print("  2. Select your Firebase project (or create a new one).")
    print("  3. Click the ⚙️ Settings gear icon (top left) → 'Project settings'")
    print("  4. Go to the 'Service accounts' tab")
    print("  5. Click 'Generate new private key'")
    print("  6. Download the JSON file")
    print("  7. Rename it to: firebase_credentials.json")
    print(f"  8. Place it at: {CRED_PATH}")
    print()
    print("  Then run this script again.")
    sys.exit(1)

print(f"✅ Credentials file found: {CRED_PATH}")

# ─── STEP 2: Load credentials & connect ──────────────────────────
print()
print("=" * 60)
print("STEP 2: Connecting to Firebase Firestore")
print("=" * 60)

try:
    import firebase_admin
    from firebase_admin import credentials, firestore

    if not firebase_admin._apps:
        cred = credentials.Certificate(CRED_PATH)
        firebase_admin.initialize_app(cred)
    
    db = firestore.client()
    print(f"✅ Connected to Firestore project: {db.project}")
except Exception as e:
    print(f"❌ Firebase connection failed: {e}")
    sys.exit(1)

# ─── DATA TO UPLOAD ───────────────────────────────────────────────
DATA = {
    "products": [
        {"product_id": 101, "product_name": "Pro Laptop 15",         "category": "Electronics", "price": 1299.99, "stock": 45,  "reorder_level": 50},
        {"product_id": 102, "product_name": "Ultra Tablet 10",        "category": "Electronics", "price": 599.99,  "stock": 12,  "reorder_level": 30},
        {"product_id": 103, "product_name": "Smart Watch S4",         "category": "Electronics", "price": 249.99,  "stock": 85,  "reorder_level": 40},
        {"product_id": 104, "product_name": "Noise Cancel Headphones","category": "Electronics", "price": 199.99,  "stock": 8,   "reorder_level": 25},
        {"product_id": 105, "product_name": "Ergonomic Desk Chair",   "category": "Furniture",   "price": 349.99,  "stock": 18,  "reorder_level": 20},
        {"product_id": 106, "product_name": "Standing Desk Lite",     "category": "Furniture",   "price": 499.99,  "stock": 22,  "reorder_level": 15},
        {"product_id": 107, "product_name": "LED Desk Lamp",          "category": "Furniture",   "price": 49.99,   "stock": 120, "reorder_level": 30},
        {"product_id": 108, "product_name": "Running Shoes Runner+",  "category": "Apparel",     "price": 120.00,  "stock": 65,  "reorder_level": 35},
        {"product_id": 109, "product_name": "Waterproof Rain Jacket", "category": "Apparel",     "price": 85.00,   "stock": 14,  "reorder_level": 20},
        {"product_id": 110, "product_name": "Classic Leather Belt",   "category": "Apparel",     "price": 45.00,   "stock": 95,  "reorder_level": 20},
        {"product_id": 111, "product_name": "Bamboo Fiber Coffee Mug","category": "Kitchenware", "price": 18.50,   "stock": 240, "reorder_level": 50},
        {"product_id": 112, "product_name": "Cast Iron Skillet",      "category": "Kitchenware", "price": 65.00,   "stock": 35,  "reorder_level": 20},
    ],
    "customers": [
        {"customer_id": 1,  "customer_name": "Apex Global Solutions", "segment": "Enterprise", "join_date": "2024-01-15"},
        {"customer_id": 2,  "customer_name": "Starlight Digital",      "segment": "SMB",        "join_date": "2024-04-20"},
        {"customer_id": 3,  "customer_name": "Sarah Jenkins",          "segment": "Consumer",   "join_date": "2024-06-11"},
        {"customer_id": 4,  "customer_name": "Beacon Enterprises",     "segment": "Enterprise", "join_date": "2024-09-02"},
        {"customer_id": 5,  "customer_name": "David Miller",           "segment": "Consumer",   "join_date": "2024-11-30"},
        {"customer_id": 6,  "customer_name": "Swift Retail Group",     "segment": "SMB",        "join_date": "2025-01-08"},
        {"customer_id": 7,  "customer_name": "Emma Watson",            "segment": "Consumer",   "join_date": "2025-02-14"},
        {"customer_id": 8,  "customer_name": "Nexus Tech Partners",    "segment": "Enterprise", "join_date": "2025-03-22"},
        {"customer_id": 9,  "customer_name": "Greenwood Logistics",    "segment": "SMB",        "join_date": "2025-05-19"},
        {"customer_id": 10, "customer_name": "Liam O'Connor",          "segment": "Consumer",   "join_date": "2025-07-04"},
    ],
    "sales": [
        {"sale_id": 1001, "product_id": 101, "customer_id": 1,  "amount": 2599.98, "quantity": 2, "region": "North", "sale_date": "2025-01-18"},
        {"sale_id": 1002, "product_id": 105, "customer_id": 2,  "amount": 349.99,  "quantity": 1, "region": "West",  "sale_date": "2025-01-22"},
        {"sale_id": 1003, "product_id": 108, "customer_id": 3,  "amount": 240.00,  "quantity": 2, "region": "East",  "sale_date": "2025-02-05"},
        {"sale_id": 1004, "product_id": 102, "customer_id": 4,  "amount": 2999.95, "quantity": 5, "region": "South", "sale_date": "2025-02-14"},
        {"sale_id": 1005, "product_id": 111, "customer_id": 5,  "amount": 74.00,   "quantity": 4, "region": "North", "sale_date": "2025-03-01"},
        {"sale_id": 1006, "product_id": 103, "customer_id": 6,  "amount": 499.98,  "quantity": 2, "region": "East",  "sale_date": "2025-03-15"},
        {"sale_id": 1007, "product_id": 106, "customer_id": 1,  "amount": 1499.97, "quantity": 3, "region": "North", "sale_date": "2025-04-02"},
        {"sale_id": 1008, "product_id": 109, "customer_id": 7,  "amount": 85.00,   "quantity": 1, "region": "South", "sale_date": "2025-04-18"},
        {"sale_id": 1009, "product_id": 101, "customer_id": 8,  "amount": 6499.95, "quantity": 5, "region": "West",  "sale_date": "2025-05-10"},
        {"sale_id": 1010, "product_id": 112, "customer_id": 9,  "amount": 130.00,  "quantity": 2, "region": "East",  "sale_date": "2025-05-27"},
        {"sale_id": 1011, "product_id": 104, "customer_id": 3,  "amount": 399.98,  "quantity": 2, "region": "North", "sale_date": "2025-06-12"},
        {"sale_id": 1012, "product_id": 107, "customer_id": 10, "amount": 149.97,  "quantity": 3, "region": "West",  "sale_date": "2025-07-08"},
        {"sale_id": 1013, "product_id": 105, "customer_id": 4,  "amount": 1749.95, "quantity": 5, "region": "South", "sale_date": "2025-07-21"},
        {"sale_id": 1014, "product_id": 108, "customer_id": 6,  "amount": 360.00,  "quantity": 3, "region": "East",  "sale_date": "2025-08-04"},
        {"sale_id": 1015, "product_id": 103, "customer_id": 1,  "amount": 999.96,  "quantity": 4, "region": "North", "sale_date": "2025-08-30"},
        {"sale_id": 1016, "product_id": 102, "customer_id": 8,  "amount": 1199.98, "quantity": 2, "region": "West",  "sale_date": "2025-09-12"},
        {"sale_id": 1017, "product_id": 110, "customer_id": 5,  "amount": 45.00,   "quantity": 1, "region": "South", "sale_date": "2025-10-05"},
        {"sale_id": 1018, "product_id": 106, "customer_id": 9,  "amount": 999.98,  "quantity": 2, "region": "East",  "sale_date": "2025-10-23"},
        {"sale_id": 1019, "product_id": 101, "customer_id": 2,  "amount": 1299.99, "quantity": 1, "region": "West",  "sale_date": "2025-11-14"},
        {"sale_id": 1020, "product_id": 112, "customer_id": 7,  "amount": 65.00,   "quantity": 1, "region": "South", "sale_date": "2025-12-02"},
        {"sale_id": 1021, "product_id": 104, "customer_id": 1,  "amount": 999.95,  "quantity": 5, "region": "North", "sale_date": "2025-12-19"},
        {"sale_id": 1022, "product_id": 101, "customer_id": 4,  "amount": 3899.97, "quantity": 3, "region": "South", "sale_date": "2026-01-07"},
        {"sale_id": 1023, "product_id": 103, "customer_id": 2,  "amount": 249.99,  "quantity": 1, "region": "West",  "sale_date": "2026-01-15"},
        {"sale_id": 1024, "product_id": 108, "customer_id": 10, "amount": 240.00,  "quantity": 2, "region": "North", "sale_date": "2026-02-11"},
        {"sale_id": 1025, "product_id": 105, "customer_id": 8,  "amount": 1049.97, "quantity": 3, "region": "West",  "sale_date": "2026-02-28"},
        {"sale_id": 1026, "product_id": 107, "customer_id": 3,  "amount": 99.98,   "quantity": 2, "region": "East",  "sale_date": "2026-03-05"},
        {"sale_id": 1027, "product_id": 102, "customer_id": 1,  "amount": 1799.97, "quantity": 3, "region": "North", "sale_date": "2026-03-24"},
        {"sale_id": 1028, "product_id": 111, "customer_id": 6,  "amount": 185.00,  "quantity": 10,"region": "East",  "sale_date": "2026-04-12"},
        {"sale_id": 1029, "product_id": 109, "customer_id": 9,  "amount": 255.00,  "quantity": 3, "region": "West",  "sale_date": "2026-04-29"},
        {"sale_id": 1030, "product_id": 101, "customer_id": 8,  "amount": 5199.96, "quantity": 4, "region": "West",  "sale_date": "2026-05-14"},
        {"sale_id": 1031, "product_id": 103, "customer_id": 5,  "amount": 499.98,  "quantity": 2, "region": "South", "sale_date": "2026-05-22"},
        {"sale_id": 1032, "product_id": 106, "customer_id": 4,  "amount": 1999.96, "quantity": 4, "region": "South", "sale_date": "2026-06-03"},
        {"sale_id": 1033, "product_id": 110, "customer_id": 7,  "amount": 135.00,  "quantity": 3, "region": "East",  "sale_date": "2026-06-18"},
        {"sale_id": 1034, "product_id": 104, "customer_id": 2,  "amount": 599.97,  "quantity": 3, "region": "North", "sale_date": "2026-07-02"},
        {"sale_id": 1035, "product_id": 112, "customer_id": 1,  "amount": 325.00,  "quantity": 5, "region": "North", "sale_date": "2026-07-20"},
    ]
}

# ─── STEP 3: Upload to Firestore ──────────────────────────────────
print()
print("=" * 60)
print("STEP 3: Uploading data to Firestore")
print("=" * 60)

COLLECTION_KEYS = {
    "products": "product_id",
    "customers": "customer_id",
    "sales": "sale_id",
}

for collection, records in DATA.items():
    pkey = COLLECTION_KEYS[collection]
    print(f"\n  📦 Uploading {len(records)} records to '{collection}'...")
    success = 0
    for rec in records:
        doc_id = str(rec[pkey])
        db.collection(collection).document(doc_id).set(rec)
        success += 1
    print(f"  ✅ {success}/{len(records)} uploaded to '{collection}'")

# ─── STEP 4: Verify upload ────────────────────────────────────────
print()
print("=" * 60)
print("STEP 4: Verifying data in Firestore")
print("=" * 60)

for collection in ["products", "sales", "customers"]:
    docs = list(db.collection(collection).stream())
    print(f"  ✅ '{collection}': {len(docs)} documents found in Firestore")

# ─── STEP 5: Run query verification ──────────────────────────────
print()
print("=" * 60)
print("STEP 5: Verifying highest/lowest queries via live Firestore")
print("=" * 60)

import sqlite3

products = [d.to_dict() for d in db.collection("products").stream()]
customers = [d.to_dict() for d in db.collection("customers").stream()]
sales = [d.to_dict() for d in db.collection("sales").stream()]

conn = sqlite3.connect(":memory:")
cursor = conn.cursor()
cursor.execute("CREATE TABLE products (product_id INTEGER PRIMARY KEY, product_name TEXT, category TEXT, price REAL, stock INTEGER)")
cursor.execute("CREATE TABLE customers (customer_id INTEGER PRIMARY KEY, customer_name TEXT, segment TEXT, join_date TEXT)")
cursor.execute("CREATE TABLE sales (sale_id INTEGER PRIMARY KEY, product_id INTEGER, customer_id INTEGER, amount REAL, quantity INTEGER, region TEXT, sale_date TEXT)")

for p in products: cursor.execute("INSERT INTO products VALUES (?,?,?,?,?)", (p.get("product_id"), p.get("product_name"), p.get("category"), p.get("price"), p.get("stock")))
for c in customers: cursor.execute("INSERT INTO customers VALUES (?,?,?,?)", (c.get("customer_id"), c.get("customer_name"), c.get("segment"), c.get("join_date")))
for s in sales: cursor.execute("INSERT INTO sales VALUES (?,?,?,?,?,?,?)", (s.get("sale_id"), s.get("product_id"), s.get("customer_id"), s.get("amount"), s.get("quantity"), s.get("region"), s.get("sale_date")))
conn.commit()

cursor.execute("SELECT p.product_name, SUM(s.amount) AS total_sales FROM sales s JOIN products p ON s.product_id = p.product_id GROUP BY p.product_name ORDER BY total_sales DESC LIMIT 1")
row = cursor.fetchone()
print(f"\n  🔝 Highest Sales Product: {row[0]} (${row[1]:,.2f})")

cursor.execute("SELECT p.product_name, SUM(s.amount) AS total_sales FROM sales s JOIN products p ON s.product_id = p.product_id GROUP BY p.product_name ORDER BY total_sales ASC LIMIT 1")
row = cursor.fetchone()
print(f"  🔻 Lowest Sales Product: {row[0]} (${row[1]:,.2f})")

conn.close()

print()
print("=" * 60)
print("✅ FIREBASE SETUP COMPLETE!")
print("=" * 60)
print("\nYour data is now live in Firestore.")
print("Restart the backend server to connect with real Firestore data:")
print("  .\\venv\\Scripts\\python backend\\app.py")
