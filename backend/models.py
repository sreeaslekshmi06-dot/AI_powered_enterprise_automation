from flask_sqlalchemy import SQLAlchemy
from datetime import datetime
import json

db = SQLAlchemy()


# ─── Company Model ─────────────────────────────────────────────────────────────
class Company(db.Model):
    __tablename__ = 'companies'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(150), unique=True, nullable=False)
    domain = db.Column(db.String(100))  # e.g. "acme.com" for Google OAuth domain matching
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    users = db.relationship('User', backref='company', lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "domain": self.domain,
            "created_at": self.created_at.isoformat()
        }


# ─── User Model ────────────────────────────────────────────────────────────────
class User(db.Model):
    __tablename__ = 'users'

    id = db.Column(db.Integer, primary_key=True)
    # Identity
    first_name = db.Column(db.String(80), nullable=False, default="")
    last_name = db.Column(db.String(80), nullable=False, default="")
    email = db.Column(db.String(150), unique=True, nullable=False)
    username = db.Column(db.String(80), unique=True, nullable=True)  # kept for backward compat
    password_hash = db.Column(db.String(200), nullable=True)  # nullable for OAuth users
    # Company & Role
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id'), nullable=True)
    role = db.Column(db.String(20), nullable=False, default='employee')  # 'admin', 'manager', 'employee'
    # Status & Timestamps
    is_active = db.Column(db.Boolean, default=True)
    last_login = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    # OAuth & Firebase
    google_id = db.Column(db.String(150), unique=True, nullable=True)
    firebase_uid = db.Column(db.String(128), unique=True, nullable=True, index=True)
    auth_provider = db.Column(db.String(30), default='local')  # 'local', 'google', 'firebase'
    # Password reset
    reset_token = db.Column(db.String(200), nullable=True)
    reset_token_expires = db.Column(db.DateTime, nullable=True)
    otp_code = db.Column(db.String(200), nullable=True)  # SHA-256 hashed 6-digit code
    otp_expires = db.Column(db.DateTime, nullable=True)

    def display_name(self):
        if self.first_name or self.last_name:
            return f"{self.first_name} {self.last_name}".strip()
        return self.username or self.email.split('@')[0]

    def to_dict(self):
        return {
            "id": self.id,
            "firebase_uid": self.firebase_uid,
            "first_name": self.first_name,
            "last_name": self.last_name,
            "display_name": self.display_name(),
            "email": self.email,
            "username": self.username or self.email,
            "role": self.role,
            "company_id": self.company_id,
            "company_name": self.company.name if self.company else None,
            "is_active": self.is_active,
            "last_login": self.last_login.isoformat() if self.last_login else None,
            "created_at": self.created_at.isoformat(),
            "auth_provider": self.auth_provider
        }


# ─── User Permissions Model ─────────────────────────────────────────────────────
class UserPermission(db.Model):
    __tablename__ = 'user_permissions'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), unique=True, nullable=False)
    # Per-collection access
    can_access_products = db.Column(db.Boolean, default=True)
    can_access_sales = db.Column(db.Boolean, default=True)
    can_access_customers = db.Column(db.Boolean, default=False)
    can_access_revenue = db.Column(db.Boolean, default=True)
    can_access_stock = db.Column(db.Boolean, default=True)
    can_access_regions = db.Column(db.Boolean, default=True)
    can_access_reports = db.Column(db.Boolean, default=False)
    can_access_analytics = db.Column(db.Boolean, default=False)
    can_export_data = db.Column(db.Boolean, default=False)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship('User', backref=db.backref('permissions', uselist=False))

    def to_dict(self):
        return {
            "user_id": self.user_id,
            "can_access_products": self.can_access_products,
            "can_access_sales": self.can_access_sales,
            "can_access_customers": self.can_access_customers,
            "can_access_revenue": self.can_access_revenue,
            "can_access_stock": self.can_access_stock,
            "can_access_regions": self.can_access_regions,
            "can_access_reports": self.can_access_reports,
            "can_access_analytics": self.can_access_analytics,
            "can_export_data": self.can_export_data,
        }


# ─── Query History ─────────────────────────────────────────────────────────────
class QueryHistory(db.Model):
    __tablename__ = 'query_history'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id'), nullable=True)
    natural_query = db.Column(db.Text, nullable=False)
    generated_sql = db.Column(db.Text, nullable=False)
    status = db.Column(db.String(20), nullable=False)
    chart_type = db.Column(db.String(50))
    explanation = db.Column(db.Text)
    execution_time_ms = db.Column(db.Float)
    results_count = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship('User', backref=db.backref('queries', lazy=True))

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "natural_query": self.natural_query,
            "generated_sql": self.generated_sql,
            "status": self.status,
            "chart_type": self.chart_type,
            "explanation": self.explanation,
            "execution_time_ms": self.execution_time_ms,
            "results_count": self.results_count or 0,
            "created_at": self.created_at.isoformat()
        }


# ─── Conversation & Chat ────────────────────────────────────────────────────────
class Conversation(db.Model):
    __tablename__ = 'conversations'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    title = db.Column(db.String(200), nullable=False, default="New Conversation")
    is_pinned = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = db.relationship('User', backref=db.backref('conversations', lazy=True, cascade="all, delete-orphan"))
    messages = db.relationship('ChatMessage', backref='conversation', lazy=True,
                                cascade="all, delete-orphan", order_by="ChatMessage.timestamp.asc()")

    def to_dict(self, include_messages=False):
        last_msg = ChatMessage.query.filter_by(conversation_id=self.id).order_by(ChatMessage.timestamp.desc()).first()
        res = {
            "id": self.id,
            "user_id": self.user_id,
            "title": self.title,
            "is_pinned": self.is_pinned,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
            "messages_count": len(self.messages),
            "last_summary": last_msg.text[:60] + "..." if last_msg else "Empty session"
        }
        if include_messages:
            res["messages"] = [m.to_dict() for m in self.messages]
        return res


class ChatMessage(db.Model):
    __tablename__ = 'chat_messages'

    id = db.Column(db.Integer, primary_key=True)
    conversation_id = db.Column(db.Integer, db.ForeignKey('conversations.id'), nullable=False)
    sender = db.Column(db.String(10), nullable=False)
    text = db.Column(db.Text, nullable=False)
    sql = db.Column(db.Text)
    explanation = db.Column(db.Text)
    chart_type = db.Column(db.String(50))
    columns_json = db.Column(db.Text)
    data_json = db.Column(db.Text)
    insights_json = db.Column(db.Text)
    metrics_json = db.Column(db.Text)
    is_error = db.Column(db.Boolean, default=False)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            "id": str(self.id),
            "conversation_id": self.conversation_id,
            "sender": self.sender,
            "text": self.text,
            "sql": self.sql,
            "explanation": self.explanation,
            "chart_type": self.chart_type,
            "columns": json.loads(self.columns_json) if self.columns_json else [],
            "data": json.loads(self.data_json) if self.data_json else [],
            "insights": json.loads(self.insights_json) if self.insights_json else [],
            "metrics": json.loads(self.metrics_json) if self.metrics_json else {},
            "is_error": self.is_error,
            "timestamp": self.timestamp.isoformat()
        }


# ─── Product / Customer / Sale (core business tables) ─────────────────────────
class Product(db.Model):
    __tablename__ = 'products'

    product_id = db.Column(db.Integer, primary_key=True)
    product_name = db.Column(db.String(150), nullable=False)
    category = db.Column(db.String(80), nullable=False)
    price = db.Column(db.Float, nullable=False)
    stock = db.Column(db.Integer, nullable=False)

    def to_dict(self):
        return {"product_id": self.product_id, "product_name": self.product_name,
                "category": self.category, "price": self.price, "stock": self.stock}


class Customer(db.Model):
    __tablename__ = 'customers'

    customer_id = db.Column(db.Integer, primary_key=True)
    customer_name = db.Column(db.String(150), nullable=False)
    segment = db.Column(db.String(50), nullable=False)
    join_date = db.Column(db.Date, nullable=False)

    def to_dict(self):
        return {"customer_id": self.customer_id, "customer_name": self.customer_name,
                "segment": self.segment, "join_date": self.join_date.isoformat()}


class Sale(db.Model):
    __tablename__ = 'sales'

    sale_id = db.Column(db.Integer, primary_key=True)
    product_id = db.Column(db.Integer, db.ForeignKey('products.product_id'), nullable=False)
    customer_id = db.Column(db.Integer, db.ForeignKey('customers.customer_id'), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    quantity = db.Column(db.Integer, nullable=False)
    region = db.Column(db.String(50), nullable=False)
    sale_date = db.Column(db.Date, nullable=False)

    product = db.relationship('Product', backref=db.backref('sales', lazy=True))
    customer = db.relationship('Customer', backref=db.backref('sales', lazy=True))

    def to_dict(self):
        return {"sale_id": self.sale_id, "product_id": self.product_id, "customer_id": self.customer_id,
                "amount": self.amount, "quantity": self.quantity, "region": self.region,
                "sale_date": self.sale_date.isoformat()}


# ─── Saved Queries ─────────────────────────────────────────────────────────────
class SavedQuery(db.Model):
    __tablename__ = 'saved_queries'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=False)
    title = db.Column(db.String(150), nullable=False)
    natural_query = db.Column(db.Text, nullable=False)
    is_pinned = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship('User', backref=db.backref('saved_queries', lazy=True))

    def to_dict(self):
        return {"id": self.id, "user_id": self.user_id, "title": self.title,
                "natural_query": self.natural_query, "is_pinned": self.is_pinned,
                "created_at": self.created_at.isoformat()}


# ─── Audit Log ─────────────────────────────────────────────────────────────────
class AuditLog(db.Model):
    __tablename__ = 'audit_logs'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    username = db.Column(db.String(150), nullable=False)
    action = db.Column(db.String(100), nullable=False)
    details = db.Column(db.Text)
    ip_address = db.Column(db.String(50))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    user = db.relationship('User', backref=db.backref('audit_logs', lazy=True))

    def to_dict(self):
        return {"id": self.id, "user_id": self.user_id, "username": self.username,
                "action": self.action, "details": self.details,
                "ip_address": self.ip_address, "created_at": self.created_at.isoformat()}


# ─── Secure Secret Encryption Helpers ──────────────────────────────────────────
import base64
import os
import hashlib

def _get_encryption_key():
    secret = os.getenv('JWT_SECRET', 'inquireai-default-secure-enterprise-key-32b!')
    return hashlib.sha256(secret.encode('utf-8')).digest()

def _xor_crypt(data_bytes: bytes, key_bytes: bytes) -> bytes:
    """Pure-Python symmetric keystream cipher fallback."""
    out = bytearray(len(data_bytes))
    for i in range(len(data_bytes)):
        k = key_bytes[i % len(key_bytes)] ^ ((i * 31) & 0xFF)
        out[i] = data_bytes[i] ^ k
    return bytes(out)

def encrypt_secret(plain_text: str) -> str:
    if not plain_text:
        return ""
    try:
        try:
            from cryptography.hazmat.primitives.ciphers.aead import AESGCM
            key = _get_encryption_key()
            aesgcm = AESGCM(key)
            nonce = os.urandom(12)
            ct = aesgcm.encrypt(nonce, plain_text.encode('utf-8'), None)
            return "gcm:" + base64.b64encode(nonce + ct).decode('utf-8')
        except Exception:
            key = _get_encryption_key()
            ct = _xor_crypt(plain_text.encode('utf-8'), key)
            return "xor:" + base64.b64encode(ct).decode('utf-8')
    except Exception:
        return ""

def decrypt_secret(cipher_text: str) -> str:
    if not cipher_text:
        return ""
    try:
        if cipher_text.startswith("gcm:"):
            from cryptography.hazmat.primitives.ciphers.aead import AESGCM
            raw = base64.b64decode(cipher_text[4:].encode('utf-8'))
            nonce = raw[:12]
            ct = raw[12:]
            key = _get_encryption_key()
            aesgcm = AESGCM(key)
            return aesgcm.decrypt(nonce, ct, None).decode('utf-8')
        elif cipher_text.startswith("xor:"):
            raw = base64.b64decode(cipher_text[4:].encode('utf-8'))
            key = _get_encryption_key()
            return _xor_crypt(raw, key).decode('utf-8')
        else:
            # Legacy raw b64
            try:
                from cryptography.hazmat.primitives.ciphers.aead import AESGCM
                raw = base64.b64decode(cipher_text.encode('utf-8'))
                nonce = raw[:12]
                ct = raw[12:]
                key = _get_encryption_key()
                aesgcm = AESGCM(key)
                return aesgcm.decrypt(nonce, ct, None).decode('utf-8')
            except Exception:
                raw = base64.b64decode(cipher_text.encode('utf-8'))
                key = _get_encryption_key()
                return _xor_crypt(raw, key).decode('utf-8')
    except Exception:
        return ""


# ─── Company Database Connection Model ─────────────────────────────────────────
class CompanyDatabase(db.Model):
    __tablename__ = 'company_databases'

    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey('companies.id'), unique=True, nullable=False)
    db_type = db.Column(db.String(50), nullable=False, default='firebase')  # 'firebase', 'mysql', 'postgresql', 'sqlserver', 'oracle', 'sqlite'
    connection_name = db.Column(db.String(150), nullable=False, default="Company Production Database")
    host = db.Column(db.String(200), nullable=True)
    port = db.Column(db.Integer, nullable=True)
    database_name = db.Column(db.String(150), nullable=True)
    username = db.Column(db.String(150), nullable=True)
    password_encrypted = db.Column(db.Text, nullable=True)
    ssl_enabled = db.Column(db.Boolean, default=False)
    ssl_config_json = db.Column(db.Text, nullable=True)
    is_active = db.Column(db.Boolean, default=True)
    last_tested_at = db.Column(db.DateTime, nullable=True)
    last_status = db.Column(db.String(50), default='not_configured')  # 'connected', 'failed', 'not_configured'
    last_error = db.Column(db.Text, nullable=True)
    cached_schema_json = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    company = db.relationship('Company', backref=db.backref('database_config', uselist=False))

    def set_password(self, raw_password: str):
        if raw_password:
            self.password_encrypted = encrypt_secret(raw_password)

    def get_password(self) -> str:
        if self.password_encrypted:
            return decrypt_secret(self.password_encrypted)
        return ""

    def to_dict(self, include_sensitive=False):
        res = {
            "id": self.id,
            "company_id": self.company_id,
            "company_name": self.company.name if self.company else None,
            "db_type": self.db_type,
            "connection_name": self.connection_name,
            "host": self.host,
            "port": self.port,
            "database_name": self.database_name,
            "username": self.username,
            "has_password": bool(self.password_encrypted),
            "ssl_enabled": self.ssl_enabled,
            "is_active": self.is_active,
            "last_tested_at": self.last_tested_at.isoformat() if self.last_tested_at else None,
            "last_status": self.last_status,
            "last_error": self.last_error,
            "schema_summary": json.loads(self.cached_schema_json) if self.cached_schema_json else None,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat()
        }
        if include_sensitive:
            res["password"] = self.get_password()
        return res
