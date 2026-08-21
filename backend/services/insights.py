import json
import logging

logger = logging.getLogger(__name__)

class BusinessInsightsGenerator:
    @staticmethod
    def generate_insights(sql_query: str, data_rows: list, natural_query: str, api_key: str = None) -> list:
        """
        Generates actionable, quantitative business insights calculated directly from the query result rows.
        If Gemini LLM is available, uses the prompt; otherwise computes dynamic rule-based insights directly from the actual values.
        """
        if not data_rows:
            return [
                "No matching data was found in the connected Firestore database for this query criteria.",
                "Review the search parameters or check if database collections contain relevant records.",
                "All database queries run against real-time Firestore collections."
            ]

        # Use first 15 rows for context size safety
        truncated_rows = data_rows[:15]
        
        is_valid_gemini_key = bool(api_key and api_key.startswith("AIzaSy") and len(api_key) > 20)
        if is_valid_gemini_key:
            try:
                from google import genai
                from google.genai import types
                client = genai.Client(api_key=api_key)
                prompt = (
                    "You are a professional business intelligence analyst and corporate consultant.\n"
                    f"Analyze this query and the EXACT resulting data rows from our database:\n\n"
                    f"User Query: {natural_query}\n"
                    f"SQL Executed: {sql_query}\n"
                    f"Returned Rows: {json.dumps(truncated_rows, default=str)}\n\n"
                    "Generate exactly 3 high-value, factual business insights strictly based on the real numbers and names in the returned data rows.\n"
                    "Rules:\n"
                    "1. Return ONLY a valid JSON list of 3 strings. No markdown backticks (like ```json) outside the JSON.\n"
                    "2. Use markdown bolding (**bold text**) for metrics, numbers, product names, or percentages.\n"
                    "3. Do NOT invent or hallucinate any numbers. Every number must come directly from the returned dataset.\n"
                    "4. If the user asked for the lowest sales, explicitly describe the lowest item as lowest (do NOT call it 'leading' or 'highest')."
                )
                
                response = client.models.generate_content(
                    model='gemini-2.5-flash',
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json"
                    )
                )
                
                insights = json.loads(response.text.strip())
                if isinstance(insights, list) and len(insights) >= 1:
                    return insights[:3]
                
            except Exception as e:
                logger.info(f"Gemini API insight generation skipped or unavailable: {str(e)}. Using dynamic real-data calculator.")

        # Fallback local insights generator calculated strictly from real data
        return BusinessInsightsGenerator._generate_local_insights(sql_query, data_rows, natural_query)

    @staticmethod
    def _generate_local_insights(sql_query: str, rows: list, natural_query: str = "") -> list:
        """Dynamic real-data insights engine calculated purely from actual returned rows."""
        if not rows:
            return ["No matching records found in the database."]

        sql_lower = sql_query.lower()
        q_lower = natural_query.lower()
        is_asc_query = " asc" in sql_lower or "lowest" in q_lower or "worst" in q_lower or "least" in q_lower or "bottom" in q_lower or "குறைந்த" in q_lower
        insights = []
        
        def fmt_curr(v):
            try:
                return f"${float(v):,.2f}"
            except Exception:
                return str(v)

        try:
            # 1. Product Sales / Units Sold Ranking
            if "product_name" in rows[0]:
                pname_col = "product_name"
                sales_col = next((k for k in rows[0].keys() if k in ['total_sales', 'total_revenue', 'amount']), None)
                units_col = next((k for k in rows[0].keys() if k in ['total_sold', 'units_sold', 'total_units_sold', 'quantity']), None)
                stock_col = next((k for k in rows[0].keys() if k in ['stock', 'price']), None)

                top_item = rows[0]
                top_name = top_item.get(pname_col, "Top Item")
                top_sales = top_item.get(sales_col, 0) if sales_col else 0
                top_units = top_item.get(units_col, 0) if units_col else 0

                # Single row result (e.g. "Which product has highest sales?" or "lowest sales")
                if len(rows) == 1:
                    if is_asc_query:
                        insights.append(
                            f"The product with the lowest sales is **{top_name}** with **{fmt_curr(top_sales)}** in total revenue ({top_units} units sold)."
                        )
                    else:
                        insights.append(
                            f"The product with the highest sales is **{top_name}** with **{fmt_curr(top_sales)}** in total revenue ({top_units} units sold)."
                        )
                    if "category" in top_item:
                        insights.append(f"Category classification: **{top_item.get('category')}**.")
                    if "stock" in top_item:
                        insights.append(f"Current warehouse stock level: **{top_item.get('stock')} units**.")
                    else:
                        insights.append("Result calculated from actual transactional orders in the Firestore database.")
                    return insights[:3]

                # Multiple rows result
                total_sum = sum(float(r.get(sales_col) or 0) for r in rows) if sales_col else 0
                pct = (float(top_sales) / total_sum * 100) if total_sum > 0 else 0

                if is_asc_query:
                    insights.append(
                        f"**{top_name}** recorded the lowest sales volume in this list with **{fmt_curr(top_sales)}** ({top_units} units sold)."
                    )
                    last_item = rows[-1]
                    insights.append(
                        f"The highest performer within this selection is **{last_item.get(pname_col)}** at **{fmt_curr(last_item.get(sales_col, 0))}**."
                    )
                else:
                    insights.append(
                        f"**{top_name}** is leading with **{fmt_curr(top_sales)}** in sales revenue, representing **{pct:.1f}%** of the returned dataset volume."
                    )
                    last_item = rows[-1]
                    insights.append(
                        f"The lowest volume in this result set is **{last_item.get(pname_col)}** with **{fmt_curr(last_item.get(sales_col, 0))}**."
                    )

                insights.append(
                    f"A total of **{len(rows)} product records** were retrieved from real-time database records."
                )
                return insights[:3]

            # 2. Regional Sales Breakdown
            if "region" in rows[0]:
                sales_col = next((k for k in rows[0].keys() if k in ['total_sales', 'total_revenue', 'amount']), None)
                orders_col = next((k for k in rows[0].keys() if 'order' in k or 'count' in k), None)

                sorted_regions = sorted(rows, key=lambda x: float(x.get(sales_col) or 0) if sales_col else 0, reverse=True)
                top_reg = sorted_regions[0]
                top_reg_name = top_reg.get("region")

                if len(rows) == 1:
                    top_val = float(top_reg.get(sales_col) or 0) if sales_col else 0
                    if is_asc_query:
                        insights.append(f"The lowest revenue sales region is **{top_reg_name}** with **{fmt_curr(top_val)}** in total sales.")
                    else:
                        insights.append(f"The leading sales region is **{top_reg_name}** with **{fmt_curr(top_val)}** in total sales.")
                    if orders_col:
                        insights.append(f"Total order volume recorded in {top_reg_name}: **{top_reg.get(orders_col)} orders**.")
                    return insights[:3]

                if sales_col:
                    top_val = float(top_reg.get(sales_col) or 0)
                    total_val = sum(float(r.get(sales_col) or 0) for r in rows)
                    pct = (top_val / total_val * 100) if total_val > 0 else 0
                    insights.append(
                        f"The **{top_reg_name}** region generated the highest revenue at **{fmt_curr(top_val)}** (**{pct:.1f}%** share)."
                    )
                    if len(sorted_regions) > 1:
                        lowest_reg = sorted_regions[-1]
                        insights.append(
                            f"**{lowest_reg.get('region')}** recorded **{fmt_curr(lowest_reg.get(sales_col) or 0)}** in total sales."
                        )
                    insights.append(
                        f"Total combined sales across all **{len(rows)} regions** reached **{fmt_curr(total_val)}**."
                    )
                    return insights[:3]

            # 3. Monthly Sales Timeline
            if "month" in rows[0]:
                sales_col = next((k for k in rows[0].keys() if k in ['total_sales', 'total_revenue', 'amount']), None)
                if sales_col:
                    peak_month = max(rows, key=lambda x: float(x.get(sales_col) or 0))
                    total_m_sales = sum(float(r.get(sales_col) or 0) for r in rows)
                    insights.append(
                        f"Peak monthly sales occurred in **{peak_month.get('month')}** with **{fmt_curr(peak_month.get(sales_col) or 0)}**."
                    )
                    insights.append(
                        f"Cumulative revenue across **{len(rows)} recorded months** is **{fmt_curr(total_m_sales)}**."
                    )
                    insights.append(
                        f"Average monthly revenue is **{fmt_curr(total_m_sales / max(len(rows), 1))}**."
                    )
                    return insights[:3]

            # 4. Total Sales Cumulative Summary
            if "total_revenue" in rows[0] or "total_orders" in rows[0]:
                row = rows[0]
                if "total_revenue" in row:
                    insights.append(f"Total gross enterprise revenue is **{fmt_curr(row.get('total_revenue', 0))}**.")
                if "total_orders" in row:
                    insights.append(f"Total order volume placed: **{row.get('total_orders', 0)} orders**.")
                if "avg_order_value" in row:
                    insights.append(f"Average order transaction value: **{fmt_curr(row.get('avg_order_value', 0))}**.")
                return insights[:3]

            # 5. Stock / Low Stock Inventory
            if "stock" in rows[0] and "product_name" in rows[0]:
                low_items = [r for r in rows if int(r.get("stock", 0)) < 20]
                insights.append(
                    f"**{len(low_items)} product(s)** currently have critical warehouse stock (< 20 units)."
                )
                if low_items:
                    lowest = min(low_items, key=lambda x: int(x.get("stock", 0)))
                    insights.append(
                        f"**{lowest.get('product_name')}** has the lowest stock at only **{lowest.get('stock')} units remaining**."
                    )
                insights.append(
                    "Action: Place supplier purchase orders for low-stock items to prevent stockouts."
                )
                return insights[:3]

            # 6. Generic summary
            first_row = rows[0]
            col_keys = list(first_row.keys())
            insights.append(f"Query completed successfully returning **{len(rows)} records** from Firestore.")
            insights.append(f"Columns retrieved: **{', '.join(col_keys[:4])}**.")
            if len(col_keys) > 1:
                first_key, second_key = col_keys[0], col_keys[1]
                insights.append(f"Top entry: **{first_row[first_key]}** ({first_row[second_key]}).")
            return insights[:3]

        except Exception as e:
            logger.error(f"Error computing local dynamic insights: {str(e)}")
            return [
                f"Successfully retrieved **{len(rows)} data records** from the database.",
                "All metric values and calculations reflect real-time live database records.",
                "Use the interactive data table below to explore the complete dataset."
            ]
