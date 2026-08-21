import os
import sys
import pytest

# Adjust path to import services from parent directory
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from services.sql_validator import SQLSecurityValidator, SQLValidationError

def test_semicolon_blocking():
    # Multiple statements should be blocked
    bad_query = "SELECT * FROM products; SELECT * FROM users"
    with pytest.raises(SQLValidationError) as excinfo:
        SQLSecurityValidator.validate_query(bad_query, "manager")
    assert "Multiple statements detected" in str(excinfo.value)

def test_comment_blocking():
    # Comment markers should be blocked to prevent injection bypasses
    query_with_comment = "SELECT * FROM products -- comment here"
    with pytest.raises(SQLValidationError) as excinfo:
        SQLSecurityValidator.validate_query(query_with_comment, "manager")
    assert "comment characters are forbidden" in str(excinfo.value)

def test_write_action_blocking():
    # Insert/Delete/Update/Drop operations must be blocked
    write_queries = [
        "INSERT INTO products (product_name) VALUES ('New Product')",
        "UPDATE products SET price = 10.00 WHERE product_id = 101",
        "DELETE FROM products WHERE product_id = 102",
        "DROP TABLE products",
        "ALTER TABLE products ADD COLUMN brand VARCHAR(50)"
    ]
    for q in write_queries:
        with pytest.raises(SQLValidationError) as excinfo:
            SQLSecurityValidator.validate_query(q, "manager")
        assert "Only SELECT statements are permitted" in str(excinfo.value) or "operation" in str(excinfo.value)

def test_forbidden_functions_blocking():
    # System administrative functions must be blocked
    queries = [
        "SELECT pg_sleep(5)",
        "SELECT pg_read_file('etc/passwd')"
    ]
    for q in queries:
        with pytest.raises(SQLValidationError) as excinfo:
            SQLSecurityValidator.validate_query(q, "manager")
        assert "forbidden" in str(excinfo.value)

def test_employee_rbac_restrictions():
    # Employees can only access 'products'
    valid_employee_query = "SELECT * FROM products WHERE price < 100"
    assert SQLSecurityValidator.validate_query(valid_employee_query, "employee") is True

    # Accessing sales or customers should be blocked
    invalid_employee_queries = [
        "SELECT * FROM sales",
        "SELECT * FROM customers",
        "SELECT p.product_name, s.amount FROM products p JOIN sales s ON p.product_id = s.product_id"
    ]
    for q in invalid_employee_queries:
        with pytest.raises(SQLValidationError) as excinfo:
            SQLSecurityValidator.validate_query(q, "employee")
        assert "Access Denied" in str(excinfo.value)
        assert "employee" in str(excinfo.value)

def test_manager_rbac_restrictions():
    # Managers have access to products, sales, customers
    valid_queries = [
        "SELECT * FROM products",
        "SELECT * FROM sales s JOIN customers c ON s.customer_id = c.customer_id",
        "SELECT SUM(amount) FROM sales"
    ]
    for q in valid_queries:
        assert SQLSecurityValidator.validate_query(q, "manager") is True

    # Accessing administrative tables (users, history) must be blocked
    invalid_queries = [
        "SELECT * FROM users",
        "SELECT * FROM query_history"
    ]
    for q in invalid_queries:
        with pytest.raises(SQLValidationError) as excinfo:
            SQLSecurityValidator.validate_query(q, "manager")
        assert "Access Denied" in str(excinfo.value)
