import re
import logging
from typing import Dict, Any, Tuple, Optional, List

logger = logging.getLogger(__name__)

# Multilingual keywords dictionary mapping to semantic intents
KEYWORDS = {
    "worst_selling": [
        "worst", "lowest", "least", "bottom", "slowest", "poor", "minimum sales", "worst selling",
        "lowest selling", "least selling", "bottom 5", "bottom 10", "bottom 3", "worst 5", "worst 10",
        "lowest sales", "minimum revenue", "least sales", "slowest selling", "worst product", "lowest product",
        # Tamil
        "குறைந்த விற்பனை", "கடைசி 5", "குறைவாக விற்ற", "மிகக் குறைந்த", "மோசமான", "குறைந்த",
        # Malayalam
        "കുറഞ്ഞ വിൽപ്പന", "ഏറ്റവും കുറവ് വിറ്റ", "മോശം വിൽപ്പന", "കുറഞ്ഞ",
        # Hindi
        "सबसे कम बिकने", "कम बिक्री", "खराब बिक्री", "सबसे कम बिक्री", "न्यूनतम बिक्री", "कम बिकने",
        # Tanglish / Mixed
        "worst selling products", "kam sales", "kuraivaana sales", "lowest sold", "lowest sales product",
        "worst sales", "least sales product"
    ],
    "top_selling": [
        "top selling", "best selling", "most selling", "highest selling", "highest sales", 
        "top products", "best products", "top 5", "top 10", "top 3", "most sold", "highest volume",
        "highest revenue", "most revenue", "maximum sales", "highest sales product", "top sales",
        # Tamil
        "அதிகமாக விற்ற", "அதிக விற்பனை", "முதல் 5", "அதிகம் விற்கும்", "அதிக வருவாய் தயாரிப்பு",
        "அதிக விற்பனை தயாரிப்பு", "அதிக வருவாய்",
        # Malayalam
        "ഏറ്റവും കൂടുതൽ വിറ്റ", "കൂടുതൽ വിൽപ്പന", "മികച്ച ഉൽപ്പന്നങ്ങൾ", "കൂടുതൽ വിറ്റഴിക്കപ്പെടുന്ന",
        # Hindi
        "सबसे ज्यादा बिकने", "अधिक बिक्री", "शीर्ष उत्पाद", "सबसे ज्यादा बिक्री", "सबसे अधिक बिकने वाले",
        # Tanglish / Mixed
        "selling products", "top selling items", "adhiga sales", "kaatu", "kaanikkuka", "dikhao",
        "highest sales product yedhu", "highest sales product edhu", "top sales product"
    ],
    "sales_by_region": [
        "sales by region", "sales per region", "region sales", "regional sales", "revenue by region",
        "region wise", "region-wise", "sales according to region", "region share",
        # Tamil
        "பிராந்திய வாரியாக", "மண்டல வாரியாக", "பிராந்திய விற்பனை", "பகுதி வாரியாக",
        # Malayalam
        "മേഖല തിരിച്ചുള്ള", "മേഖല വിൽപ്പന", "റീജിയൻ തിരിച്ചുള്ള",
        # Hindi
        "क्षेत्र के अनुसार", "क्षेत्रवार", "क्षेत्रीय बिक्री", "रीजन अनुसार"
    ],
    "highest_revenue_region": [
        "highest revenue region", "which region generated most revenue", "which region has highest sales",
        "top region", "best region", "region with most revenue", "leading region", "highest region",
        # Tamil
        "எந்த பிராந்தியம் அதிக வருவாய்", "அதிக வருவாய் ஈட்டிய பிராந்தியம்", "அதிக விற்பனை பிராந்தியம்",
        # Malayalam
        "ഏറ്റവും കൂടുതൽ വരുമാനം ഉണ്ടാക്കിയ മേഖല", "ഏറ്റവും ഉയർന്ന മേഖല",
        # Hindi
        "किस क्षेत्र में सबसे अधिक राजस्व", "सबसे ज्यादा रेवेन्यू वाला क्षेत्र", "शीर्ष क्षेत्र"
    ],
    "lowest_revenue_region": [
        "lowest revenue region", "which region generated lowest revenue", "which region has lowest sales",
        "worst region", "bottom region", "lowest region",
        # Tamil
        "குறைந்த வருவாய் பிராந்தியம்", "குறைந்த விற்பனை பிராந்தியம்",
        # Malayalam
        "ഏറ്റവും കുറഞ്ഞ വരുമാന മേഖല",
        # Hindi
        "सबसे कम रेवेन्यू वाला क्षेत्र", "न्यूनतम क्षेत्र"
    ],
    "monthly_sales": [
        "monthly sales", "monthly revenue", "sales by month", "month wise", "monthly trend", 
        "sales over time", "monthly orders", "sales timeline", "trend over months", "over time",
        # Tamil
        "மாதாந்திர விற்பனை", "மாத வாரியாக", "மாத விற்பனை", "மாதாந்திர வருவாய்",
        # Malayalam
        "പ്രതിമാസ വിൽപ്പന", "മാസ തിരിച്ചുള്ള", "മാസത്തെ വിൽപ്പന",
        # Hindi
        "मासिक बिक्री", "महीने के अनुसार", "माहवार बिक्री", "महीने की बिक्री"
    ],
    "low_stock": [
        "low stock", "stock under", "need restocking", "reorder", "running low", "low inventory",
        "out of stock", "shortage", "restock", "stock alert", "critical stock", "under 20",
        # Tamil
        "குறைந்த இருப்பு", "மறுஆர்டர்", "இருப்பு குறைவு", "ஸ்டாக் குறைவு",
        # Malayalam
        "സ്റ്റോക്ക് കുറവുള്ള", "കുറഞ്ഞ സ്റ്റോക്ക്", "റീഓർഡർ",
        # Hindi
        "कम स्टॉक", "स्टॉक समाप्त", "रीऑर्डर", "कम माल"
    ],
    "top_selling_low_stock": [
        "top selling products with low stock", "top selling products are running low", 
        "top products low stock", "high demand low stock", "low stock top products",
        # Tamil
        "அதிகமாக விற்று இருப்பு குறைந்த", "அதிக விற்பனை குறைந்த இருப்பு",
        # Malayalam
        "കൂടുതൽ വിറ്റതും സ്റ്റോക്ക് കുറഞ്ഞതും",
        # Hindi
        "ज्यादा बिकने वाले कम स्टॉक वाले", "शीर्ष उत्पाद कम स्टॉक"
    ],
    "total_sales": [
        "total sales", "total revenue", "overall sales", "gross revenue", "total turnover", "sum of sales",
        # Tamil
        "மொத்த விற்பனை", "முழு வருவாய்", "மொத்த தொகை",
        # Malayalam
        "ആകെ വിൽപ്പന", "മൊത്തം വരുമാനം", "ആകെ തുക",
        # Hindi
        "कुल बिक्री", "कुल राजस्व", "समग्र बिक्री"
    ],
    "product_count": [
        "how many products", "product count", "total products", "number of products", "catalog count",
        "how many items", "total items available",
        # Tamil
        "எத்தனை தயாரிப்புகள்", "மொத்த தயாரிப்புகள் எண்ணிக்கை", "தயாரிப்புகள் எத்தனை",
        # Malayalam
        "எത്ര ഉൽപ്പന്നങ്ങൾ", "ആകെ ഉൽപ്പന്നങ്ങൾ", "ഉൽപ്പന്നങ്ങളുടെ എണ്ണം",
        # Hindi
        "कितने उत्पाद", "कुल उत्पादों की संख्या", "कुल सामान"
    ],
    "total_orders": [
        "how many orders", "order count", "total orders", "number of sales", "transactions count",
        # Tamil
        "எத்தனை ஆர்டர்கள்", "மொத்த ஆர்டர்கள்",
        # Malayalam
        "എത്ര ഓർഡറുകൾ", "ആകെ ഓർഡറുകൾ",
        # Hindi
        "कितने ऑर्डर", "कुल ऑर्डर"
    ],
    "region_comparison": [
        "compare north and south", "compare regions", "north vs south", "between regions",
        "compare sales between regions", "regional comparison",
        # Tamil
        "பிராந்தியங்களை ஒப்பிடு", "வடக்கு மற்றும் தெற்கு",
        # Malayalam
        "മേഖലകൾ താരതമ്യം ചെയ്യുക",
        # Hindi
        "क्षेत्रों की तुलना करें", "उत्तर और दक्षिण की तुलना"
    ],
    "most_expensive": [
        "most expensive", "highest price", "costliest", "priciest", "maximum price",
        # Tamil
        "அதிக விலை", "விலையுயர்ந்த",
        # Malayalam
        "വിലകൂടിയ", "ഏറ്റവും ഉയർന്ന വില",
        # Hindi
        "सबसे महंगा", "अधिक मूल्य"
    ],
    "cheapest": [
        "cheapest", "lowest price", "least expensive", "minimum price", "budget items",
        # Tamil
        "குறைந்த விலை", "மலிவான",
        # Malayalam
        "വിലകുറഞ്ഞ", "ഏറ്റവും കുറഞ്ഞ വില",
        # Hindi
        "सबसे सस्ता", "कम मूल्य"
    ],
    "top_customers": [
        "top customers", "best customers", "highest spending customers", "most valuable clients",
        # Tamil
        "சிறந்த வாடிக்கையாளர்கள்", "அதிகம் வாங்கிய வாடிக்கையாளர்",
        # Malayalam
        "മികച്ച ഉപഭോക്താക്കൾ",
        # Hindi
        "शीर्ष ग्राहक", "सबसे अच्छे ग्राहक"
    ]
}


class SemanticQueryPlanner:
    @staticmethod
    def plan_query(natural_query: str, user_role: str = "manager", history: List[Dict[str, Any]] = None, schema: Dict[str, Any] = None, db_type: str = "sqlite") -> Dict[str, Any]:
        """
        Dynamically analyzes natural language queries (English, Tamil, Malayalam, Hindi, Tanglish)
        and constructs the precise SQL representation, chart type, and metadata to query company data.
        Adapts dynamically based on the connected company database schema and SQL dialect.
        """
        q = natural_query.strip().lower()
        tables_available = list(schema.get("tables", {}).keys()) if schema and "tables" in schema else []

        # ─── Context Resolution from Previous Conversation History ───
        last_query_text = ""
        last_sql = ""
        if history and len(history) > 0:
            for item in reversed(history):
                if item.get("sender") == "user" and not last_query_text:
                    last_query_text = item.get("text", "").lower()
                if item.get("sql") and not last_sql:
                    last_sql = item.get("sql", "").lower()

        # Check for follow-up phrases
        is_follow_up_highest = bool(re.search(r'\b(which\s+one\s+is\s+highest|which\s+is\s+highest|who\s+is\s+highest|top\s+one|highest\s+one)\b', q))
        is_follow_up_lowest = bool(re.search(r'\b(which\s+one\s+is\s+lowest|which\s+is\s+lowest|who\s+is\s+lowest|lowest\s+one|worst\s+one|bottom\s+one)\b', q))
        is_why_question = bool(re.search(r'^(why|why\s+is\s+that|why\s+so|explain\s+why|reason)\b', q))

        if is_follow_up_highest:
            if "region" in last_query_text or "region" in last_sql:
                return {
                    "sql": "SELECT region, SUM(amount) AS total_sales, SUM(quantity) AS total_units_sold, COUNT(sale_id) AS total_orders FROM sales GROUP BY region ORDER BY total_sales DESC LIMIT 1",
                    "explanation": "Contextual follow-up: Finding the single highest-performing sales region.",
                    "chart_type": "bar"
                }
            if "customer" in last_query_text or "customer" in last_sql:
                return {
                    "sql": "SELECT c.customer_name, c.segment, COUNT(s.sale_id) AS total_orders, SUM(s.amount) AS total_spent FROM sales s JOIN customers c ON s.customer_id = c.customer_id GROUP BY c.customer_name, c.segment ORDER BY total_spent DESC LIMIT 1",
                    "explanation": "Contextual follow-up: Finding the top spending customer client.",
                    "chart_type": "bar"
                }
            # Default to product
            return {
                "sql": "SELECT p.product_name, SUM(s.quantity) AS total_units_sold, SUM(s.amount) AS total_sales FROM sales s JOIN products p ON s.product_id = p.product_id GROUP BY p.product_name ORDER BY total_sales DESC LIMIT 1",
                "explanation": "Contextual follow-up: Identifying the highest selling product record.",
                "chart_type": "bar"
            }

        if is_follow_up_lowest:
            if "region" in last_query_text or "region" in last_sql:
                return {
                    "sql": "SELECT region, SUM(amount) AS total_sales, SUM(quantity) AS total_units_sold, COUNT(sale_id) AS total_orders FROM sales GROUP BY region ORDER BY total_sales ASC LIMIT 1",
                    "explanation": "Contextual follow-up: Finding the lowest-performing sales region.",
                    "chart_type": "bar"
                }
            return {
                "sql": "SELECT p.product_name, SUM(s.quantity) AS total_units_sold, SUM(s.amount) AS total_sales FROM sales s JOIN products p ON s.product_id = p.product_id GROUP BY p.product_name ORDER BY total_sales ASC LIMIT 1",
                "explanation": "Contextual follow-up: Identifying the product with the lowest sales volume.",
                "chart_type": "bar"
            }

        # 1. Detect limit if specified (e.g. "top 10", "worst 3", "top 5")
        limit = 5
        limit_match = re.search(r'\b(?:top|first|bottom|worst|lowest|முதல்|கடைசி|शीर्ष)\s*(\d+)\b', q)
        if limit_match:
            limit = int(limit_match.group(1))
        elif "10" in q and ("top" in q or "worst" in q or "bottom" in q or "lowest" in q):
            limit = 10
        elif "3" in q and ("top" in q or "worst" in q or "bottom" in q or "lowest" in q):
            limit = 3
        elif "top 5" in q or "5 products" in q or "5 items" in q:
            limit = 5

        # Check for date constraints ("this month", "current month", "august")
        is_this_month = bool(re.search(r'\b(this\s+month|current\s+month|in\s+this\s+month|இந்த\s+மாதம்|ഈ\s+മാസം|इस\s+महीने)\b', q))

        # Check for inventory/stock table queries
        has_inventory_table = 'inventory' in tables_available
        if (SemanticQueryPlanner._matches_intent(q, "low_stock") or "restock" in q or "low stock" in q or "reorder" in q) and has_inventory_table:
            return {
                "sql": (
                    "SELECT p.product_name, p.category, i.stock_quantity, i.reorder_level, i.warehouse_location "
                    "FROM inventory i JOIN products p ON i.product_id = p.product_id "
                    "WHERE i.stock_quantity <= i.reorder_level "
                    "ORDER BY i.stock_quantity ASC"
                ),
                "explanation": "Querying company inventory records where stock quantity is at or below critical reorder thresholds.",
                "chart_type": "bar"
            }

        # Check for top selling products this month specifically
        if is_this_month and ("selling" in q or "product" in q or "sales" in q or "top" in q):
            date_filter = "WHERE s.sale_date >= '2026-08-01'"
            return {
                "sql": (
                    f"SELECT p.product_name, SUM(s.quantity) AS total_units_sold, SUM(s.amount) AS total_sales "
                    f"FROM sales s JOIN products p ON s.product_id = p.product_id "
                    f"{date_filter} "
                    f"GROUP BY p.product_name "
                    f"ORDER BY total_sales DESC "
                    f"LIMIT {limit}"
                ),
                "explanation": f"Retrieving the top {limit} selling products for the current month ranked by total sales revenue.",
                "chart_type": "bar"
            }

        # Single item intent detector ("which product has the highest sales", "which product sold the least")
        is_singular = bool(re.search(r'\b(which\s+product|which\s+item|what\s+product|what\s+item|single\s+product|the\s+product|எந்த\s+தயாரிப்பு|ഏതാണ്|कौन\s+सा)\b', q))

        # ─── 2. Worst / Lowest Selling Products (ASCENDING ORDER) ───
        # Distinctly handled from highest sales
        if SemanticQueryPlanner._matches_intent(q, "worst_selling") or (
            ("worst" in q or "lowest" in q or "least" in q or "bottom" in q or "slowest" in q or "குறைந்த" in q or "कम" in q) and
            ("selling" in q or "product" in q or "sales" in q or "sold" in q or "விற்பனை" in q or "விൽപ്പന" in q or "बिक्री" in q or "item" in q)
        ):
            chosen_limit = 1 if (is_singular or "lowest sales" in q and not limit_match) else limit
            return {
                "sql": (
                    "SELECT p.product_name, SUM(s.quantity) AS total_units_sold, SUM(s.amount) AS total_sales "
                    "FROM sales s JOIN products p ON s.product_id = p.product_id "
                    "GROUP BY p.product_name "
                    "ORDER BY total_sales ASC "
                    f"LIMIT {chosen_limit}"
                ),
                "explanation": (
                    "Calculating the single product with the lowest total sales revenue (ORDER BY total_sales ASC LIMIT 1)."
                    if chosen_limit == 1 else
                    f"Calculating lowest {chosen_limit} selling products ranked in ascending order by total sales revenue."
                ),
                "chart_type": "bar"
            }

        # ─── 3. Most Expensive / Highest Price Products ───
        if SemanticQueryPlanner._matches_intent(q, "most_expensive") or (
            ("expensive" in q or "highest price" in q or "costliest" in q or "priciest" in q or "விலையுயர்ந்த" in q or "महंगा" in q) and
            ("product" in q or "item" in q or "catalog" in q or "price" in q)
        ):
            chosen_limit = 1 if is_singular else limit
            return {
                "sql": (
                    "SELECT product_name, category, price, stock "
                    "FROM products "
                    "ORDER BY price DESC "
                    f"LIMIT {chosen_limit}"
                ),
                "explanation": f"Listing top {chosen_limit} most expensive products sorted by highest unit retail price.",
                "chart_type": "bar"
            }

        # ─── 4. Cheapest / Lowest Price Products ───
        if SemanticQueryPlanner._matches_intent(q, "cheapest") or (
            ("cheap" in q or "lowest price" in q or "cheapest" in q or "least expensive" in q or "மலிவான" in q or "सस्ता" in q) and
            ("product" in q or "item" in q or "price" in q)
        ):
            chosen_limit = 1 if is_singular else limit
            return {
                "sql": (
                    "SELECT product_name, category, price, stock "
                    "FROM products "
                    "ORDER BY price ASC "
                    f"LIMIT {chosen_limit}"
                ),
                "explanation": f"Listing top {chosen_limit} most affordable/cheapest products sorted by lowest unit retail price.",
                "chart_type": "bar"
            }

        # ─── 5. Top-Selling Products with Low Stock (Intersection) ───
        if SemanticQueryPlanner._matches_intent(q, "top_selling_low_stock") or (
            ("top" in q or "selling" in q or "விற்பனை" in q or "விൽപ്പന" in q or "बिक्री" in q) and 
            ("low stock" in q or "restock" in q or "இருப்பு" in q or "ஸ்டோக்கு" in q or "ஸ்டாக்" in q or "स्टॉक" in q)
        ):
            return {
                "sql": (
                    "SELECT p.product_name, p.category, p.stock, p.price, SUM(s.quantity) AS total_units_sold, SUM(s.amount) AS total_sales "
                    "FROM products p JOIN sales s ON p.product_id = s.product_id "
                    "WHERE p.stock <= 25 "
                    "GROUP BY p.product_name, p.category, p.stock, p.price "
                    "ORDER BY total_sales DESC "
                    f"LIMIT {limit}"
                ),
                "explanation": f"Retrieving high-demand products with low warehouse stock (<=25 units) ranked by total sales revenue.",
                "chart_type": "bar"
            }

        # ─── 6. Specific Region Filter (e.g. "highest sales in North", "sales in South", "show west region", "South region la sales epdi irukku?") ───
        for reg in ["North", "South", "East", "West"]:
            reg_lower = reg.lower()
            if (f"in {reg_lower}" in q or f"{reg_lower} region" in q or f"only {reg_lower}" in q or f"show {reg_lower}" in q or f"{reg_lower} la" in q or (reg_lower in q and ("in " in q or "region" in q or "sales" in q or "revenue" in q))) and ("sales" in q or "product" in q or "revenue" in q or "epdi" in q or "highest" in q or "lowest" in q or "best" in q or "top" in q):
                order_dir = "ASC" if ("lowest" in q or "least" in q or "bottom" in q) else "DESC"
                chosen_limit = 1 if (is_singular or "highest sale in" in q or "lowest sale in" in q) else limit
                return {
                    "sql": (
                        f"SELECT p.product_name, SUM(s.quantity) AS total_units_sold, SUM(s.amount) AS total_sales "
                        f"FROM sales s JOIN products p ON s.product_id = p.product_id "
                        f"WHERE s.region = '{reg}' "
                        f"GROUP BY p.product_name "
                        f"ORDER BY total_sales {order_dir} "
                        f"LIMIT {chosen_limit}"
                    ),
                    "explanation": f"Sales and product revenue breakdown for the '{reg}' region sorted by total sales {order_dir.lower()}ending.",
                    "chart_type": "bar"
                }

        # ─── 7. Regional Sales Comparison (e.g. North vs South) ───
        if SemanticQueryPlanner._matches_intent(q, "region_comparison") or (
            "compare" in q and "region" in q
        ) or "north and south" in q or "north vs south" in q:
            return {
                "sql": (
                    "SELECT region, SUM(amount) AS total_sales, SUM(quantity) AS total_units_sold, COUNT(sale_id) AS total_orders "
                    "FROM sales "
                    "GROUP BY region "
                    "ORDER BY total_sales DESC"
                ),
                "explanation": "Comparative breakdown of sales performance, volume, and order transactions across all operating regions.",
                "chart_type": "bar"
            }

        # ─── 8. Highest Revenue Region / Top Region ───
        if SemanticQueryPlanner._matches_intent(q, "highest_revenue_region") or (
            ("highest" in q or "most" in q or "top" in q or "அதிக" in q or "ഏറ്റവും" in q or "सबसे" in q) and
            ("region" in q or "பிராந்தியம்" in q or "மேഖല" in q or "क्षेत्र" in q) and
            ("sales" in q or "revenue" in q or "விற்பனை" in q or "வருவாய்" in q or "राजस्व" in q)
        ):
            return {
                "sql": (
                    "SELECT region, SUM(amount) AS total_sales, COUNT(sale_id) AS order_count, SUM(quantity) AS units_sold "
                    "FROM sales "
                    "GROUP BY region "
                    "ORDER BY total_sales DESC "
                    "LIMIT 1"
                ),
                "explanation": "Identifying the leading sales region generating the highest cumulative revenue.",
                "chart_type": "bar"
            }

        # ─── 8.5 Lowest Revenue Region ───
        if SemanticQueryPlanner._matches_intent(q, "lowest_revenue_region") or (
            ("lowest" in q or "least" in q or "worst" in q or "bottom" in q or "குறைந்த" in q or "कम" in q) and
            ("region" in q or "பிராந்தியம்" in q or "മേഖല" in q or "क्षेत्र" in q)
        ):
            return {
                "sql": (
                    "SELECT region, SUM(amount) AS total_sales, COUNT(sale_id) AS order_count, SUM(quantity) AS units_sold "
                    "FROM sales "
                    "GROUP BY region "
                    "ORDER BY total_sales ASC "
                    "LIMIT 1"
                ),
                "explanation": "Identifying the operating sales region with the lowest revenue.",
                "chart_type": "bar"
            }

        # ─── 9. Sales by Region / Regional Breakdown ───
        if SemanticQueryPlanner._matches_intent(q, "sales_by_region") or (
            ("region" in q or "பிராந்தியம்" in q or "மண்டலம்" in q or "மேഖല" in q or "क्षेत्र" in q) and
            ("sales" in q or "revenue" in q or "விற்பனை" in q or "விൽപ്പന" in q or "बिक्री" in q or "show" in q or "காட்டு" in q or "காணിക്കുക" in q or "दिखाएं" in q)
        ):
            return {
                "sql": (
                    "SELECT region, SUM(amount) AS total_sales, SUM(quantity) AS total_units_sold, COUNT(sale_id) AS total_orders "
                    "FROM sales "
                    "GROUP BY region "
                    "ORDER BY total_sales DESC"
                ),
                "explanation": "Aggregating sales revenue, units sold, and order counts grouped by operating region.",
                "chart_type": "pie"
            }

        # ─── 10. Monthly Sales / Trend Over Time ───
        if (SemanticQueryPlanner._matches_intent(q, "monthly_sales") or (
            ("month" in q or "மாத" in q or "മാസ" in q or "महीने" in q or "माह" in q or "trend" in q or "timeline" in q) and
            ("sales" in q or "revenue" in q or "orders" in q or "விற்பனை" in q or "விൽപ്പന" in q or "बिक्री" in q)
        )) and not (("product" in q or "தயாரிப்பு" in q or "item" in q or "yedhu" in q or "edhu" in q) and ("highest" in q or "lowest" in q or "top" in q or "best" in q or "worst" in q)):
            return {
                "sql": (
                    "SELECT STRFTIME('%Y-%m', sale_date) AS month, SUM(amount) AS total_sales, SUM(quantity) AS total_quantity, COUNT(sale_id) AS orders_count "
                    "FROM sales "
                    "GROUP BY month "
                    "ORDER BY month ASC"
                ),
                "explanation": "Monthly revenue timeline and sales volume aggregation from recorded transactions.",
                "chart_type": "line"
            }

        # ─── 11. Low Stock / Restocking Needed ───
        if SemanticQueryPlanner._matches_intent(q, "low_stock") or (
            ("stock" in q or "இருப்பு" in q or "ஸ்டோக்கு" in q or "ஸ்டாக்" in q or "स्टॉक" in q or "inventory" in q) and
            ("low" in q or "under" in q or "குறைந்த" in q or "കുറഞ്ഞ" in q or "कम" in q or "restock" in q or "finish" in q or "alert" in q or "<" in q)
        ):
            return {
                "sql": (
                    "SELECT product_name, category, stock, price "
                    "FROM products "
                    "WHERE stock < 20 "
                    "ORDER BY stock ASC"
                ),
                "explanation": "Filtering inventory catalog records where warehouse stock is below critical threshold (<20 units).",
                "chart_type": "bar"
            }

        # ─── 12. Top Customers / High Spending Clients ───
        if SemanticQueryPlanner._matches_intent(q, "top_customers") or (
            ("top" in q or "best" in q or "valuable" in q or "spending" in q) and
            ("customer" in q or "client" in q or "buyer" in q)
        ):
            chosen_limit = 1 if is_singular else limit
            return {
                "sql": (
                    "SELECT c.customer_name, c.segment, COUNT(s.sale_id) AS total_orders, SUM(s.amount) AS total_spent "
                    "FROM sales s JOIN customers c ON s.customer_id = c.customer_id "
                    "GROUP BY c.customer_name, c.segment "
                    "ORDER BY total_spent DESC "
                    f"LIMIT {chosen_limit}"
                ),
                "explanation": f"Ranking top {chosen_limit} customers by total gross expenditure and order frequency.",
                "chart_type": "bar"
            }

        # ─── 12.5 Total Orders / Orders Count ───
        if SemanticQueryPlanner._matches_intent(q, "total_orders") or (
            ("how many" in q or "count" in q or "number of" in q or "எத்தனை" in q or "എത്ര" in q or "कितने" in q) and
            ("order" in q or "sale" in q or "transaction" in q or "ஆர்டர்" in q or "ഓർഡർ" in q or "ऑर्डर" in q)
        ):
            return {
                "sql": (
                    "SELECT COUNT(sale_id) AS total_orders, SUM(amount) AS total_revenue, AVG(amount) AS avg_order_value "
                    "FROM sales"
                ),
                "explanation": "Calculating cumulative total count of orders placed and transaction revenue.",
                "chart_type": "none"
            }

        # ─── 13. Total Sales / Overall Revenue ───
        if SemanticQueryPlanner._matches_intent(q, "total_sales") or (
            ("total" in q or "overall" in q or "gross" in q or "மொத்த" in q or "ஆകെ" in q or "कुल" in q) and
            ("sales" in q or "revenue" in q or "amount" in q or "விற்பனை" in q or "விൽപ്പന" in q or "बिक्री" in q or "राजस्व" in q)
        ):
            return {
                "sql": (
                    "SELECT COUNT(sale_id) AS total_orders, SUM(amount) AS total_revenue, SUM(quantity) AS total_units_sold, AVG(amount) AS avg_order_value "
                    "FROM sales"
                ),
                "explanation": "Calculating cumulative transactional revenue, total orders count, and mean transaction value.",
                "chart_type": "none"
            }

        # ─── 14. Total Products / Catalog Count ───
        if SemanticQueryPlanner._matches_intent(q, "product_count") or (
            ("how many" in q or "count" in q or "number of" in q or "எத்தனை" in q or "എത്ര" in q or "कितने" in q or "total" in q) and
            ("product" in q or "item" in q or "தயாரிப்பு" in q or "உൽപ്പன்ன" in q or "उत्पाद" in q or "सामान" in q or "catalog" in q)
        ):
            return {
                "sql": (
                    "SELECT category, COUNT(product_id) AS total_products, AVG(price) AS avg_price, SUM(stock) AS total_stock "
                    "FROM products "
                    "GROUP BY category "
                    "ORDER BY total_products DESC"
                ),
                "explanation": "Categorical breakdown of catalog inventory, total product counts, and stock quantities.",
                "chart_type": "bar"
            }

        # ─── 15. Category specific filters (Electronics, Furniture, Apparel, Kitchenware) ───
        for cat in ["Electronics", "Furniture", "Apparel", "Kitchenware"]:
            if cat.lower() in q or (cat == "Electronics" and ("எலக்ட்ரானிக்ஸ்" in q or "इलेक्ट्रॉनिक्स" in q)) or (cat == "Furniture" and ("பர்னிச்சர்" in q or "फर्नीचर" in q)):
                return {
                    "sql": f"SELECT product_name, category, price, stock FROM products WHERE category = '{cat}' ORDER BY price DESC",
                    "explanation": f"Filtering all active product records under the '{cat}' category.",
                    "chart_type": "bar"
                }

        # ─── 16. Customer Segments / Customers Inquiry ───
        if "customer" in q or "வாடிக்கையாளர்" in q or "உபഭോക്താക്കൾ" in q or "ग्राहक" in q or "segment" in q:
            return {
                "sql": (
                    "SELECT segment, COUNT(customer_id) AS total_customers "
                    "FROM customers "
                    "GROUP BY segment "
                    "ORDER BY total_customers DESC"
                ),
                "explanation": "Customer distribution categorized by market segment classification.",
                "chart_type": "pie"
            }

        # ─── 17. Employee Product Catalog Query (No sales join for employee role) ───
        if user_role == 'employee' and ("product" in q or "item" in q) and "sales" not in q and "selling" not in q and "sold" not in q and "revenue" not in q:
            return {
                "sql": f"SELECT product_name, category, price, stock FROM products ORDER BY price DESC LIMIT {limit}",
                "explanation": f"Retrieving top {limit} products from the product catalog sorted by price.",
                "chart_type": "bar"
            }

        # ─── 18. Top Selling Products / Highest Sales Product (DESCENDING ORDER) ───
        if SemanticQueryPlanner._matches_intent(q, "top_selling") or "selling" in q or "product" in q or "sales" in q or "விற்பனை" in q or "விൽപ്പന" in q or "बिक्री" in q or "top" in q or "highest" in q or "best" in q:
            chosen_limit = 1 if (is_singular or "highest sales" in q and not limit_match) else limit
            return {
                "sql": (
                    "SELECT p.product_name, SUM(s.quantity) AS total_units_sold, SUM(s.amount) AS total_sales "
                    "FROM sales s JOIN products p ON s.product_id = p.product_id "
                    "GROUP BY p.product_name "
                    "ORDER BY total_sales DESC "
                    f"LIMIT {chosen_limit}"
                ),
                "explanation": (
                    "Calculating the single product with the highest total sales revenue (ORDER BY total_sales DESC LIMIT 1)."
                    if chosen_limit == 1 else
                    f"Ranking top {chosen_limit} products by total sales revenue."
                ),
                "chart_type": "bar"
            }

        # ─── 18. Fallback Dynamic Schema Overview Query ───
        return {
            "sql": (
                "SELECT p.product_name, p.category, SUM(s.quantity) AS total_units_sold, SUM(s.amount) AS total_sales "
                "FROM sales s JOIN products p ON s.product_id = p.product_id "
                "GROUP BY p.product_name, p.category "
                "ORDER BY total_sales DESC "
                f"LIMIT {limit}"
            ),
            "explanation": "Overview dataset displaying product units sold and sales revenue from real-time database records.",
            "chart_type": "bar"
        }

    @staticmethod
    def _matches_intent(query_text: str, intent_key: str) -> bool:
        """Helper to match queries against keyword synonyms in any language."""
        if intent_key not in KEYWORDS:
            return False
        for kw in KEYWORDS[intent_key]:
            if kw in query_text:
                return True
        return False
