import os
import datetime
from dotenv import load_dotenv
# Load backend/.env explicitly
load_dotenv(os.path.join(os.path.dirname(__file__), '.env'), override=True)

from flask import Flask, jsonify, request
from flask_cors import CORS
from config import Config
from models import db

def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    CORS(app, resources={r"/api/*": {"origins": "*"}})

    db.init_app(app)

    from routes.auth import auth_bp
    from routes.query import query_bp
    app.register_blueprint(auth_bp)
    app.register_blueprint(query_bp)

    @app.route('/', methods=['GET'])
    def root_index():
        return jsonify({
            "status": "online",
            "service": "InquireAI Enterprise Backend API v2",
            "frontend_app": "http://localhost:3000",
            "message": "API is running. Open http://localhost:3000 to use the dashboard.",
            "health_endpoint": "http://localhost:5000/api/health"
        }), 200

    @app.route('/api/health', methods=['GET'])
    def health_check():
        from services.firebase_service import get_connection_status
        firebase_status = get_connection_status()
        return jsonify({
            "status": "healthy" if firebase_status["firebase_connected"] else "degraded",
            "service": "InquireAI API Backend v2",
            "database": firebase_status
        }), 200

    @app.route('/api/firebase/status', methods=['GET'])
    def firebase_status_check():
        from services.firebase_service import get_connection_status
        status = get_connection_status()
        http_code = 200 if status["firebase_connected"] else 503
        return jsonify(status), http_code

    @app.errorhandler(Exception)
    def handle_exception(e):
        code = getattr(e, 'code', 500)
        if code in (400, 401, 403, 404, 405):
            return jsonify({"success": False, "error": str(e)}), code
        app.logger.error(f"Unhandled exception: {e}", exc_info=True)
        return jsonify({"success": False, "error": "An internal server error occurred."}), 500

    return app


if __name__ == '__main__':
    app = create_app()
    with app.app_context():
        db.create_all()

        from models import User, Company, UserPermission
        import bcrypt

        # Seed a default company
        company = Company.query.filter_by(name="InquireAI Demo").first()
        if not company:
            company = Company(name="InquireAI Demo", domain="inquireai.com")
            db.session.add(company)
            db.session.flush()
            print("Default company created: InquireAI Demo")

        # Seed default accounts if missing
        if not User.query.filter_by(email="admin@inquireai.com").first():
            print("Seeding default accounts...")
            defaults = [
                ("Admin",   "User",   "admin@inquireai.com",    "admin123",    "admin"),
                ("",        "",       "manager@inquireai.com",  "manager123",  "manager"),
                ("",        "",       "employee@inquireai.com", "employee123", "employee"),
            ]
            for fn, ln, email, pwd, role in defaults:
                # Legacy username support
                username = email.split('@')[0]
                h = bcrypt.hashpw(pwd.encode('utf-8'), bcrypt.gensalt(10)).decode('utf-8')
                u = User(
                    first_name=fn, last_name=ln, email=email,
                    username=username, password_hash=h,
                    role=role, company_id=company.id,
                    is_active=True, auth_provider='local'
                )
                db.session.add(u)
                db.session.flush()

                # Seed permissions
                is_privileged = role in ('admin', 'manager')
                perm = UserPermission(
                    user_id=u.id,
                    can_access_products=True,
                    can_access_sales=is_privileged,
                    can_access_customers=is_privileged,
                    can_access_revenue=is_privileged,
                    can_access_stock=True,
                    can_access_regions=is_privileged,
                    can_access_reports=is_privileged,
                    can_access_analytics=is_privileged,
                    can_export_data=is_privileged,
                )
                db.session.add(perm)
                print(f"  Created: {email} / {pwd} (role: {role})")

        # Also keep legacy 'manager' / 'employee' usernames working
        for legacy_username, legacy_email, legacy_pwd, role in [
            ("manager",  "manager@local",  "manager123",  "manager"),
            ("employee", "employee@local", "employee123", "employee"),
        ]:
            if not User.query.filter_by(username=legacy_username).first():
                h = bcrypt.hashpw(legacy_pwd.encode('utf-8'), bcrypt.gensalt(10)).decode('utf-8')
                u = User(
                    email=legacy_email, username=legacy_username,
                    password_hash=h, role=role,
                    company_id=company.id, is_active=True, auth_provider='local'
                )
                db.session.add(u)
                db.session.flush()
                is_privileged = role in ('admin', 'manager')
                perm = UserPermission(
                    user_id=u.id,
                    can_access_products=True,
                    can_access_sales=is_privileged,
                    can_access_customers=is_privileged,
                    can_access_revenue=is_privileged,
                    can_access_stock=True,
                    can_access_regions=is_privileged,
                    can_access_reports=is_privileged,
                    can_access_analytics=is_privileged,
                    can_export_data=is_privileged,
                )
                db.session.add(perm)

        db.session.commit()
        print("Database ready.")

    app.run(host='0.0.0.0', port=5000, debug=True)
