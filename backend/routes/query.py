import os
import time
from flask import Blueprint, request, jsonify, current_app
from routes.auth import token_required, role_required
from models import db, QueryHistory, Product, Customer, Sale, SavedQuery, AuditLog
from services.agent import NL2SQLAgent
from services import firebase_service

query_bp = Blueprint('query', __name__)

@query_bp.route('/api/query/translate', methods=['POST'])
@query_bp.route('/api/query', methods=['POST'])
@query_bp.route('/api/query/voice', methods=['POST'])
@token_required
def translate_query(current_user):
    data = request.get_json()
    if not data or not data.get('query'):
        return jsonify({'error': 'Missing query input string'}), 400
        
    natural_query = data['query']
    user_role = current_user.role
    company_id = current_user.company_id
    user_permissions = current_user.permissions.to_dict() if current_user.permissions else None
    history = data.get('history', [])
    
    # Initialize LangGraph NL2SQL Agent
    gemini_key = current_app.config.get('GEMINI_API_KEY')
    agent = NL2SQLAgent(api_key=gemini_key)
    
    # Run agent pipeline with history, company context, and user permissions
    result = agent.run(
        natural_query,
        user_role=user_role,
        history=history,
        company_id=company_id,
        user_permissions=user_permissions
    )
    
    is_chat = (result.get("status") == "chat") or (data.get("source") == "chatbot") or bool(data.get("is_chat"))
    
    # Record history logs in database only for actual analytical/data search queries (NOT chatbot chats)
    if not is_chat:
        history_record = QueryHistory(
            user_id=current_user.id,
            natural_query=natural_query,
            generated_sql=result["sql"] or "BLOCKED",
            status=result["status"],
            chart_type=result["chart_type"],
            explanation=result["explanation"],
            execution_time_ms=result["metrics"]["executionTimeMs"],
            results_count=len(result.get("data", []))
        )
        db.session.add(history_record)
        
        # Record audit log
        audit_log = AuditLog(
            user_id=current_user.id,
            username=current_user.username,
            action="Query Execution",
            details=f"Query: '{natural_query}' | Status: {result['status']} | Execution Speed: {result['metrics']['executionTimeMs']} ms"
        )
        db.session.add(audit_log)
        db.session.commit()
    else:
        db.session.commit()
    
    # Format API response based on success status
    if result["status"] == "chat":
        return jsonify({
            "success": True,
            "is_conversational": True,
            "query": result["query"],
            "sql": None,
            "explanation": result["explanation"],
            "response_text": result["explanation"],
            "columns": [],
            "data": [],
            "chartConfig": {
                "type": "none",
                "xAxis": None,
                "yAxis": None
            },
            "insights": [],
            "metrics": result.get("metrics", {"executionTimeMs": 0, "rowsReturned": 0})
        }), 200

    elif result["status"] == "success":
        return jsonify({
            "success": True,
            "is_conversational": False,
            "query": result["query"],
            "sql": result["sql"],
            "explanation": result["explanation"],
            "columns": result["columns"],
            "data": result["data"],
            "chartConfig": {
                "type": result["chart_type"],
                "xAxis": result["columns"][0] if len(result["columns"]) > 0 else None,
                "yAxis": result["columns"][1] if len(result["columns"]) > 1 else (result["columns"][0] if len(result["columns"]) > 0 else None)
            },
            "insights": result["insights"],
            "metrics": result["metrics"]
        }), 200
        
    elif result["status"] == "blocked":
        return jsonify({
            "success": False,
            "error": f"Security Validation Blocked: {result['error']}",
            "sql": result["sql"]
        }), 403
        
    else:  # 'failed' status
        return jsonify({
            "success": False,
            "error": result["error"] or "An error occurred during query generation/execution."
        }), 400

@query_bp.route('/api/query/history', methods=['GET'])
@token_required
def get_query_history(current_user):
    # Admins and Managers can view all query history logs across all users
    # Employees can only view their own query history logs
    # Filter out chat conversations (they belong exclusively to chatbot history)
    from models import User
    base_query = QueryHistory.query.filter(
        QueryHistory.status != 'chat',
        QueryHistory.generated_sql != 'CHAT'
    )
    if current_user.role in ['admin', 'manager']:
        history = base_query.order_by(QueryHistory.created_at.desc()).all()
    else:
        history = base_query.filter(QueryHistory.user_id == current_user.id).order_by(QueryHistory.created_at.desc()).all()
        
    res = []
    for h in history:
        d = h.to_dict()
        if h.user:
            d['user_email'] = h.user.email
            d['user_name'] = h.user.display_name()
            d['user_role'] = h.user.role
        res.append(d)
    return jsonify(res), 200

@query_bp.route('/api/schema', methods=['GET'])
@token_required
def get_schema(current_user):
    """
    Returns the dynamic schema description allowed for the user's role and connected company database.
    """
    try:
        from services.adapters.adapter_factory import get_adapter_for_company
        adapter = get_adapter_for_company(current_user.company_id)
        schema_meta = adapter.get_schema()
        raw_tables = schema_meta.get("tables", {})
        
        # Filter based on user role and permissions
        if current_user.role == 'employee':
            user_perms = current_user.permissions.to_dict() if current_user.permissions else {}
            filtered = {}
            for t_name, t_meta in raw_tables.items():
                if t_name in ['customers', 'clients', 'customer'] and not user_perms.get('can_access_customers', False):
                    continue
                if t_name in ['sales', 'orders', 'transactions', 'sale'] and not user_perms.get('can_access_sales', False):
                    continue
                filtered[t_name] = t_meta
            return jsonify(filtered), 200
            
        return jsonify(raw_tables), 200
    except Exception as e:
        return jsonify({
            'products': {
                'description': 'Contains catalog information about products sold, category types, unit prices, and warehouse inventory.',
                'columns': [
                    {'name': 'product_id', 'type': 'INTEGER', 'key': 'PRIMARY KEY', 'description': 'Unique product identifier'},
                    {'name': 'product_name', 'type': 'VARCHAR(150)', 'key': '', 'description': 'Product model name'},
                    {'name': 'category', 'type': 'VARCHAR(80)', 'key': '', 'description': 'Product category group'},
                    {'name': 'price', 'type': 'DOUBLE PRECISION', 'key': '', 'description': 'Unit retail price'},
                    {'name': 'stock', 'type': 'INTEGER', 'key': '', 'description': 'Warehouse inventory stock'}
                ]
            }
        }), 200


def check_table_access(user, table_name):
    valid_tables = ['products', 'customers', 'sales', 'inventory', 'regions']
    if table_name not in valid_tables:
        return False, f"Invalid table name: {table_name}"
    if user.role in ['admin', 'manager']:
        return True, None
    if user.role == 'employee' and table_name in ['customers', 'sales']:
        if not user.permissions or not getattr(user.permissions, f"can_access_{table_name}", False):
            return False, f"Access Denied: Your role (employee) is not authorized to access the '{table_name}' table."
    return True, None


@query_bp.route('/api/database/<table_name>', methods=['GET'])
@token_required
def get_database_records(current_user, table_name):
    is_allowed, error_msg = check_table_access(current_user, table_name)
    if not is_allowed:
        return jsonify({'error': error_msg}), 403
        
    try:
        from services.adapters.adapter_factory import get_adapter_for_company
        adapter = get_adapter_for_company(current_user.company_id if current_user else None)
        query_res = adapter.execute_query(f"SELECT * FROM {table_name}")
        if query_res.get("success") and query_res.get("data") is not None:
            return jsonify(query_res.get("data")), 200

        records = firebase_service.get_all(table_name)
        return jsonify(records), 200
    except Exception as e:
        return jsonify({'error': f"Failed to fetch records: {str(e)}"}), 500


@query_bp.route('/api/database/<table_name>', methods=['POST'])
@token_required
def add_database_record(current_user, table_name):
    is_allowed, error_msg = check_table_access(current_user, table_name)
    if not is_allowed:
        return jsonify({'error': error_msg}), 403
        
    data = request.get_json()
    if not data:
        return jsonify({'error': 'No data provided'}), 400
        
    try:
        firebase_service.add_record(table_name, data)
        return jsonify({'message': 'Record added successfully'}), 201
    except ValueError as ve:
        return jsonify({'error': str(ve)}), 400
    except Exception as e:
        return jsonify({'error': f"Failed to add record: {str(e)}"}), 500


@query_bp.route('/api/database/<table_name>/<doc_id>', methods=['PUT'])
@token_required
def update_database_record(current_user, table_name, doc_id):
    is_allowed, error_msg = check_table_access(current_user, table_name)
    if not is_allowed:
        return jsonify({'error': error_msg}), 403
        
    data = request.get_json()
    if not data:
        return jsonify({'error': 'No data provided'}), 400
        
    try:
        firebase_service.update_record(table_name, doc_id, data)
        return jsonify({'message': 'Record updated successfully'}), 200
    except ValueError as ve:
        return jsonify({'error': str(ve)}), 404
    except Exception as e:
        return jsonify({'error': f"Failed to update record: {str(e)}"}), 500


@query_bp.route('/api/database/<table_name>/<doc_id>', methods=['DELETE'])
@token_required
def delete_database_record(current_user, table_name, doc_id):
    is_allowed, error_msg = check_table_access(current_user, table_name)
    if not is_allowed:
        return jsonify({'error': error_msg}), 403
        
    try:
        firebase_service.delete_record(table_name, doc_id)
        return jsonify({'message': 'Record deleted successfully'}), 200
    except ValueError as ve:
        return jsonify({'error': str(ve)}), 404
    except Exception as e:
        return jsonify({'error': f"Failed to delete record: {str(e)}"}), 500


# Saved Queries Endpoints
@query_bp.route('/api/saved-queries', methods=['GET'])
@token_required
def get_saved_queries(current_user):
    queries = SavedQuery.query.filter_by(user_id=current_user.id).order_by(SavedQuery.is_pinned.desc(), SavedQuery.created_at.desc()).all()
    return jsonify([q.to_dict() for q in queries]), 200


@query_bp.route('/api/saved-queries', methods=['POST'])
@token_required
def create_saved_query(current_user):
    data = request.get_json()
    if not data or not data.get('title') or not data.get('natural_query'):
        return jsonify({'error': 'Title and natural_query are required'}), 400
        
    saved = SavedQuery(
        user_id=current_user.id,
        title=data['title'].strip(),
        natural_query=data['natural_query'].strip(),
        is_pinned=data.get('is_pinned', False)
    )
    db.session.add(saved)
    db.session.commit()
    return jsonify({'message': 'Query saved successfully', 'query': saved.to_dict()}), 201


@query_bp.route('/api/saved-queries/<int:query_id>', methods=['PUT'])
@token_required
def update_saved_query(current_user, query_id):
    data = request.get_json()
    saved = SavedQuery.query.filter_by(id=query_id, user_id=current_user.id).first()
    if not saved:
        return jsonify({'error': 'Saved query not found'}), 404
        
    if 'title' in data:
        saved.title = data['title'].strip()
    if 'natural_query' in data:
        saved.natural_query = data['natural_query'].strip()
    if 'is_pinned' in data:
        saved.is_pinned = bool(data['is_pinned'])
        
    db.session.commit()
    return jsonify({'message': 'Saved query updated', 'query': saved.to_dict()}), 200


@query_bp.route('/api/saved-queries/<int:query_id>', methods=['DELETE'])
@token_required
def delete_saved_query(current_user, query_id):
    saved = SavedQuery.query.filter_by(id=query_id, user_id=current_user.id).first()
    if not saved:
        return jsonify({'error': 'Saved query not found'}), 404
        
    db.session.delete(saved)
    db.session.commit()
    return jsonify({'message': 'Saved query deleted'}), 200


# Conversation Management APIs
from models import Conversation, ChatMessage
from datetime import datetime, timedelta
import json

def auto_generate_title(prompt):
    clean = prompt.strip()
    lower = clean.lower()
    for prefix in ["show me ", "show ", "what are ", "what is ", "list ", "give me ", "which ", "how many ", "can you "]:
        if lower.startswith(prefix):
            clean = clean[len(prefix):]
            break
    words = clean.split()
    title = " ".join(words[:5]).title()
    return title if title else "Business Search"

def get_date_group(dt):
    now = datetime.utcnow()
    diff = now - dt
    if diff.days == 0 and now.day == dt.day:
        return "Today"
    elif diff.days <= 1 and (now.day - dt.day == 1 or diff.days == 1):
        return "Yesterday"
    else:
        return "Older"

@query_bp.route('/api/conversations', methods=['GET'])
@query_bp.route('/api/chat/conversations', methods=['GET'])
@token_required
def get_conversations(current_user):
    search_q = request.args.get('search', '').strip().lower()
    
    query = Conversation.query.filter_by(user_id=current_user.id)
    convs = query.order_by(Conversation.is_pinned.desc(), Conversation.updated_at.desc()).all()
    
    result_list = []
    for c in convs:
        c_dict = c.to_dict(include_messages=False)
        c_dict["date_group"] = get_date_group(c.updated_at)
        
        # Filter if search query provided
        if search_q:
            matches_title = search_q in c.title.lower()
            matches_msg = any(search_q in m.text.lower() for m in c.messages)
            if not (matches_title or matches_msg):
                continue
                
        result_list.append(c_dict)
        
    if request.path.startswith('/api/chat/'):
        return jsonify({'conversations': result_list, 'data': result_list}), 200
    return jsonify(result_list), 200

@query_bp.route('/api/conversations', methods=['POST'])
@query_bp.route('/api/chat/conversations', methods=['POST'])
@token_required
def create_conversation(current_user):
    data = request.get_json() or {}
    title = data.get('title', 'New Conversation').strip()
    
    conv = Conversation(
        user_id=current_user.id,
        title=title,
        is_pinned=False
    )
    db.session.add(conv)
    db.session.commit()
    
    return jsonify(conv.to_dict(include_messages=True)), 201

@query_bp.route('/api/conversations/<int:conv_id>', methods=['GET'])
@token_required
def get_conversation_detail(current_user, conv_id):
    conv = Conversation.query.filter_by(id=conv_id, user_id=current_user.id).first()
    if not conv:
        return jsonify({'error': 'Conversation not found'}), 404
    
    return jsonify(conv.to_dict(include_messages=True)), 200

@query_bp.route('/api/conversations/<int:conv_id>', methods=['PUT'])
@token_required
def update_conversation(current_user, conv_id):
    conv = Conversation.query.filter_by(id=conv_id, user_id=current_user.id).first()
    if not conv:
        return jsonify({'error': 'Conversation not found'}), 404
        
    data = request.get_json() or {}
    if 'title' in data:
        conv.title = data['title'].strip()
    if 'is_pinned' in data:
        conv.is_pinned = bool(data['is_pinned'])
        
    conv.updated_at = datetime.utcnow()
    db.session.commit()
    return jsonify(conv.to_dict(include_messages=False)), 200

@query_bp.route('/api/conversations/<int:conv_id>', methods=['DELETE'])
@token_required
def delete_conversation(current_user, conv_id):
    conv = Conversation.query.filter_by(id=conv_id, user_id=current_user.id).first()
    if not conv:
        return jsonify({'error': 'Conversation not found'}), 404
        
    db.session.delete(conv)
    db.session.commit()
    return jsonify({'message': 'Conversation deleted'}), 200

@query_bp.route('/api/conversations/<int:conv_id>/messages', methods=['POST'])
@token_required
def send_conversation_message(current_user, conv_id):
    conv = Conversation.query.filter_by(id=conv_id, user_id=current_user.id).first()
    if not conv:
        return jsonify({'error': 'Conversation not found'}), 404
        
    data = request.get_json() or {}
    natural_query = data.get('query', '').strip()
    if not natural_query:
        return jsonify({'error': 'Missing query string'}), 400
        
    # Auto-generate title if conversation is brand new or generic
    if conv.title == "New Conversation" or len(conv.messages) == 0:
        conv.title = auto_generate_title(natural_query)
        
    # Add User message
    user_msg = ChatMessage(
        conversation_id=conv.id,
        sender='user',
        text=natural_query
    )
    db.session.add(user_msg)
    
    # Build history context from existing messages in conversation
    history_ctx = []
    for m in conv.messages:
        history_ctx.append({
            "sender": m.sender,
            "text": m.text,
            "sql": m.sql
        })
        
    # Execute agent pipeline
    gemini_key = current_app.config.get('GEMINI_API_KEY')
    agent = NL2SQLAgent(api_key=gemini_key)
    result = agent.run(natural_query, current_user.role, history=history_ctx)
    
    # Save Bot reply message
    bot_msg = ChatMessage(
        conversation_id=conv.id,
        sender='bot',
        text=result.get('explanation') or ("Result found" if result['status'] == 'success' else result.get('error', 'Execution error')),
        sql=result.get('sql'),
        explanation=result.get('explanation'),
        chart_type=result.get('chart_type'),
        columns_json=json.dumps(result.get('columns', [])),
        data_json=json.dumps(result.get('data', [])),
        insights_json=json.dumps(result.get('insights', [])),
        metrics_json=json.dumps(result.get('metrics', {})),
        is_error=(result['status'] not in ['success', 'chat'])
    )
    db.session.add(bot_msg)
    conv.updated_at = datetime.utcnow()
    db.session.commit()
    
    return jsonify({
        "success": (result['status'] in ['success', 'chat']),
        "user_message": user_msg.to_dict(),
        "bot_message": bot_msg.to_dict(),
        "conversation": conv.to_dict(include_messages=False)
    }), 200


# ── Live Dataset Helper for Connected Database ──────────────────────────────

def get_live_company_dataset(current_user):
    """
    Fetches real-time products, sales, and customers directly from the company's active database adapter.
    If company connected ABC Retail, PostgreSQL, MySQL, SQL Server, Oracle, or Firestore,
    queries the live database tables without any dummy/mock data.
    """
    from services.adapters.adapter_factory import get_adapter_for_company
    company_id = current_user.company_id if current_user else None
    adapter = get_adapter_for_company(company_id)

    # 1. Fetch live products (join with inventory if table exists)
    prod_res = adapter.execute_query("""
        SELECT p.product_id, p.product_name, p.category, p.price,
               COALESCE(i.stock_quantity, 20) AS stock,
               COALESCE(i.reorder_level, 20) AS reorder_level
        FROM products p
        LEFT JOIN inventory i ON p.product_id = i.product_id
    """)
    if not prod_res.get("success") or not prod_res.get("data"):
        prod_res = adapter.execute_query("SELECT product_id, product_name, category, price, stock, 20 AS reorder_level FROM products")
    if not prod_res.get("success") or not prod_res.get("data"):
        prod_res = adapter.execute_query("SELECT product_id, product_name, category, price FROM products")
        if prod_res.get("success") and prod_res.get("data"):
            for row in prod_res["data"]:
                row["stock"] = row.get("stock", 20)
                row["reorder_level"] = row.get("reorder_level", 20)

    products = prod_res.get("data", [])

    # 2. Fetch live sales
    sales_res = adapter.execute_query("SELECT sale_id, product_id, customer_id, amount, quantity, region, sale_date FROM sales")
    sales = sales_res.get("data", [])

    # 3. Fetch live customers
    cust_res = adapter.execute_query("SELECT customer_id, customer_name, segment, join_date FROM customers")
    customers = cust_res.get("data", [])

    return {
        "products": products,
        "sales": sales,
        "customers": customers,
        "connection_name": adapter.connection_name,
        "db_type": adapter.db_type
    }


# ── Executive Analytics Endpoint (100% Live Connected Database) ─────────────

@query_bp.route('/api/analytics/summary', methods=['GET'])
@token_required
def get_analytics_summary(current_user):
    """
    Calculates executive high-level analytics directly from live connected company database.
    """
    data_bundle = get_live_company_dataset(current_user)
    products = data_bundle["products"]
    customers = data_bundle["customers"]
    sales = data_bundle["sales"]
    
    total_revenue = sum(float(s.get("amount", 0)) for s in sales)
    total_orders = len(sales)
    total_products = len(products)
    total_customers = len(customers)
    
    # Calculate revenue by region
    region_map = {}
    for s in sales:
        reg = s.get("region", "Unknown")
        region_map[reg] = region_map.get(reg, 0.0) + float(s.get("amount", 0))
        
    region_share = [{"region": k, "total_sales": round(v, 2)} for k, v in sorted(region_map.items(), key=lambda x: x[1], reverse=True)]
    top_region = region_share[0]["region"] if region_share else "N/A"
    
    # Calculate revenue by product
    prod_id_map = {p.get("product_id"): p.get("product_name") for p in products}
    prod_sales = {}
    for s in sales:
        pid = s.get("product_id")
        pname = prod_id_map.get(pid, f"Product #{pid}")
        prod_sales[pname] = prod_sales.get(pname, 0.0) + float(s.get("amount", 0))
        
    top_products = [{"product_name": k, "total_sales": round(v, 2)} for k, v in sorted(prod_sales.items(), key=lambda x: x[1], reverse=True)[:5]]
    top_product = top_products[0]["product_name"] if top_products else "N/A"
    
    # Monthly sales trend
    monthly_map = {}
    for s in sales:
        sdate = str(s.get("sale_date", ""))
        month_key = sdate[:7] if len(sdate) >= 7 else "2026-08"
        monthly_map[month_key] = monthly_map.get(month_key, 0.0) + float(s.get("amount", 0))
        
    monthly_trend = [{"month": k, "total_sales": round(v, 2)} for k, v in sorted(monthly_map.items())]
    
    # Low stock items
    low_stock = [p for p in products if int(p.get("stock", 0)) <= int(p.get("reorder_level", 20))]
    
    return jsonify({
        "success": True,
        "metrics": {
            "totalRevenue": round(total_revenue, 2),
            "totalOrders": total_orders,
            "totalProducts": total_products,
            "totalCustomers": total_customers,
            "topRegion": top_region,
            "topProduct": top_product
        },
        "regionShare": region_share,
        "topProducts": top_products,
        "monthlyTrend": monthly_trend,
        "lowStockCount": len(low_stock),
        "connection_info": {
            "name": data_bundle["connection_name"],
            "db_type": data_bundle["db_type"]
        }
    }), 200


# ── Live Executive Reports Endpoint (100% Live Connected Database) ──────────

@query_bp.route('/api/reports/data', methods=['GET'])
@token_required
def get_reports_data(current_user):
    """
    Computes 100% live executive reports from database collections (sales, products, customers).
    Returns real sales aggregates, top/lowest sellers, category breakdowns, regional market shares,
    and live inventory health valuation.
    """
    data_bundle = get_live_company_dataset(current_user)
    products = data_bundle["products"]
    customers = data_bundle["customers"]
    sales = data_bundle["sales"]

    prod_map = {p.get("product_id"): p for p in products}

    # 1. Real Sales Aggregation
    gross_revenue = sum(float(s.get("amount", 0)) for s in sales)
    total_orders = len(sales)
    total_units_sold = sum(int(s.get("quantity", 0)) for s in sales)
    avg_order_value = round(gross_revenue / total_orders, 2) if total_orders > 0 else 0.0

    # Sales by Product
    product_sales = {}
    for s in sales:
        pid = s.get("product_id")
        p = prod_map.get(pid, {})
        pname = p.get("product_name", f"Product #{pid}")
        cat = p.get("category", "General")
        price = float(p.get("price", 0))

        if pid not in product_sales:
            product_sales[pid] = {
                "product_id": pid,
                "product_name": pname,
                "category": cat,
                "price": price,
                "units_sold": 0,
                "total_sales": 0.0
            }
        product_sales[pid]["units_sold"] += int(s.get("quantity", 0))
        product_sales[pid]["total_sales"] += float(s.get("amount", 0))

    sorted_prod_sales = sorted(product_sales.values(), key=lambda x: x["total_sales"], reverse=True)
    for item in sorted_prod_sales:
        item["total_sales"] = round(item["total_sales"], 2)
        item["avg_price"] = round(item["total_sales"] / item["units_sold"], 2) if item["units_sold"] > 0 else item["price"]

    top_products = sorted_prod_sales[:5]
    lowest_products = sorted_prod_sales[-5:] if len(sorted_prod_sales) >= 5 else sorted_prod_sales

    # Sales by Category
    category_map = {}
    for s in sales:
        pid = s.get("product_id")
        p = prod_map.get(pid, {})
        cat = p.get("category", "Uncategorized")
        amt = float(s.get("amount", 0))
        qty = int(s.get("quantity", 0))

        if cat not in category_map:
            category_map[cat] = {"category": cat, "total_sales": 0.0, "units_sold": 0, "order_count": 0}
        category_map[cat]["total_sales"] += amt
        category_map[cat]["units_sold"] += qty
        category_map[cat]["order_count"] += 1

    category_breakdown = []
    for cat, data in sorted(category_map.items(), key=lambda x: x[1]["total_sales"], reverse=True):
        share_pct = round((data["total_sales"] / gross_revenue * 100), 1) if gross_revenue > 0 else 0
        category_breakdown.append({
            "category": cat,
            "total_sales": round(data["total_sales"], 2),
            "units_sold": data["units_sold"],
            "order_count": data["order_count"],
            "market_share_pct": share_pct
        })

    # 2. Real Regional Breakdown
    region_map = {}
    region_prod_map = {}
    for s in sales:
        reg = s.get("region", "Unknown")
        amt = float(s.get("amount", 0))
        qty = int(s.get("quantity", 0))
        pid = s.get("product_id")

        if reg not in region_map:
            region_map[reg] = {"region": reg, "total_sales": 0.0, "units_sold": 0, "order_count": 0}
            region_prod_map[reg] = {}
        region_map[reg]["total_sales"] += amt
        region_map[reg]["units_sold"] += qty
        region_map[reg]["order_count"] += 1

        pname = prod_map.get(pid, {}).get("product_name", f"Product #{pid}")
        region_prod_map[reg][pname] = region_prod_map[reg].get(pname, 0.0) + amt

    regional_breakdown = []
    for reg, data in sorted(region_map.items(), key=lambda x: x[1]["total_sales"], reverse=True):
        share_pct = round((data["total_sales"] / gross_revenue * 100), 1) if gross_revenue > 0 else 0
        best_product = max(region_prod_map[reg].items(), key=lambda x: x[1])[0] if region_prod_map.get(reg) else "N/A"
        regional_breakdown.append({
            "region": reg,
            "total_sales": round(data["total_sales"], 2),
            "units_sold": data["units_sold"],
            "order_count": data["order_count"],
            "avg_order_value": round(data["total_sales"] / data["order_count"], 2) if data["order_count"] > 0 else 0.0,
            "market_share_pct": share_pct,
            "top_product": best_product
        })

    # 3. Real Inventory & Supply Chain Health
    total_skus = len(products)
    total_stock_units = sum(int(p.get("stock", 0)) for p in products)
    inventory_valuation = round(sum(float(p.get("price", 0)) * int(p.get("stock", 0)) for p in products), 2)

    critical_low_stock = []
    healthy_stock_count = 0
    out_of_stock_count = 0

    for p in products:
        stock = int(p.get("stock", 0))
        reorder_threshold = int(p.get("reorder_level", 20))
        if stock == 0:
            out_of_stock_count += 1
            critical_low_stock.append({
                "product_id": p.get("product_id"),
                "product_name": p.get("product_name"),
                "category": p.get("category"),
                "price": float(p.get("price", 0)),
                "stock": stock,
                "status": "OUT OF STOCK",
                "urgency": "CRITICAL"
            })
        elif stock <= reorder_threshold:
            critical_low_stock.append({
                "product_id": p.get("product_id"),
                "product_name": p.get("product_name"),
                "category": p.get("category"),
                "price": float(p.get("price", 0)),
                "stock": stock,
                "status": f"LOW ({stock} units)",
                "urgency": "HIGH"
            })
        else:
            healthy_stock_count += 1

    # Category Stock Valuation
    cat_stock_map = {}
    for p in products:
        cat = p.get("category", "General")
        stock = int(p.get("stock", 0))
        val = float(p.get("price", 0)) * stock
        if cat not in cat_stock_map:
            cat_stock_map[cat] = {"category": cat, "sku_count": 0, "total_units": 0, "valuation": 0.0}
        cat_stock_map[cat]["sku_count"] += 1
        cat_stock_map[cat]["total_units"] += stock
        cat_stock_map[cat]["valuation"] += val

    category_inventory = [
        {
            "category": k,
            "sku_count": v["sku_count"],
            "total_units": v["total_units"],
            "valuation": round(v["valuation"], 2)
        }
        for k, v in sorted(cat_stock_map.items(), key=lambda x: x[1]["valuation"], reverse=True)
    ]

    return jsonify({
        "success": True,
        "generated_at": datetime.utcnow().isoformat(),
        "connection_info": {
            "name": data_bundle["connection_name"],
            "db_type": data_bundle["db_type"]
        },
        "sales_report": {
            "gross_revenue": round(gross_revenue, 2),
            "total_orders": total_orders,
            "total_units_sold": total_units_sold,
            "avg_order_value": avg_order_value,
            "top_products": top_products,
            "lowest_products": lowest_products,
            "category_breakdown": category_breakdown
        },
        "regional_report": {
            "regional_breakdown": regional_breakdown,
            "top_region": regional_breakdown[0]["region"] if regional_breakdown else "N/A",
            "top_region_revenue": regional_breakdown[0]["total_sales"] if regional_breakdown else 0.0
        },
        "inventory_report": {
            "total_skus": total_skus,
            "total_stock_units": total_stock_units,
            "inventory_valuation": inventory_valuation,
            "critical_low_stock": critical_low_stock,
            "critical_count": len(critical_low_stock),
            "out_of_stock_count": out_of_stock_count,
            "healthy_stock_count": healthy_stock_count,
            "category_inventory": category_inventory
        }
    }), 200

# ── Stock Alerts Endpoints (100% Live Connected Database) ───────────────────

@query_bp.route('/api/alerts/stock', methods=['GET'])
@token_required
def get_stock_alerts(current_user):
    """
    Computes proactive stock alerts directly from live connected database products and sales.
    """
    try:
        data_bundle = get_live_company_dataset(current_user)
        products = data_bundle["products"]
        sales    = data_bundle["sales"]

        # Aggregate total sales quantity per product_id
        sales_qty = {}
        sales_rev = {}
        for s in sales:
            pid = s.get("product_id")
            sales_qty[pid] = sales_qty.get(pid, 0) + int(s.get("quantity", 0))
            sales_rev[pid] = sales_rev.get(pid, 0.0) + float(s.get("amount", 0))

        # Rank products by sales quantity to find top sellers
        total_qty_list = sorted(sales_qty.values(), reverse=True)
        top_n = max(5, len(total_qty_list) // 3)
        top_threshold = total_qty_list[top_n - 1] if len(total_qty_list) >= top_n else 0

        alerts = []
        for p in products:
            pid          = p.get("product_id")
            stock        = int(p.get("stock", 0))
            reorder      = int(p.get("reorder_level", 20))
            qty_sold     = sales_qty.get(pid, 0)
            revenue      = sales_rev.get(pid, 0.0)
            is_top_seller = qty_sold >= top_threshold and qty_sold > 0

            # Classify severity
            if stock <= reorder:
                severity = "critical"
            elif stock <= reorder * 1.5:
                severity = "warning"
            else:
                severity = "healthy"

            # Priority score: top sellers with low stock get highest urgency
            priority_score = qty_sold * (3 if severity == "critical" else (2 if severity == "warning" else 0))

            # Stock gap
            gap = reorder - stock  # negative = above reorder level

            recommendation = ""
            if severity == "critical":
                recommendation = f"Immediate reorder required. Current stock ({stock}) is at or below reorder level ({reorder}). Place purchase order now to avoid stock-out."
            elif severity == "warning":
                recommendation = f"Stock approaching reorder level. Consider placing an order soon — {stock - reorder} units above threshold."
            else:
                recommendation = f"Stock is healthy at {stock} units, {stock - reorder} units above reorder level."

            alerts.append({
                "product_id":    pid,
                "product_name":  p.get("product_name"),
                "category":      p.get("category"),
                "current_stock": stock,
                "reorder_level": reorder,
                "stock_gap":     gap,
                "total_qty_sold": qty_sold,
                "total_revenue": round(revenue, 2),
                "is_top_seller": is_top_seller,
                "severity":      severity,
                "priority_score": priority_score,
                "recommendation": recommendation
            })

        # Sort: critical first, then warning, then healthy; within same severity, top sellers first
        severity_order = {"critical": 0, "warning": 1, "healthy": 2}
        alerts.sort(key=lambda a: (severity_order[a["severity"]], -a["priority_score"]))

        critical_count = sum(1 for a in alerts if a["severity"] == "critical")
        warning_count  = sum(1 for a in alerts if a["severity"] == "warning")
        healthy_count  = sum(1 for a in alerts if a["severity"] == "healthy")

        return jsonify({
            "alerts": alerts,
            "connection_info": {
                "name": data_bundle["connection_name"],
                "db_type": data_bundle["db_type"]
            },
            "summary": {
                "critical": critical_count,
                "warning":  warning_count,
                "healthy":  healthy_count,
                "total":    len(alerts)
            }
        }), 200

    except Exception as e:
        return jsonify({"error": f"Failed to compute stock alerts: {str(e)}"}), 500


@query_bp.route('/api/alerts/notifications', methods=['GET'])
@token_required
def get_notifications(current_user):
    """
    Returns real-time notifications for the bell icon directly from connected database.
    """
    try:
        data_bundle = get_live_company_dataset(current_user)
        products = data_bundle["products"]
        sales    = data_bundle["sales"]

        sales_qty = {}
        for s in sales:
            pid = s.get("product_id")
            sales_qty[pid] = sales_qty.get(pid, 0) + int(s.get("quantity", 0))

        total_qty_list = sorted(sales_qty.values(), reverse=True)
        top_n = max(5, len(total_qty_list) // 3)
        top_threshold = total_qty_list[top_n - 1] if len(total_qty_list) >= top_n else 0

        notifications = []
        for p in products:
            pid     = p.get("product_id")
            stock   = int(p.get("stock", 0))
            reorder = int(p.get("reorder_level", 20))
            qty     = sales_qty.get(pid, 0)
            is_top  = qty >= top_threshold and qty > 0

            if stock <= reorder:
                notifications.append({
                    "type": "critical",
                    "icon": "🔴",
                    "product_name": p.get("product_name"),
                    "message": f"{'🔥 Top seller — ' if is_top else ''}Stock critically low: {stock} units (reorder at {reorder})"
                })
            elif stock <= reorder * 1.5:
                notifications.append({
                    "type": "warning",
                    "icon": "🟡",
                    "product_name": p.get("product_name"),
                    "message": f"Stock approaching reorder level: {stock}/{reorder} units"
                })

        critical_count = sum(1 for n in notifications if n["type"] == "critical")
        warning_count  = sum(1 for n in notifications if n["type"] == "warning")

        return jsonify({
            "notifications": notifications,
            "unread_count": len(notifications),
            "critical_count": critical_count,
            "warning_count": warning_count
        }), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ── Configuration & Credentials Management ──────────────────────────────────

@query_bp.route('/api/settings/keys', methods=['GET'])
@token_required
def get_api_settings(current_user):
    """Returns status of LLM API and Firebase credentials."""
    gemini_key = os.getenv("GEMINI_API_KEY") or current_app.config.get("GEMINI_API_KEY")
    has_gemini = bool(gemini_key and len(gemini_key.strip()) > 5)
    masked_key = f"{gemini_key[:4]}...{gemini_key[-4:]}" if has_gemini else ""
    
    is_firestore_active = firebase_service.db_firestore is not None
    
    return jsonify({
        "gemini_configured": has_gemini,
        "gemini_masked_key": masked_key,
        "firestore_connected": is_firestore_active,
        "database_source": "Firebase Cloud Firestore" if is_firestore_active else "Firestore Local Storage Adapter",
        "total_products": len(firebase_service.get_all("products")),
        "total_sales": len(firebase_service.get_all("sales")),
        "total_customers": len(firebase_service.get_all("customers"))
    }), 200


@query_bp.route('/api/settings/keys', methods=['POST'])
@token_required
def save_api_settings(current_user):
    """Saves Gemini API key or Firebase configuration to runtime and .env file."""
    data = request.get_json() or {}
    gemini_key = data.get("gemini_api_key", "").strip()
    firebase_json = data.get("firebase_service_account", "").strip()
    
    env_file_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")
    env_vars = {}
    if os.path.exists(env_file_path):
        with open(env_file_path, "r", encoding="utf-8") as f:
            for line in f:
                if "=" in line and not line.strip().startswith("#"):
                    k, v = line.strip().split("=", 1)
                    env_vars[k] = v

    if gemini_key:
        os.environ["GEMINI_API_KEY"] = gemini_key
        current_app.config["GEMINI_API_KEY"] = gemini_key
        env_vars["GEMINI_API_KEY"] = gemini_key

    if firebase_json:
        try:
            parsed = json.loads(firebase_json)
            # Write to firebase_credentials.json in backend directory
            cred_file = os.path.join(os.path.dirname(os.path.dirname(__file__)), "firebase_credentials.json")
            with open(cred_file, "w", encoding="utf-8") as f:
                json.dump(parsed, f, indent=2)
            os.environ["FIREBASE_CREDENTIALS_PATH"] = cred_file
            env_vars["FIREBASE_CREDENTIALS_PATH"] = cred_file
            # Re-initialize firebase
            firebase_service.init_firebase()
        except Exception as e:
            return jsonify({"error": f"Invalid Firebase Service Account JSON: {str(e)}"}), 400

    # Write updated .env
    with open(env_file_path, "w", encoding="utf-8") as f:
        for k, v in env_vars.items():
            f.write(f"{k}={v}\n")

    return jsonify({
        "success": True,
        "message": "Credentials saved and reloaded into active memory!",
        "gemini_active": bool(os.getenv("GEMINI_API_KEY")),
        "firestore_connected": firebase_service.db_firestore is not None
    }), 200


