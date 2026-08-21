import os
import json
import logging
from typing import Dict, Any, List, Optional
from pathlib import Path

logger = logging.getLogger(__name__)

FIREBASE_AVAILABLE = False
db_firestore = None
firebase_app = None
_firebase_error = None  # Stores initialization error for health reporting

try:
    import firebase_admin
    from firebase_admin import credentials, firestore
    FIREBASE_AVAILABLE = True
except ImportError:
    _firebase_error = "firebase-admin package not installed."
    logger.warning(_firebase_error)

LOCAL_DB_FILE = Path(__file__).parent.parent / "data" / "local_firestore_db.json"

# ─── Project data (mirrors Firestore collections) ───────────────────────────
# This is the authoritative local dataset used when Firebase is not connected.
# It will be uploaded to Firestore via setup_firebase.py when credentials are available.
PROJECT_DATA = {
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


def init_firebase() -> Optional[object]:
    """
    Initializes Firebase Admin SDK. Looks for service account credentials in multiple locations.
    Returns Firestore client if successful, None otherwise.
    """
    global db_firestore, firebase_app, _firebase_error

    if not FIREBASE_AVAILABLE:
        return None

    possible_paths = [
        os.getenv("FIREBASE_CREDENTIALS_PATH"),
        os.getenv("GOOGLE_APPLICATION_CREDENTIALS"),
        str(Path(__file__).parent.parent / "firebase_credentials.json"),
        str(Path(__file__).parent.parent / "serviceAccountKey.json"),
        str(Path(os.getcwd()) / "firebase_credentials.json"),
    ]

    try:
        # Try credential files
        for p in possible_paths:
            if p and os.path.exists(p):
                cred = credentials.Certificate(p)
                if not firebase_admin._apps:
                    firebase_app = firebase_admin.initialize_app(cred)
                else:
                    firebase_app = firebase_admin.get_app()
                db_firestore = firestore.client()
                logger.info(f"Firebase Firestore connected using: {p}")
                _firebase_error = None
                return db_firestore

        # Try env JSON string
        config_json_str = os.getenv("FIREBASE_CONFIG_JSON")
        if config_json_str and len(config_json_str.strip()) > 10:
            config_dict = json.loads(config_json_str)
            cred = credentials.Certificate(config_dict)
            if not firebase_admin._apps:
                firebase_app = firebase_admin.initialize_app(cred)
            else:
                firebase_app = firebase_admin.get_app()
            db_firestore = firestore.client()
            logger.info("Firebase Firestore connected via FIREBASE_CONFIG_JSON env var.")
            _firebase_error = None
            return db_firestore

        # Try Application Default Credentials
        if not firebase_admin._apps:
            firebase_app = firebase_admin.initialize_app()
        else:
            firebase_app = firebase_admin.get_app()
        db_firestore = firestore.client()
        logger.info("Firebase Firestore connected via Application Default Credentials.")
        _firebase_error = None
        return db_firestore

    except Exception as e:
        _firebase_error = str(e)
        logger.warning(f"Firebase not available — using project local dataset. Reason: {e}")
        db_firestore = None
        return None


# Attempt startup initialization
db_firestore = init_firebase()


def get_connection_status() -> Dict[str, Any]:
    """
    Returns sanitized health/debug status of the Firestore connection.
    Safe to expose via API — never exposes credentials or private keys.
    """
    global db_firestore, firebase_app, _firebase_error

    if not db_firestore:
        return {
            "firebase_connected": False,
            "firestore_project": None,
            "collections_accessible": False,
            "data_source": "local_project_dataset",
            "records": {
                "products": len(PROJECT_DATA["products"]),
                "customers": len(PROJECT_DATA["customers"]),
                "sales": len(PROJECT_DATA["sales"]),
            },
            "setup_instructions": "Place firebase_credentials.json in backend/ folder and restart. See backend/scripts/setup_firebase.py",
            "error": _firebase_error
        }

    try:
        project_id = None
        try:
            if firebase_app and hasattr(firebase_app, 'project_id'):
                project_id = firebase_app.project_id
            elif hasattr(db_firestore, 'project'):
                project_id = db_firestore.project
        except Exception:
            pass

        # Test by reading 1 document
        test_accessible = False
        try:
            list(db_firestore.collection("products").limit(1).stream())
            test_accessible = True
        except Exception:
            pass

        return {
            "firebase_connected": True,
            "firestore_project": project_id or "Connected",
            "collections_accessible": test_accessible,
            "data_source": "live_firestore",
            "error": None
        }
    except Exception as e:
        return {
            "firebase_connected": False,
            "firestore_project": None,
            "collections_accessible": False,
            "data_source": "local_project_dataset",
            "error": str(e)
        }


def get_all(collection_name: str) -> List[Dict[str, Any]]:
    """
    Fetches all documents from either:
    1. Live Firestore (if Firebase credentials are configured)
    2. Project local dataset (if Firebase is not connected)
    Never returns empty data silently.
    """
    global db_firestore

    # ─── Live Firestore path ──────────────────────────────────────
    if db_firestore:
        try:
            pkey_name = _get_primary_key_field(collection_name)
            docs = db_firestore.collection(collection_name).stream()
            results = []
            for doc in docs:
                doc_data = doc.to_dict() or {}
                if pkey_name not in doc_data:
                    try:
                        doc_data[pkey_name] = int(doc.id)
                    except ValueError:
                        doc_data[pkey_name] = doc.id
                results.append(doc_data)
            logger.debug(f"Firestore get_all '{collection_name}': {len(results)} records")
            return results
        except Exception as e:
            logger.error(f"Firestore get_all error for '{collection_name}': {e}. Falling back to local dataset.")
            # Fall through to local dataset

    # ─── Local project dataset path ───────────────────────────────
    if collection_name not in PROJECT_DATA:
        logger.warning(f"Unknown collection '{collection_name}' — no local data.")
        return []

    records = PROJECT_DATA[collection_name]
    logger.debug(f"Local dataset get_all '{collection_name}': {len(records)} records")
    return records


def add_record(collection_name: str, record_data: Dict[str, Any]) -> bool:
    """Adds a document. Writes to Firestore if connected, otherwise to local dataset."""
    global db_firestore

    pkey_field = _get_primary_key_field(collection_name)
    pkey_val = record_data.get(pkey_field)
    if not pkey_val:
        raise ValueError(f"Missing primary key field '{pkey_field}'.")

    if db_firestore:
        try:
            db_firestore.collection(collection_name).document(str(pkey_val)).set(record_data)
            return True
        except Exception as e:
            logger.error(f"Firestore add_record error: {e}")
            raise RuntimeError(f"Failed to write to Firestore: {e}")

    # Local dataset write
    col = PROJECT_DATA.setdefault(collection_name, [])
    if any(r.get(pkey_field) == pkey_val for r in col):
        raise ValueError(f"Record with {pkey_field}={pkey_val} already exists.")
    col.append(record_data)
    return True


def update_record(collection_name: str, doc_id: Any, record_data: Dict[str, Any]) -> bool:
    """Updates a document in Firestore or local dataset."""
    global db_firestore

    pkey_field = _get_primary_key_field(collection_name)
    try:
        typed_id = int(doc_id)
    except (ValueError, TypeError):
        typed_id = doc_id

    if db_firestore:
        try:
            db_firestore.collection(collection_name).document(str(doc_id)).update(record_data)
            return True
        except Exception as e:
            logger.error(f"Firestore update_record error: {e}")
            raise RuntimeError(f"Failed to update Firestore record: {e}")

    records = PROJECT_DATA.get(collection_name, [])
    for i, item in enumerate(records):
        if item.get(pkey_field) == typed_id or str(item.get(pkey_field)) == str(doc_id):
            records[i].update(record_data)
            return True
    raise ValueError(f"Record not found with ID {doc_id}")


def delete_record(collection_name: str, doc_id: Any) -> bool:
    """Deletes a document from Firestore or local dataset."""
    global db_firestore

    pkey_field = _get_primary_key_field(collection_name)
    try:
        typed_id = int(doc_id)
    except (ValueError, TypeError):
        typed_id = doc_id

    if db_firestore:
        try:
            db_firestore.collection(collection_name).document(str(doc_id)).delete()
            return True
        except Exception as e:
            logger.error(f"Firestore delete_record error: {e}")
            raise RuntimeError(f"Failed to delete Firestore record: {e}")

    records = PROJECT_DATA.get(collection_name, [])
    filtered = [r for r in records if r.get(pkey_field) != typed_id and str(r.get(pkey_field)) != str(doc_id)]
    if len(filtered) == len(records):
        raise ValueError(f"Record not found with ID {doc_id}")
    PROJECT_DATA[collection_name] = filtered
    return True


def _get_primary_key_field(collection_name: str) -> str:
    """Maps collection name to primary key field identifier."""
    return {"products": "product_id", "customers": "customer_id", "sales": "sale_id"}.get(collection_name, "id")
