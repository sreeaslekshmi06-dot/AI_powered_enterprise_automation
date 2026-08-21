import os
import sys
import json
import pytest

# Adjust path to import from parent directory
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from models import db, User
import bcrypt

from config import Config

class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = 'sqlite:///:memory:'

@pytest.fixture
def client():
    app = create_app(TestConfig)
    
    with app.test_client() as client:
        with app.app_context():
            db.create_all()
            # Seed users
            manager_hash = bcrypt.hashpw("manager123".encode('utf-8'), bcrypt.gensalt(10)).decode('utf-8')
            employee_hash = bcrypt.hashpw("employee123".encode('utf-8'), bcrypt.gensalt(10)).decode('utf-8')
            
            manager = User(username="manager", email="manager@example.com", password_hash=manager_hash, role="manager")
            employee = User(username="employee", email="employee@example.com", password_hash=employee_hash, role="employee")
            db.session.add(manager)
            db.session.add(employee)
            db.session.commit()
            
        yield client

def test_database_crud_endpoints_rbac(client):
    # 1. Login to get tokens
    login_res_manager = client.post('/api/auth/login', json={
        'username': 'manager',
        'password': 'manager123'
    })
    assert login_res_manager.status_code == 200
    manager_token = login_res_manager.get_json()['token']
    
    login_res_employee = client.post('/api/auth/login', json={
        'username': 'employee',
        'password': 'employee123'
    })
    assert login_res_employee.status_code == 200
    employee_token = login_res_employee.get_json()['token']
    
    # 2. Test employee permissions:
    # Employees CAN view products
    res = client.get('/api/database/products', headers={'Authorization': f'Bearer {employee_token}'})
    assert res.status_code == 200
    
    # Employees CANNOT view sales
    res = client.get('/api/database/sales', headers={'Authorization': f'Bearer {employee_token}'})
    assert res.status_code == 403
    
    # Employees CANNOT view customers
    res = client.get('/api/database/customers', headers={'Authorization': f'Bearer {employee_token}'})
    assert res.status_code == 403
    
    # 3. Test manager permissions:
    # Managers CAN view all tables
    res = client.get('/api/database/products', headers={'Authorization': f'Bearer {manager_token}'})
    assert res.status_code == 200
    
    res = client.get('/api/database/sales', headers={'Authorization': f'Bearer {manager_token}'})
    assert res.status_code == 200
    
    res = client.get('/api/database/customers', headers={'Authorization': f'Bearer {manager_token}'})
    assert res.status_code == 200
    
    # 4. Test Manager CRUD on Products:
    # Create product
    new_product = {
        'product_id': 120,
        'product_name': 'Test Tablet Keyboard',
        'category': 'Electronics',
        'price': 49.99,
        'stock': 100
    }
    res = client.post('/api/database/products', json=new_product, headers={'Authorization': f'Bearer {manager_token}'})
    assert res.status_code == 201
    
    # Verify product was added
    res = client.get('/api/database/products', headers={'Authorization': f'Bearer {manager_token}'})
    products_list = res.get_json()
    assert any(p['product_id'] == 120 for p in products_list)
    
    # Update product
    update_data = {
        'price': 39.99,
        'stock': 90
    }
    res = client.put('/api/database/products/120', json=update_data, headers={'Authorization': f'Bearer {manager_token}'})
    assert res.status_code == 200
    
    # Delete product
    res = client.delete('/api/database/products/120', headers={'Authorization': f'Bearer {manager_token}'})
    assert res.status_code == 200
    
    # Verify product was deleted
    res = client.get('/api/database/products', headers={'Authorization': f'Bearer {manager_token}'})
    products_list = res.get_json()
    assert not any(p['product_id'] == 120 for p in products_list)
