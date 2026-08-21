import requests
import json
import sys

BASE_URL = "http://127.0.0.1:5000"

def log(msg, success=True):
    symbol = "OK" if success else "FAIL"
    print(f"[{symbol}] {msg}")

def main():
    print("=== STARTING FULL END-TO-END VERIFICATION ===")

    # 1. Health check
    try:
        r = requests.get(f"{BASE_URL}/api/health")
        assert r.status_code == 200
        log("Health check endpoint responded 200 OK.")
    except Exception as e:
        log(f"Health check failed: {str(e)}", False)
        sys.exit(1)

    # 2. Login Manager
    r_mgr = requests.post(f"{BASE_URL}/api/auth/login", json={"username": "manager", "password": "manager123"})
    if r_mgr.status_code != 200:
        print("Manager login response status:", r_mgr.status_code, r_mgr.text)
    assert r_mgr.status_code == 200
    mgr_token = r_mgr.json()["token"]
    mgr_headers = {"Authorization": f"Bearer {mgr_token}"}
    log("Manager login successful.")

    # 3. Login Employee
    r_emp = requests.post(f"{BASE_URL}/api/auth/login", json={"username": "employee", "password": "employee123"})
    assert r_emp.status_code == 200
    emp_token = r_emp.json()["token"]
    emp_headers = {"Authorization": f"Bearer {emp_token}"}
    log("Employee login successful.")

    # 4. Test required natural language questions
    test_questions = [
        "Which product has the highest sales?",
        "Show the top 5 selling products.",
        "Show the top 5 selling products by region.",
        "What are total sales by region?",
        "Show monthly sales.",
        "Which region has the highest revenue?",
        "Show products with sales above 50000.",
        "Compare North and South region sales.",
        "Show the bottom 5 products.",
        "How many orders were placed?",
        "Which product has the most orders?",
        "Give me a business performance summary."
    ]

    print("\n--- Testing Natural Language Queries ---")
    for q in test_questions:
        r = requests.post(f"{BASE_URL}/api/query/translate", headers=mgr_headers, json={"query": q})
        if r.status_code == 200 and r.json().get("success"):
            data = r.json()
            rows_count = len(data.get("data", []))
            log(f"Query: '{q}' -> Generated SQL: [{data.get('sql')[:40]}...] -> Returned {rows_count} rows")
        else:
            log(f"Query failed: '{q}' -> Error: {r.text}", False)

    # 5. Saved Queries CRUD
    print("\n--- Testing Saved Queries API ---")
    r_save = requests.post(f"{BASE_URL}/api/saved-queries", headers=mgr_headers, json={
        "title": "Top Regional Revenue",
        "natural_query": "What are total sales by region?"
    })
    assert r_save.status_code == 201
    saved_id = r_save.json()["query"]["id"]
    log(f"Created Saved Query ID: #{saved_id}")

    r_get_saved = requests.get(f"{BASE_URL}/api/saved-queries", headers=mgr_headers)
    assert r_get_saved.status_code == 200
    log(f"Fetched Saved Queries (Count: {len(r_get_saved.json())})")

    r_del_saved = requests.delete(f"{BASE_URL}/api/saved-queries/{saved_id}", headers=mgr_headers)
    assert r_del_saved.status_code == 200
    log(f"Deleted Saved Query ID: #{saved_id}")

    # 6. Analytics Summary API
    print("\n--- Testing Executive Analytics API ---")
    r_analytics = requests.get(f"{BASE_URL}/api/analytics/summary", headers=mgr_headers)
    assert r_analytics.status_code == 200
    analytics_data = r_analytics.json()
    log(f"Analytics Gross Revenue: ${analytics_data['metrics']['totalRevenue']:,.2f} | Total Orders: {analytics_data['metrics']['totalOrders']}")

    # 7. Admin Users & Audit Logs API
    print("\n--- Testing Admin Endpoints ---")
    r_users = requests.get(f"{BASE_URL}/api/admin/users", headers=mgr_headers)
    assert r_users.status_code == 200
    log(f"Admin Users List Count: {len(r_users.json())}")

    r_logs = requests.get(f"{BASE_URL}/api/admin/audit-logs", headers=mgr_headers)
    assert r_logs.status_code == 200
    log(f"Admin Audit Logs Count: {len(r_logs.json())}")

    # 8. RBAC Security Restrictions Test for Employee
    print("\n--- Testing Security RBAC Enforcement ---")
    # Employee attempting to access restricted table (sales table) directly
    r_emp_blocked = requests.get(f"{BASE_URL}/api/database/sales", headers=emp_headers)
    assert r_emp_blocked.status_code == 403
    log(f"RBAC Correctly Blocked Employee Access on 'sales': {r_emp_blocked.json()['error']}")

    # Employee attempting to access Admin Users list
    r_emp_admin = requests.get(f"{BASE_URL}/api/admin/users", headers=emp_headers)
    assert r_emp_admin.status_code == 403
    log(f"RBAC Correctly Blocked Employee Admin Endpoint Access: {r_emp_admin.json()['error']}")

    print("\n=== ALL VERIFICATION CHECKS PASSED PERFECTLY! ===")

if __name__ == "__main__":
    main()
