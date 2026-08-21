import os
import sys
import pytest
import datetime

# Adjust path to import from backend
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from models import db, User, UserPermission, Conversation, ChatMessage, QueryHistory, SavedQuery
from routes.auth import _encode_jwt_token


@pytest.fixture
def client():
    app = create_app()
    app.config['TESTING'] = True
    app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///:memory:'
    app.config['SECRET_KEY'] = 'test-secret-key-firebase-123'
    
    with app.app_context():
        db.create_all()
        # Seed test admin and regular users
        admin = User(
            first_name="Admin",
            last_name="User",
            email="admin@test.com",
            username="admin_test",
            role="admin",
            firebase_uid="firebase_uid_admin_123"
        )
        db.session.add(admin)

        user_a = User(
            first_name="Alice",
            last_name="Smith",
            email="alice@company.com",
            username="alice",
            role="employee",
            firebase_uid="firebase_uid_alice_456"
        )
        db.session.add(user_a)

        user_b = User(
            first_name="Bob",
            last_name="Jones",
            email="bob@company.com",
            username="bob",
            role="employee",
            firebase_uid="firebase_uid_bob_789"
        )
        db.session.add(user_b)
        db.session.commit()

        # Seed private conversations for Alice and Bob
        conv_a = Conversation(user_id=user_a.id, title="Alice's Private Chat")
        db.session.add(conv_a)
        db.session.flush()
        msg_a = ChatMessage(conversation_id=conv_a.id, sender="user", text="Confidential Sales Query for Alice")
        db.session.add(msg_a)

        conv_b = Conversation(user_id=user_b.id, title="Bob's Private Chat")
        db.session.add(conv_b)
        db.session.flush()
        msg_b = ChatMessage(conversation_id=conv_b.id, sender="user", text="Bob's Personal Strategy")
        db.session.add(msg_b)

        db.session.commit()

        yield app.test_client()

        db.session.remove()
        db.drop_all()


def test_firebase_login_and_user_synchronization(client):
    """Verifies that Firebase Authenticated user syncs into InquireAI database."""
    res = client.post('/api/auth/firebase-login', json={
        'uid': 'firebase_uid_new_user_999',
        'email': 'charlie@enterprise.com',
        'first_name': 'Charlie',
        'last_name': 'Brown',
        'role': 'manager',
        'company': 'Brown Enterprises'
    })
    assert res.status_code == 200
    data = res.get_json()
    assert data['success'] is True
    assert 'token' in data
    assert data['user']['email'] == 'charlie@enterprise.com'
    assert data['user']['role'] == 'manager'
    assert data['firebase_uid'] == 'firebase_uid_new_user_999'


def test_user_data_isolation_by_firebase_identity(client):
    """Verifies that User A cannot see User B's conversations or query history."""
    # 1. Login as Alice
    res_a = client.post('/api/auth/firebase-login', json={
        'uid': 'firebase_uid_alice_456',
        'email': 'alice@company.com'
    })
    assert res_a.status_code == 200
    token_a = res_a.get_json()['token']

    # 2. Login as Bob
    res_b = client.post('/api/auth/firebase-login', json={
        'uid': 'firebase_uid_bob_789',
        'email': 'bob@company.com'
    })
    assert res_b.status_code == 200
    token_b = res_b.get_json()['token']

    # 3. Alice gets conversations -> should only see Alice's chat
    res_conv_a = client.get('/api/chat/conversations', headers={'Authorization': f'Bearer {token_a}'})
    assert res_conv_a.status_code == 200
    convs_a = res_conv_a.get_json().get('conversations', [])
    assert len(convs_a) == 1
    assert convs_a[0]['title'] == "Alice's Private Chat"

    # 4. Bob gets conversations -> should only see Bob's chat
    res_conv_b = client.get('/api/chat/conversations', headers={'Authorization': f'Bearer {token_b}'})
    assert res_conv_b.status_code == 200
    convs_b = res_conv_b.get_json().get('conversations', [])
    assert len(convs_b) == 1
    assert convs_b[0]['title'] == "Bob's Private Chat"


def test_token_required_with_firebase_id_token_claims(client):
    """Verifies token_required validates Firebase ID token payloads directly."""
    # Create mock Firebase ID Token payload
    mock_payload = {
        'iss': 'https://securetoken.google.com/inquire-ai-d58a1',
        'aud': 'inquire-ai-d58a1',
        'auth_time': int(datetime.datetime.utcnow().timestamp()),
        'user_id': 'firebase_uid_alice_456',
        'sub': 'firebase_uid_alice_456',
        'email': 'alice@company.com'
    }
    raw_token = _encode_jwt_token(mock_payload, 'mock-unverified-key')

    # Access protected route with Bearer Firebase ID Token
    res = client.get('/api/chat/conversations', headers={'Authorization': f'Bearer {raw_token}'})
    assert res.status_code == 200
    convs = res.get_json().get('conversations', [])
    assert len(convs) == 1
    assert convs[0]['title'] == "Alice's Private Chat"
