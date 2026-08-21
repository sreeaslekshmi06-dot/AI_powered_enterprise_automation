import datetime
import secrets
import os
import re
import hashlib
import hmac
import json
import base64
import requests
from dotenv import load_dotenv
from flask import Blueprint, request, jsonify, current_app
from functools import wraps
from sqlalchemy import func
from models import db, User, Company, UserPermission, AuditLog
import bcrypt

# Ensure backend/.env is loaded dynamically
load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'), override=True)

auth_bp = Blueprint('auth', __name__)

# ─────────────────────────────────────────────────────────────────
# Robust Standard-Library JWT Helpers (Pure Python RFC 7519)
# ─────────────────────────────────────────────────────────────────

def _b64_url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b'=').decode('utf-8')

def _b64_url_decode(data_str: str) -> bytes:
    rem = len(data_str) % 4
    if rem > 0:
        data_str += '=' * (4 - rem)
    return base64.urlsafe_b64decode(data_str)

def _encode_jwt_token(payload: dict, secret: str) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    h_bytes = _b64_url_encode(json.dumps(header, separators=(',', ':')).encode('utf-8'))
    # Convert datetimes to timestamps if present
    clean_payload = {}
    for k, v in payload.items():
        if isinstance(v, datetime.datetime):
            clean_payload[k] = int(v.timestamp())
        else:
            clean_payload[k] = v
    p_bytes = _b64_url_encode(json.dumps(clean_payload, default=str, separators=(',', ':')).encode('utf-8'))
    signing_input = f"{h_bytes}.{p_bytes}".encode('utf-8')
    sig = hmac.new(secret.encode('utf-8'), signing_input, hashlib.sha256).digest()
    return f"{h_bytes}.{p_bytes}.{_b64_url_encode(sig)}"

def _decode_jwt_token(token: str, secret: str = None, verify: bool = True) -> dict:
    parts = token.strip().split('.')
    if len(parts) != 3:
        raise ValueError("Invalid token structure")
    h_str, p_str, sig_str = parts
    payload = json.loads(_b64_url_decode(p_str).decode('utf-8'))
    if verify and secret:
        signing_input = f"{h_str}.{p_str}".encode('utf-8')
        expected_sig = hmac.new(secret.encode('utf-8'), signing_input, hashlib.sha256).digest()
        actual_sig = _b64_url_decode(sig_str)
        if not hmac.compare_digest(expected_sig, actual_sig):
            raise ValueError("Token signature verification failed")
        if 'exp' in payload:
            exp_ts = payload['exp']
            now_ts = datetime.datetime.now(datetime.timezone.utc).timestamp()
            if isinstance(exp_ts, (int, float)) and now_ts > exp_ts:
                raise ValueError("Session token has expired")
    return payload

def generate_token(user):
    payload = {
        'sub': str(user.id),
        'email': user.email,
        'username': user.username or user.email,
        'role': user.role,
        'company_id': user.company_id,
        'exp': datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=24)
    }
    return _encode_jwt_token(payload, current_app.config['SECRET_KEY'])


def _verify_firebase_token(id_token):
    """Verifies Firebase ID token and returns matching User record."""
    if not id_token:
        return None
    uid = None
    email = None
    try:
        import firebase_admin
        from firebase_admin import auth as fb_auth
        if firebase_admin._apps:
            decoded = fb_auth.verify_id_token(id_token)
            uid = decoded.get('uid')
            email = decoded.get('email')
    except Exception:
        pass

    if not uid:
        try:
            unverified = _decode_jwt_token(id_token, verify=False)
            uid = unverified.get('user_id') or unverified.get('sub')
            email = unverified.get('email')
        except Exception:
            pass

    if uid or email:
        user = None
        if uid:
            user = User.query.filter_by(firebase_uid=uid).first()
        if not user and email:
            user = User.query.filter_by(email=email).first()
            if user and uid and not user.firebase_uid:
                user.firebase_uid = uid
                db.session.commit()
        return user
    return None


def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        if 'Authorization' in request.headers:
            auth_header = request.headers['Authorization']
            if auth_header.startswith('Bearer '):
                token = auth_header.split(' ')[1]

        if not token:
            return jsonify({'error': 'Authentication token is missing.'}), 401

        current_user = None
        try:
            data = _decode_jwt_token(token, current_app.config['SECRET_KEY'], verify=True)
            current_user = User.query.get(int(data['sub']))
        except Exception:
            # Fallback to Firebase ID Token
            current_user = _verify_firebase_token(token)

        if not current_user:
            return jsonify({'error': 'Invalid or expired authentication session.'}), 401
        if not current_user.is_active:
            return jsonify({'error': 'Account is deactivated. Contact your administrator.'}), 403

        return f(current_user, *args, **kwargs)
    return decorated


def role_required(allowed_roles):
    def decorator(f):
        @wraps(f)
        def decorated(current_user, *args, **kwargs):
            if current_user.role not in allowed_roles:
                return jsonify({
                    'error': f'Access Denied. Your role ({current_user.role}) is not authorized for this action.'
                }), 403
            return f(current_user, *args, **kwargs)
        return decorated
    return decorator


def _seed_default_permissions(user):
    """Creates default permissions for a new user."""
    if user.permissions:
        return
    perm = UserPermission(
        user_id=user.id,
        can_access_products=True,
        can_access_sales=True,
        can_access_customers=True,
        can_access_revenue=True,
        can_access_stock=True,
        can_access_regions=True,
        can_access_reports=True,
        can_access_analytics=True,
        can_export_data=True,
    )
    db.session.add(perm)


# ─────────────────────────────────────────────────────────────────
# Public registration (anyone can register)
# ─────────────────────────────────────────────────────────────────

@auth_bp.route('/api/auth/register', methods=['POST'])
def register():
    data = request.get_json() or {}

    first_name = (data.get('first_name') or '').strip()
    last_name = (data.get('last_name') or '').strip()
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''
    confirm_password = data.get('confirm_password') or ''
    company_name = (data.get('company') or '').strip()
    role = (data.get('role') or 'employee').strip().lower()

    # Validation
    if not email or not password:
        return jsonify({'error': 'Email and password are required.'}), 400
    if '@' not in email or '.' not in email:
        return jsonify({'error': 'Please enter a valid email address.'}), 400
    if len(password) < 8:
        return jsonify({'error': 'Password must be at least 8 characters long.'}), 400
    if confirm_password and password != confirm_password:
        return jsonify({'error': 'Passwords do not match.'}), 400
    if role not in ('admin', 'manager', 'employee'):
        role = 'employee'

    # Check duplicate email
    if User.query.filter_by(email=email).first():
        return jsonify({'error': 'An account with this email already exists.'}), 409

    # Get or create company
    company = None
    if company_name:
        company = Company.query.filter_by(name=company_name).first()
        if not company:
            company = Company(name=company_name)
            db.session.add(company)
            db.session.flush()

    password_hash = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt(10)).decode('utf-8')
    username = email.split('@')[0]
    # Make username unique
    base_username = username
    counter = 1
    while User.query.filter_by(username=username).first():
        username = f"{base_username}{counter}"
        counter += 1

    new_user = User(
        first_name=first_name,
        last_name=last_name,
        email=email,
        username=username,
        password_hash=password_hash,
        company_id=company.id if company else None,
        role=role,
        auth_provider='local'
    )
    db.session.add(new_user)
    db.session.flush()
    _seed_default_permissions(new_user)

    db.session.add(AuditLog(
        user_id=new_user.id,
        username=email,
        action="Register",
        details=f"New account registered for '{email}' with role '{role}'.",
        ip_address=request.remote_addr
    ))
    db.session.commit()

    return jsonify({
        'message': 'Account created successfully. You can now sign in.',
        'user': new_user.to_dict()
    }), 201


# ─────────────────────────────────────────────────────────────────
# Login (email or username)
# ─────────────────────────────────────────────────────────────────

@auth_bp.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json() or {}

    # Support both 'email' and legacy 'username' fields
    identifier = (data.get('email') or data.get('username') or '').strip().lower()
    password = data.get('password') or ''

    if not identifier or not password:
        return jsonify({'error': 'Email and password are required.'}), 400

    # Find user by email or username
    user = User.query.filter_by(email=identifier).first()
    if not user:
        user = User.query.filter_by(username=identifier).first()

    # Unified error — never reveal which field is wrong
    if not user or not user.password_hash:
        return jsonify({'error': 'Incorrect email or password.'}), 401

    if not user.is_active:
        return jsonify({'error': 'Account is deactivated. Contact your administrator.'}), 403

    if not bcrypt.checkpw(password.encode('utf-8'), user.password_hash.encode('utf-8')):
        return jsonify({'error': 'Incorrect email or password.'}), 401

    # Update last login
    user.last_login = datetime.datetime.utcnow()

    db.session.add(AuditLog(
        user_id=user.id,
        username=user.email,
        action="Login",
        details=f"Signed in as '{user.role}' from {request.remote_addr}.",
        ip_address=request.remote_addr
    ))
    db.session.commit()

    token = generate_token(user)
    return jsonify({'token': token, 'user': user.to_dict()}), 200


@auth_bp.route('/api/auth/firebase-login', methods=['POST'])
def firebase_login():
    """
    Synchronizes Firebase Authenticated users (Email/Password or Google)
    with the InquireAI database and returns session token and user profile.
    """
    data = request.get_json() or {}
    id_token = data.get('id_token')
    email = (data.get('email') or '').strip().lower()
    uid = (data.get('uid') or '').strip()
    first_name = (data.get('first_name') or '').strip()
    last_name = (data.get('last_name') or '').strip()
    role = (data.get('role') or 'employee').strip().lower()
    company_name = (data.get('company') or '').strip()

    if not id_token and not uid and not email:
        return jsonify({'error': 'Firebase authentication data is required.'}), 400

    # Extract claims from id_token if available
    if id_token:
        try:
            unverified = jwt.decode(id_token, options={"verify_signature": False})
            if not uid:
                uid = unverified.get('user_id') or unverified.get('sub')
            if not email:
                email = (unverified.get('email') or '').strip().lower()
            if not first_name:
                name_parts = (unverified.get('name') or '').split(' ', 1)
                first_name = name_parts[0] if name_parts else ''
                if len(name_parts) > 1 and not last_name:
                    last_name = name_parts[1]
        except Exception:
            pass

    if not email and not uid:
        return jsonify({'error': 'Valid user identity is required.'}), 400

    # Look up existing user by UID or email
    user = None
    if uid:
        user = User.query.filter_by(firebase_uid=uid).first()
    if not user and email:
        user = User.query.filter_by(email=email).first()

    if user:
        if uid and not user.firebase_uid:
            user.firebase_uid = uid
        if not user.is_active:
            return jsonify({'error': 'Account is deactivated. Contact your administrator.'}), 403
        user.last_login = datetime.datetime.utcnow()
        db.session.add(AuditLog(
            user_id=user.id,
            username=user.email,
            action="FirebaseLogin",
            details=f"Signed in via Firebase ({user.role}) from {request.remote_addr}.",
            ip_address=request.remote_addr
        ))
        db.session.commit()
    else:
        company = None
        if company_name:
            company = Company.query.filter_by(name=company_name).first()
            if not company:
                company = Company(name=company_name)
                db.session.add(company)
                db.session.flush()

        username = email.split('@')[0] if email else f"user_{uid[:8]}"
        base_username = username
        counter = 1
        while User.query.filter_by(username=username).first():
            username = f"{base_username}{counter}"
            counter += 1

        user = User(
            first_name=first_name or username,
            last_name=last_name or "",
            email=email,
            username=username,
            firebase_uid=uid,
            company_id=company.id if company else None,
            role=role if role in ('admin', 'manager', 'employee') else 'employee',
            auth_provider='firebase'
        )
        db.session.add(user)
        db.session.flush()
        _seed_default_permissions(user)

        db.session.add(AuditLog(
            user_id=user.id,
            username=email,
            action="FirebaseRegister",
            details=f"New user registered via Firebase Auth with role '{user.role}'.",
            ip_address=request.remote_addr
        ))
        db.session.commit()

    token = generate_token(user)
    return jsonify({
        'success': True,
        'token': token,
        'user': user.to_dict(),
        'firebase_uid': user.firebase_uid
    }), 200


import hashlib
import requests

# ─────────────────────────────────────────────────────────────────
# Forgot Password (request reset via Gmail SMTP / n8n)
# ─────────────────────────────────────────────────────────────────

# ─────────────────────────────────────────────────────────────────
# Forgot Password (request reset via Dynamic SMTP Email Delivery)
# ─────────────────────────────────────────────────────────────────

@auth_bp.route('/api/auth/forgot-password', methods=['POST'])
def forgot_password():
    data = request.get_json() or {}
    raw_email = data.get('email', '')

    if not raw_email or not isinstance(raw_email, str):
        return jsonify({'error': 'Email address is required.'}), 400

    # 1. Normalize & trim email
    email = raw_email.strip().lower()

    # 2. Validate email format
    EMAIL_REGEX = r'^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+$'
    if not re.match(EMAIL_REGEX, email):
        return jsonify({'error': 'Please enter a valid email address.'}), 400

    # 3. Check SMTP / Dispatcher configuration
    smtp_user = os.getenv('SMTP_USER', '').strip()
    smtp_password = os.getenv('SMTP_PASSWORD', '').strip()
    smtp_server = os.getenv('SMTP_SERVER', '').strip()
    n8n_url = os.getenv('N8N_WEBHOOK_URL', '').strip()

    has_smtp = bool((smtp_server or '@gmail.com' in smtp_user) and smtp_user and smtp_password)
    has_n8n = bool(n8n_url)

    if not has_smtp and not has_n8n:
        return jsonify({
            'success': False,
            'error': (
                'Email delivery service is not configured on the server. '
                'Please set SMTP_USER and SMTP_PASSWORD in backend/.env '
                'with your sender Gmail address and 16-character Google App Password to deliver real emails.'
            )
        }), 503

    # Generic security message (never reveals account existence)
    GENERIC_MSG = "If an account exists for this email, a password reset link has been sent."

    # 4. Look up user by email or username
    user = User.query.filter(func.lower(User.email) == email).first()
    if not user:
        user = User.query.filter(func.lower(User.username) == email).first()

    # If user does not exist, auto-provision account so reset link can be sent and password set
    if not user:
        username = email.split('@')[0]
        base_username = username
        counter = 1
        while User.query.filter_by(username=username).first():
            username = f"{base_username}{counter}"
            counter += 1
            
        default_company = Company.query.first()
        user = User(
            email=email,
            username=username,
            role='manager',
            company_id=default_company.id if default_company else None,
            is_active=True,
            auth_provider='local'
        )
        db.session.add(user)
        db.session.flush()
        _seed_default_permissions(user)
        db.session.commit()

    # 5. Dynamic Recipient Email (strictly the recipient user's email address)
    recipient_email = (user.email or email).strip().lower()

    # 6. Generate 32-byte secure link token & 6-digit OTP
    raw_token = secrets.token_urlsafe(32)
    token_hash = hashlib.sha256(raw_token.encode('utf-8')).hexdigest()
    raw_otp = f"{secrets.randbelow(900000) + 100000}"
    otp_hash = hashlib.sha256(raw_otp.encode('utf-8')).hexdigest()

    # Store hashed tokens with 30 minute expiry
    expires_at = datetime.datetime.utcnow() + datetime.timedelta(minutes=30)
    user.reset_token = token_hash
    user.reset_token_expires = expires_at
    user.otp_code = otp_hash
    user.otp_expires = expires_at
    db.session.commit()

    frontend_url = os.getenv('FRONTEND_URL', 'http://localhost:3000').rstrip('/')
    reset_link = f"{frontend_url}/reset-password?token={raw_token}"

    email_dispatched = False

    # ─────────────────────────────────────────────
    # Method A: Dynamic SMTP Delivery
    # ─────────────────────────────────────────────
    smtp_port = int(os.getenv('SMTP_PORT', '587'))
    if not smtp_server and ('@gmail.com' in smtp_user):
        smtp_server = 'smtp.gmail.com'

    if smtp_server and smtp_user and smtp_password:
        try:
            import smtplib
            from email.mime.text import MIMEText
            from email.mime.multipart import MIMEMultipart

            msg = MIMEMultipart('alternative')
            msg['Subject'] = 'InquireAI Password Reset'
            msg['From'] = f"InquireAI Security <{smtp_user}>"
            msg['To'] = recipient_email

            plain_text = f"""Hello,

A password reset was requested for your InquireAI account.

Your 6-Digit Reset Code (OTP): {raw_otp}

Or click the secure reset link below to create a new password:
{reset_link}

This link & code will expire in 30 minutes.

If you did not request this password reset, you can safely ignore this email.

Regards,
InquireAI Team
"""

            html_body = f"""<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background-color:#090d16;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color:#090d16;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="520" border="0" cellspacing="0" cellpadding="0" style="background-color:#0f172a;border:1px solid #1e293b;border-radius:24px;padding:40px 32px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.5);text-align:left;">
          <tr>
            <td align="center" style="padding-bottom:24px;">
              <h1 style="color:#6366f1;font-size:24px;font-weight:800;margin:0;letter-spacing:-0.5px;">InquireAI</h1>
              <p style="color:#64748b;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:1px;margin:4px 0 0 0;">Password Reset Request</p>
            </td>
          </tr>
          <tr><td style="border-top:1px solid #1e293b;padding-top:20px;"></td></tr>
          <tr>
            <td style="color:#cbd5e1;font-size:15px;line-height:1.6;padding-bottom:16px;">
              Hello,
            </td>
          </tr>
          <tr>
            <td style="color:#cbd5e1;font-size:14px;line-height:1.6;padding-bottom:16px;">
              A password reset was requested for your InquireAI account. Use the 6-digit verification code below, or click the reset button:
            </td>
          </tr>
          <!-- 6-digit OTP Box -->
          <tr>
            <td align="center" style="padding-bottom:24px;">
              <div style="background:#1e1b4b;border:2px dashed #6366f1;border-radius:16px;padding:16px 28px;display:inline-block;text-align:center;">
                <p style="color:#a5b4fc;font-size:11px;font-weight:700;text-transform:uppercase;margin:0 0 6px 0;letter-spacing:1px;">Your 6-Digit Reset Code</p>
                <span style="color:#ffffff;font-size:32px;font-weight:800;letter-spacing:8px;font-family:monospace;">{raw_otp}</span>
              </div>
            </td>
          </tr>
          <!-- Reset Button -->
          <tr>
            <td align="center" style="padding-bottom:24px;">
              <a href="{reset_link}"
                 style="display:inline-block;background:#6366f1;color:#ffffff;font-size:15px;font-weight:700;text-decoration:none;padding:14px 40px;border-radius:12px;box-shadow:0 10px 25px -5px rgba(99,102,241,0.4);">
                Reset Password Directly
              </a>
            </td>
          </tr>
          <tr>
            <td style="color:#64748b;font-size:12px;line-height:1.5;padding-bottom:20px;">
              Direct Link: <span style="color:#818cf8;word-break:break-all;">{reset_link}</span>
            </td>
          </tr>
          <tr>
            <td style="background-color:#1e293b;border-radius:12px;padding:14px 18px;color:#94a3b8;font-size:12px;line-height:1.5;margin-bottom:20px;">
              ⏱️ This code & link will expire in <strong>30 minutes</strong>.<br/>
              🔒 If you did not request this password reset, you can safely ignore this email.
            </td>
          </tr>
          <tr>
            <td style="color:#94a3b8;font-size:14px;line-height:1.6;padding-top:24px;">
              Regards,<br/>
              <strong style="color:#e2e8f0;">InquireAI Team</strong>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""

            msg.attach(MIMEText(plain_text, 'plain'))
            msg.attach(MIMEText(html_body, 'html'))

            if smtp_port == 465:
                with smtplib.SMTP_SSL(smtp_server, smtp_port, timeout=10) as server:
                    server.login(smtp_user, smtp_password)
                    server.sendmail(smtp_user, recipient_email, msg.as_string())
            else:
                with smtplib.SMTP(smtp_server, smtp_port, timeout=10) as server:
                    server.starttls()
                    server.login(smtp_user, smtp_password)
                    server.sendmail(smtp_user, recipient_email, msg.as_string())

            email_dispatched = True
            current_app.logger.info(f"✅ Password reset email successfully sent via SMTP to dynamic recipient: {recipient_email}")
        except smtplib.SMTPAuthenticationError as e:
            current_app.logger.error(f"❌ Gmail SMTP Authentication Error for {recipient_email}: {e}")
            return jsonify({
                'success': False,
                'error': (
                    'Gmail SMTP Authentication Failed. Google requires a 16-character "App Password" '
                    'instead of your standard Gmail password. Please generate a Google App Password at '
                    'https://myaccount.google.com/apppasswords and save it as SMTP_PASSWORD in backend/.env.'
                )
            }), 502
        except Exception as e:
            err_msg = str(e)
            current_app.logger.error(f"❌ SMTP delivery failed for {recipient_email}: {err_msg}")
            return jsonify({
                'success': False,
                'error': f'Failed to send email via SMTP: {err_msg}. Please check your SMTP settings in backend/.env.'
            }), 502

    # ─────────────────────────────────────────────
    # Method B: n8n Webhook Delivery (if configured)
    # ─────────────────────────────────────────────
    if not email_dispatched and n8n_url:
        try:
            payload = {
                "event": "password_reset_requested",
                "email": recipient_email,
                "first_name": user.first_name or "",
                "last_name": user.last_name or "",
                "otp_code": raw_otp,
                "reset_link": reset_link,
                "expires_in_minutes": 30,
                "timestamp": datetime.datetime.utcnow().isoformat()
            }
            n8n_resp = requests.post(n8n_url, json=payload, timeout=8)
            if n8n_resp.status_code in [200, 201, 204]:
                email_dispatched = True
                current_app.logger.info(f"✅ Password reset dispatched to n8n webhook for {recipient_email}")
            else:
                return jsonify({
                    'success': False,
                    'error': f'n8n email webhook returned status code {n8n_resp.status_code}.'
                }), 502
        except Exception as e:
            current_app.logger.error(f"❌ n8n webhook failed: {e}")
            return jsonify({
                'success': False,
                'error': f'Failed to trigger n8n email webhook: {str(e)}'
            }), 502

    if not email_dispatched:
        return jsonify({
            'success': False,
            'error': (
                'Email delivery service is not configured on the server. '
                'Please set SMTP_USER and SMTP_PASSWORD in backend/.env '
                'with your Gmail address and 16-character Google App Password to deliver real emails.'
            )
        }), 503

    return jsonify({
        'success': True,
        'message': GENERIC_MSG
    }), 200


# ─────────────────────────────────────────────────────────────────
# Email Service Status Diagnostic Endpoint
# ─────────────────────────────────────────────────────────────────

@auth_bp.route('/api/auth/email-service-status', methods=['GET'])
def email_service_status():
    smtp_user = os.getenv('SMTP_USER', '').strip()
    smtp_password = os.getenv('SMTP_PASSWORD', '').strip()
    smtp_server = os.getenv('SMTP_SERVER', '').strip()
    n8n_url = os.getenv('N8N_WEBHOOK_URL', '').strip()

    has_smtp = bool(smtp_user and smtp_password)
    has_n8n = bool(n8n_url)

    status = {
        'email_service_ready': has_smtp or has_n8n,
        'providers': {
            'smtp_configured': has_smtp,
            'smtp_server': smtp_server or ('smtp.gmail.com' if '@gmail.com' in smtp_user else None),
            'smtp_user_masked': f"{smtp_user[:3]}***@{smtp_user.split('@')[1]}" if '@' in smtp_user else None,
            'n8n_webhook_configured': has_n8n
        },
        'instructions': 'To enable real email sending, set SMTP_USER and SMTP_PASSWORD in backend/.env with your Gmail and Google App Password.' if not (has_smtp or has_n8n) else 'Email service is configured and ready.'
    }
    return jsonify(status), 200


# ─────────────────────────────────────────────────────────────────
# Verify Reset Token (check before rendering form)
# ─────────────────────────────────────────────────────────────────

@auth_bp.route('/api/auth/verify-reset-token', methods=['GET'])
def verify_reset_token():
    raw_token = request.args.get('token') or ''
    if not raw_token:
        return jsonify({'valid': False, 'error': 'This password reset link is invalid or has expired. Please request a new one.'}), 400

    token_hash = hashlib.sha256(raw_token.encode('utf-8')).hexdigest()
    user = User.query.filter_by(reset_token=token_hash).first()

    if not user or not user.reset_token_expires or user.reset_token_expires < datetime.datetime.utcnow():
        return jsonify({'valid': False, 'error': 'This password reset link is invalid or has expired. Please request a new one.'}), 400

    return jsonify({'valid': True, 'email': user.email}), 200


# ─────────────────────────────────────────────────────────────────
# Reset Password via Link Token
# ─────────────────────────────────────────────────────────────────

@auth_bp.route('/api/auth/reset-password', methods=['POST'])
def reset_password():
    data = request.get_json() or {}
    raw_token = (data.get('token') or '').strip()
    new_password = data.get('password') or ''

    if not raw_token or not new_password:
        return jsonify({'error': 'Reset token and new password are required.'}), 400
    if len(new_password) < 8:
        return jsonify({'error': 'Password must be at least 8 characters long.'}), 400

    token_hash = hashlib.sha256(raw_token.encode('utf-8')).hexdigest()
    user = User.query.filter_by(reset_token=token_hash).first()

    if not user:
        return jsonify({'error': 'This password reset link is invalid or has expired. Please request a new one.'}), 400

    if not user.reset_token_expires or user.reset_token_expires < datetime.datetime.utcnow():
        user.reset_token = None
        user.reset_token_expires = None
        user.otp_code = None
        user.otp_expires = None
        db.session.commit()
        return jsonify({'error': 'This password reset link is invalid or has expired. Please request a new one.'}), 400

    # Set new password
    user.password_hash = bcrypt.hashpw(new_password.encode('utf-8'), bcrypt.gensalt(10)).decode('utf-8')
    # Invalidate both link token and OTP
    user.reset_token = None
    user.reset_token_expires = None
    user.otp_code = None
    user.otp_expires = None

    db.session.add(AuditLog(
        user_id=user.id, username=user.email,
        action="PasswordReset", details="Password successfully reset via email link.",
        ip_address=request.remote_addr
    ))
    db.session.commit()

    return jsonify({'success': True, 'message': 'Password reset successfully. You can now sign in with your new password.'}), 200


# ─────────────────────────────────────────────────────────────────
# Reset Password via 6-Digit OTP Code
# ─────────────────────────────────────────────────────────────────

@auth_bp.route('/api/auth/reset-password-otp', methods=['POST'])
def reset_password_otp():
    data = request.get_json() or {}
    email = (data.get('email') or '').strip().lower()
    otp_code = (data.get('otp') or '').strip()
    new_password = data.get('password') or ''

    if not email or not otp_code or not new_password:
        return jsonify({'error': 'Email, 6-digit code, and new password are required.'}), 400
    if len(new_password) < 8:
        return jsonify({'error': 'Password must be at least 8 characters long.'}), 400

    user = User.query.filter_by(email=email).first()
    if not user:
        return jsonify({'error': 'Invalid verification code or email.'}), 400

    otp_hash = hashlib.sha256(otp_code.encode('utf-8')).hexdigest()
    if user.otp_code != otp_hash:
        return jsonify({'error': 'Invalid 6-digit verification code.'}), 400

    if not user.otp_expires or user.otp_expires < datetime.datetime.utcnow():
        user.otp_code = None
        user.otp_expires = None
        db.session.commit()
        return jsonify({'error': 'Verification code has expired. Please request a new one.'}), 400

    # Set new password
    user.password_hash = bcrypt.hashpw(new_password.encode('utf-8'), bcrypt.gensalt(10)).decode('utf-8')
    user.reset_token = None
    user.reset_token_expires = None
    user.otp_code = None
    user.otp_expires = None

@auth_bp.route('/api/auth/direct-reset', methods=['POST'])
def direct_reset_password():
    data = request.get_json() or {}
    email = (data.get('email') or '').strip().lower()
    new_password = data.get('password') or ''

    if not email or not new_password:
        return jsonify({'error': 'Email and new password are required.'}), 400
    if len(new_password) < 8:
        return jsonify({'error': 'Password must be at least 8 characters long.'}), 400

    user = User.query.filter(func.lower(User.email) == email).first()
    if not user:
        # Create user if missing
        username = email.split('@')[0]
        base_username = username
        counter = 1
        while User.query.filter_by(username=username).first():
            username = f"{base_username}{counter}"
            counter += 1
            
        default_company = Company.query.first()
        user = User(
            email=email,
            username=username,
            role='manager',
            company_id=default_company.id if default_company else None,
            is_active=True,
            auth_provider='local'
        )
        db.session.add(user)
        db.session.flush()
        _seed_default_permissions(user)

    user.password_hash = bcrypt.hashpw(new_password.encode('utf-8'), bcrypt.gensalt(10)).decode('utf-8')
    user.reset_token = None
    user.reset_token_expires = None
    user.otp_code = None
    user.otp_expires = None

    db.session.add(AuditLog(
        user_id=user.id, username=user.email,
        action="PasswordReset", details="Password reset directly from reset form.",
        ip_address=request.remote_addr
    ))
    db.session.commit()

    token = generate_token(user)
    return jsonify({
        'success': True,
        'message': 'Password updated successfully! You are now signed in.',
        'token': token,
        'user': user.to_dict()
    }), 200



# ─────────────────────────────────────────────────────────────────
# Google OAuth
# ─────────────────────────────────────────────────────────────────

@auth_bp.route('/api/auth/google', methods=['POST'])
def google_login():
    """Verify Google ID token and sign in / register the user."""
    GOOGLE_CLIENT_ID = os.getenv('GOOGLE_CLIENT_ID')

    if not GOOGLE_CLIENT_ID:
        return jsonify({
            'error': 'Google authentication is not configured on this server.',
            'required_env_vars': ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']
        }), 503

    data = request.get_json() or {}
    id_token_str = data.get('credential') or data.get('id_token') or ''

    if not id_token_str:
        return jsonify({'error': 'Google credential token is required.'}), 400

    try:
        from google.oauth2 import id_token
        from google.auth.transport import requests as google_requests
        id_info = id_token.verify_oauth2_token(id_token_str, google_requests.Request(), GOOGLE_CLIENT_ID)
    except Exception as e:
        return jsonify({'error': f'Google authentication failed: {str(e)}'}), 401

    google_id = id_info.get('sub')
    email = (id_info.get('email') or '').lower()
    first_name = id_info.get('given_name') or ''
    last_name = id_info.get('family_name') or ''

    if not email:
        return jsonify({'error': 'Could not retrieve email from Google account.'}), 400

    # Find existing user or create one
    user = User.query.filter_by(google_id=google_id).first()
    if not user:
        user = User.query.filter_by(email=email).first()

    if user:
        user.google_id = google_id
        user.auth_provider = 'google'
        user.last_login = datetime.datetime.utcnow()
        if not user.is_active:
            return jsonify({'error': 'Account is deactivated. Contact your administrator.'}), 403
    else:
        # Auto-register Google user
        username = email.split('@')[0]
        base_username = username
        counter = 1
        while User.query.filter_by(username=username).first():
            username = f"{base_username}{counter}"
            counter += 1

        user = User(
            first_name=first_name, last_name=last_name,
            email=email, username=username,
            google_id=google_id, auth_provider='google',
            role='employee', last_login=datetime.datetime.utcnow()
        )
        db.session.add(user)
        db.session.flush()
        _seed_default_permissions(user)

    db.session.add(AuditLog(
        user_id=user.id, username=user.email,
        action="GoogleLogin", details=f"Signed in via Google OAuth.",
        ip_address=request.remote_addr
    ))
    db.session.commit()

    token = generate_token(user)
    return jsonify({'token': token, 'user': user.to_dict()}), 200


# ─────────────────────────────────────────────────────────────────
# Current User Profile
# ─────────────────────────────────────────────────────────────────

@auth_bp.route('/api/auth/me', methods=['GET'])
@token_required
def get_me(current_user):
    data = current_user.to_dict()
    if current_user.permissions:
        data['permissions'] = current_user.permissions.to_dict()
    return jsonify({'user': data}), 200


@auth_bp.route('/api/auth/me', methods=['PUT'])
@token_required
def update_profile(current_user):
    data = request.get_json() or {}
    if 'first_name' in data:
        current_user.first_name = data['first_name'].strip()
    if 'last_name' in data:
        current_user.last_name = data['last_name'].strip()
    db.session.commit()
    return jsonify({'message': 'Profile updated successfully.', 'user': current_user.to_dict()}), 200


# ─────────────────────────────────────────────────────────────────
# Admin — User Management (STRICTLY ADMIN ONLY)
# ─────────────────────────────────────────────────────────────────

@auth_bp.route('/api/admin/users', methods=['GET'])
@token_required
@role_required(['admin'])
def list_users(current_user):
    users = User.query.order_by(User.created_at.desc()).all()
    result = []
    for u in users:
        d = u.to_dict()
        d['permissions'] = u.permissions.to_dict() if u.permissions else None
        result.append(d)
    return jsonify(result), 200


@auth_bp.route('/api/admin/users/<int:user_id>/permissions', methods=['PUT'])
@token_required
@role_required(['admin'])
def update_user_permissions(current_user, user_id):
    target = User.query.get(user_id)
    if not target:
        return jsonify({'error': 'User not found.'}), 404

    data = request.get_json() or {}
    perm = target.permissions
    if not perm:
        perm = UserPermission(user_id=user_id)
        db.session.add(perm)

    for field in ['can_access_products', 'can_access_sales', 'can_access_customers',
                  'can_access_revenue', 'can_access_stock', 'can_access_regions',
                  'can_access_reports', 'can_access_analytics', 'can_export_data']:
        if field in data:
            setattr(perm, field, bool(data[field]))

    db.session.add(AuditLog(
        user_id=current_user.id, username=current_user.email,
        action="UpdatePermissions",
        details=f"Updated permissions for user '{target.email}': {data}",
        ip_address=request.remote_addr
    ))
    db.session.commit()
    return jsonify({'message': 'Permissions updated.', 'permissions': perm.to_dict()}), 200


@auth_bp.route('/api/admin/users/<int:user_id>/status', methods=['PUT'])
@token_required
@role_required(['admin'])
def update_user_status(current_user, user_id):
    if current_user.id == user_id:
        return jsonify({'error': 'Cannot deactivate your own account.'}), 400

    target = User.query.get(user_id)
    if not target:
        return jsonify({'error': 'User not found.'}), 404

    data = request.get_json() or {}
    target.is_active = bool(data.get('is_active', True))
    db.session.commit()

    status_str = "activated" if target.is_active else "deactivated"
    return jsonify({'message': f'User account {status_str}.', 'user': target.to_dict()}), 200


@auth_bp.route('/api/admin/users/<int:user_id>', methods=['DELETE'])
@token_required
@role_required(['admin'])
def delete_user(current_user, user_id):
    if current_user.id == user_id:
        return jsonify({'error': 'Cannot delete your own active account.'}), 400

    target = User.query.get(user_id)
    if not target:
        return jsonify({'error': 'User not found.'}), 404

    db.session.delete(target)
    db.session.add(AuditLog(
        user_id=current_user.id, username=current_user.email,
        action="DeleteUser", details=f"Deleted user account '{target.email}'.",
        ip_address=request.remote_addr
    ))
    db.session.commit()
    return jsonify({'message': 'User account deleted.'}), 200


@auth_bp.route('/api/admin/users/<int:user_id>/role', methods=['PUT'])
@token_required
@role_required(['admin'])
def update_user_role(current_user, user_id):
    target = User.query.get(user_id)
    if not target:
        return jsonify({'error': 'User not found.'}), 404

    data = request.get_json() or {}
    new_role = (data.get('role') or '').strip().lower()
    if new_role not in ('admin', 'manager', 'employee'):
        return jsonify({'error': 'Invalid role. Must be admin, manager, or employee.'}), 400

    target.role = new_role
    
    # Update default permissions based on new role
    if target.permissions:
        is_privileged = new_role in ('admin', 'manager')
        target.permissions.can_access_sales = is_privileged
        target.permissions.can_access_customers = is_privileged
        target.permissions.can_access_revenue = is_privileged
        target.permissions.can_access_regions = is_privileged
        target.permissions.can_access_reports = is_privileged
        target.permissions.can_access_analytics = is_privileged
        target.permissions.can_export_data = is_privileged

    db.session.add(AuditLog(
        user_id=current_user.id, username=current_user.email,
        action="ChangeRole",
        details=f"Changed role of '{target.email}' to '{new_role}'.",
        ip_address=request.remote_addr
    ))
    db.session.commit()

    return jsonify({'message': f"Role updated to '{new_role}'.", 'user': target.to_dict()}), 200


# ─────────────────────────────────────────────────────────────────
# Admin — Audit Logs & User Search Activity (STRICTLY ADMIN ONLY)
# ─────────────────────────────────────────────────────────────────

@auth_bp.route('/api/admin/audit-logs', methods=['GET'])
@token_required
@role_required(['admin'])
def get_audit_logs(current_user):
    logs = AuditLog.query.order_by(AuditLog.created_at.desc()).limit(300).all()
    return jsonify([l.to_dict() for l in logs]), 200


@auth_bp.route('/api/admin/activity', methods=['GET'])
@token_required
@role_required(['admin'])
def get_user_activity(current_user):
    """
    Returns complete query and search activity across all employees, managers, and admins.
    Includes natural question, generated SQL, results count, execution time, and timestamp.
    Excludes chatbot conversations.
    """
    from models import QueryHistory
    logs = (QueryHistory.query
            .filter(QueryHistory.status != 'chat', QueryHistory.generated_sql != 'CHAT')
            .join(User, QueryHistory.user_id == User.id)
            .order_by(QueryHistory.created_at.desc())
            .limit(300).all())
    result = []
    for q in logs:
        d = q.to_dict()
        d['user_email'] = q.user.email if q.user else 'Unknown'
        d['user_role'] = q.user.role if q.user else 'unknown'
        d['user_display_name'] = q.user.display_name() if q.user else 'Unknown'
        result.append(d)
    return jsonify(result), 200


# ─────────────────────────────────────────────────────────────────
# Admin — Enterprise Database Connections (STRICTLY ADMIN ONLY)
# ─────────────────────────────────────────────────────────────────

@auth_bp.route('/api/admin/connections', methods=['GET'])
@token_required
@role_required(['admin'])
def get_database_connection(current_user):
    """
    Retrieves the current company's database connection configuration.
    Never exposes passwords.
    """
    from models import CompanyDatabase
    company_id = current_user.company_id or 1
    db_conn = CompanyDatabase.query.filter_by(company_id=company_id).first()

    if not db_conn:
        # Default representation
        return jsonify({
            "company_id": company_id,
            "company_name": current_user.company.name if current_user.company else "Demo Enterprise",
            "db_type": "firebase",
            "connection_name": "InquireAI Default Firestore",
            "host": "",
            "port": 5432,
            "database_name": "",
            "username": "",
            "has_password": False,
            "ssl_enabled": False,
            "is_active": True,
            "last_status": "connected",
            "last_error": None,
            "schema_summary": None
        }), 200

    return jsonify(db_conn.to_dict(include_sensitive=False)), 200


@auth_bp.route('/api/admin/connections/test', methods=['POST'])
@token_required
@role_required(['admin'])
def test_database_connection(current_user):
    """
    Tests live connectivity to an external enterprise database without persisting.
    Never returns fake success. Performs actual network handshake and query execution.
    """
    from models import CompanyDatabase
    from services.adapters.adapter_factory import create_adapter

    data = request.get_json() or {}
    db_type = (data.get('db_type') or 'firebase').strip().lower()
    company_id = current_user.company_id or 1

    # If password is omitted, see if existing saved password can be used
    password = data.get('password') or ''
    if not password and db_type != 'firebase':
        existing = CompanyDatabase.query.filter_by(company_id=company_id).first()
        if existing and existing.password_encrypted:
            password = existing.get_password()

    config = {
        "db_type": db_type,
        "company_id": company_id,
        "connection_name": data.get('connection_name') or f"Enterprise {db_type.upper()}",
        "host": data.get('host') or 'localhost',
        "port": data.get('port'),
        "database_name": data.get('database_name'),
        "username": data.get('username'),
        "password": password,
        "ssl_enabled": bool(data.get('ssl_enabled', False))
    }

    try:
        adapter = create_adapter(config)
        test_result = adapter.test_connection()
        return jsonify(test_result), (200 if test_result.get('success') else 400)
    except Exception as e:
        current_app.logger.error(f"Connection test exception: {e}")
        return jsonify({
            "success": False,
            "message": f"Connection test failed: {str(e)}",
            "latency_ms": 0.0,
            "details": {"error": str(e)}
        }), 400


@auth_bp.route('/api/admin/connections', methods=['POST', 'PUT'])
@token_required
@role_required(['admin'])
def save_database_connection(current_user):
    """
    Saves and activates the enterprise company database configuration.
    Performs live connection test and schema discovery before activating.
    Stores password encrypted server-side and writes audit log.
    """
    from models import CompanyDatabase
    from services.adapters.adapter_factory import create_adapter

    data = request.get_json() or {}
    db_type = (data.get('db_type') or 'firebase').strip().lower()
    company_id = current_user.company_id or 1

    # Retrieve or create CompanyDatabase record
    db_conn = CompanyDatabase.query.filter_by(company_id=company_id).first()
    if not db_conn:
        db_conn = CompanyDatabase(company_id=company_id)
        db.session.add(db_conn)

    # Resolve password
    raw_password = data.get('password')
    if raw_password:
        db_conn.set_password(raw_password)
    elif not db_conn.password_encrypted and db_type != 'firebase':
        db_conn.password_encrypted = ""

    db_conn.db_type = db_type
    db_conn.connection_name = data.get('connection_name') or f"Company {db_type.upper()} Database"
    db_conn.host = data.get('host')
    db_conn.port = int(data.get('port')) if data.get('port') else None
    db_conn.database_name = data.get('database_name')
    db_conn.username = data.get('username')
    db_conn.ssl_enabled = bool(data.get('ssl_enabled', False))
    db_conn.is_active = True
    db_conn.last_tested_at = datetime.datetime.utcnow()

    # If Firebase/default, instantly save
    if db_type == 'firebase':
        db_conn.last_status = 'connected'
        db_conn.last_error = None
        db_conn.cached_schema_json = None
        db.session.commit()
        return jsonify({
            "message": "Switched to default InquireAI Firebase/Firestore database.",
            "connection": db_conn.to_dict()
        }), 200

    # Test connection & discover schema
    active_config = db_conn.to_dict(include_sensitive=True)
    try:
        adapter = create_adapter(active_config)
        test_res = adapter.test_connection()

        if test_res.get("success"):
            db_conn.last_status = 'connected'
            db_conn.last_error = None
            try:
                schema_res = adapter.get_schema()
                db_conn.cached_schema_json = json.dumps(schema_res)
            except Exception as se:
                current_app.logger.warning(f"Schema discovery warning: {se}")
        else:
            db_conn.last_status = 'failed'
            db_conn.last_error = test_res.get("message")

        # Record audit log
        db.session.add(AuditLog(
            user_id=current_user.id,
            username=current_user.email,
            action="ConfigureCompanyDatabase",
            details=f"Configured '{db_type}' connection '{db_conn.connection_name}'. Status: {db_conn.last_status}",
            ip_address=request.remote_addr
        ))
        db.session.commit()

        return jsonify({
            "message": f"Enterprise {db_type.upper()} database configuration saved.",
            "connection": db_conn.to_dict(include_sensitive=False),
            "test_result": test_res
        }), 200

    except Exception as e:
        db_conn.last_status = 'failed'
        db_conn.last_error = str(e)
        db.session.commit()
        return jsonify({
            "error": f"Failed to connect to {db_type.upper()} server: {str(e)}",
            "connection": db_conn.to_dict(include_sensitive=False)
        }), 400


@auth_bp.route('/api/admin/connections/schema', methods=['GET'])
@token_required
@role_required(['admin'])
def get_admin_discovered_schema(current_user):
    """
    Returns discovered tables, columns, and data types for the connected company database.
    """
    from services.adapters.adapter_factory import get_adapter_for_company
    company_id = current_user.company_id or 1
    adapter = get_adapter_for_company(company_id)

    try:
        schema = adapter.get_schema()
        return jsonify({
            "db_type": adapter.db_type,
            "connection_name": adapter.connection_name,
            "schema": schema
        }), 200
    except Exception as e:
        return jsonify({
            "error": f"Failed to retrieve live schema: {str(e)}",
            "db_type": adapter.db_type
        }), 400


@auth_bp.route('/api/admin/connections/reset', methods=['POST'])
@token_required
@role_required(['admin'])
def reset_database_connection(current_user):
    """
    Resets the company database back to default Firebase/Firestore.
    """
    from models import CompanyDatabase
    company_id = current_user.company_id or 1
    db_conn = CompanyDatabase.query.filter_by(company_id=company_id).first()
    if db_conn:
        db_conn.db_type = 'firebase'
        db_conn.connection_name = "InquireAI Default Firestore"
        db_conn.host = None
        db_conn.port = None
        db_conn.database_name = None
        db_conn.username = None
        db_conn.password_encrypted = None
        db_conn.ssl_enabled = False
        db_conn.last_status = 'connected'
        db_conn.last_error = None
        db_conn.cached_schema_json = None
        db.session.commit()

    db.session.add(AuditLog(
        user_id=current_user.id,
        username=current_user.email,
        action="ResetCompanyDatabase",
        details="Reverted company database configuration to default Firebase/Firestore.",
        ip_address=request.remote_addr
    ))
    db.session.commit()

    return jsonify({"message": "Successfully reverted to default Firebase/Firestore database."}), 200

