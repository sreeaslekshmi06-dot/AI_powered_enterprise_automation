import sqlglot
from sqlglot import exp

class SQLValidationError(Exception):
    pass

class SQLSecurityValidator:
    @staticmethod
    def clean_query(sql_query: str) -> str:
        """Strips leading/trailing whitespaces and trailing semicolon."""
        query = sql_query.strip()
        if query.endswith(';'):
            query = query[:-1].strip()
        return query

    @staticmethod
    def validate_query(sql_query: str, user_role: str = "manager", user_permissions: dict = None) -> bool:
        """
        Validates that the SQL query is a read-only SELECT query,
        does not contain malicious operations (injection, drop, etc.),
        and strictly enforces multi-tenant role-based and granular user table permissions.
        """
        cleaned_sql = SQLSecurityValidator.clean_query(sql_query)

        # 1. Lexical checks
        if ';' in cleaned_sql:
            raise SQLValidationError("Execution blocked: Multiple statements detected (semicolons are forbidden).")

        # Block SQL comment characters to prevent comment injection
        if '--' in cleaned_sql or '/*' in cleaned_sql or '*/' in cleaned_sql:
            raise SQLValidationError("Execution blocked: SQL comment characters are forbidden.")

        # 2. Parse AST using sqlglot (support SQLite dialect and Postgres dialect)
        expression = None
        for dialect in ["sqlite", "postgres", "mysql", "tsql", "oracle"]:
            try:
                expression = sqlglot.parse_one(cleaned_sql, read=dialect)
                if expression:
                    break
            except Exception:
                continue

        if not expression:
            # Fallback simple validation if sqlglot parser struggles with specific dialect extensions
            if not cleaned_sql.upper().startswith("SELECT"):
                raise SQLValidationError("Execution blocked: Only SELECT statements are permitted.")
            return True

        # Ensure the root expression is a SELECT or UNION of SELECTs
        if not expression.find(exp.Select) and not isinstance(expression, (exp.Select, exp.Union)):
            raise SQLValidationError("Execution blocked: Only SELECT statements are permitted.")

        # Recursively search for forbidden write operations in the AST
        forbidden_nodes = tuple(
            node for node in [
                getattr(exp, 'Insert', None),
                getattr(exp, 'Update', None),
                getattr(exp, 'Delete', None),
                getattr(exp, 'Drop', None),
                getattr(exp, 'Alter', None),
                getattr(exp, 'Create', None),
                getattr(exp, 'Truncate', None),
                getattr(exp, 'Command', None)
            ] if node is not None
        )
        for node in expression.walk():
            if isinstance(node, forbidden_nodes):
                raise SQLValidationError(f"Execution blocked: Unauthorized write operation '{node.__class__.__name__}' detected.")

        # Check for system function calls
        for func in expression.find_all(exp.Anonymous):
            func_name = func.name.lower()
            if func_name in ['pg_sleep', 'pg_read_file', 'pg_write_file', 'pg_ls_dir', 'current_setting', 'xp_cmdshell']:
                raise SQLValidationError(f"Execution blocked: System function call '{func_name}' is forbidden.")

        # 3. Role-Based Table Access Control (RBAC) & Granular Permission Enforcement
        tables_referenced = []
        for table in expression.find_all(exp.Table):
            tables_referenced.append(table.name.lower())

        # Disallow administrative/security tables from user query access
        admin_tables = ['users', 'user', 'audit_log', 'audit_logs', 'query_history', 'user_permissions', 'user_permission', 'companies', 'company', 'company_databases']
        for table_name in tables_referenced:
            if table_name in admin_tables:
                raise SQLValidationError(
                    f"Access Denied: The system administrative table '{table_name}' cannot be queried directly."
                )

        # 1. Admin role always has full query permissions to all business tables
        if user_role == 'admin':
            return True

        # 2. Enforce fine-grained user permissions if provided
        if user_permissions and isinstance(user_permissions, dict):
            if any(t in ['customers', 'customer', 'clients'] for t in tables_referenced):
                if not user_permissions.get('can_access_customers', True if user_role == 'manager' else False):
                    raise SQLValidationError("Access Denied: You don't have permission to access customer data.")
            if any(t in ['sales', 'orders', 'transactions'] for t in tables_referenced):
                if not user_permissions.get('can_access_sales', True if user_role == 'manager' else False):
                    raise SQLValidationError("Access Denied: You don't have permission to access sales transaction data.")
            if any(t in ['products', 'product', 'items'] for t in tables_referenced):
                if not user_permissions.get('can_access_products', True):
                    raise SQLValidationError("Access Denied: You don't have permission to access product catalog data.")
            if any(t in ['inventory', 'stock'] for t in tables_referenced):
                if not user_permissions.get('can_access_stock', True):
                    raise SQLValidationError("Access Denied: You don't have permission to access inventory stock data.")
            if any(t in ['regions', 'region'] for t in tables_referenced):
                if not user_permissions.get('can_access_regions', True):
                    raise SQLValidationError("Access Denied: You don't have permission to access regional sales data.")

        # 3. Default role-based restrictions for employee role without explicit permissions
        elif user_role == 'employee':
            if any(t in ['customers', 'customer', 'clients'] for t in tables_referenced):
                raise SQLValidationError("Access Denied: The 'employee' role does not have permission to access 'customers' data.")
            if any(t in ['sales', 'orders', 'transactions'] for t in tables_referenced):
                raise SQLValidationError("Access Denied: The 'employee' role does not have permission to access 'sales' transaction data.")

        return True
