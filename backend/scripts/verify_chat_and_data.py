import os
import sys
import json

sys.path.append(os.path.abspath("backend"))
sys.stdout.reconfigure(encoding='utf-8')

from services.agent import NL2SQLAgent

agent = NL2SQLAgent()

print("=== 1. CASUAL CONVERSATIONS ===")
for q in ["Hi", "Hai pa", "How are you?", "What can you do?", "Thanks", "Okay", "Good morning"]:
    res = agent.run(q)
    print(f"User: '{q}'")
    print(f"Assistant: '{res['explanation']}'")
    print(f"Is Chat: {res['is_conversational']}, SQL: {res['sql']}\n")

print("=== 2. HIGHEST VS LOWEST QUERIES ===")
res_high = agent.run("Which product has the highest sales?")
print("HIGHEST QUESTION: 'Which product has the highest sales?'")
print("SQL:", res_high["sql"])
print("Data:", json.dumps(res_high["data"], indent=2))
print("Insights:", res_high["insights"])
print()

res_low = agent.run("Which product has the lowest sales?")
print("LOWEST QUESTION: 'Which product has the lowest sales?'")
print("SQL:", res_low["sql"])
print("Data:", json.dumps(res_low["data"], indent=2))
print("Insights:", res_low["insights"])
print()

print("=== 3. TOP 5 VS LOWEST 5 ===")
res_top5 = agent.run("Show top 5 selling products")
print("TOP 5 SQL:", res_top5["sql"])
print("TOP 5 Data count:", len(res_top5["data"]))

res_sales_region = agent.run("Show sales by region")
print("REGIONS SQL:", res_sales_region["sql"])
print("REGIONS Data:", json.dumps(res_sales_region["data"], indent=2))

print("\n=== 4. MIXED LANGUAGE ===")
for q in ["Hai pa, indha month highest sales product yedhu?", "Top 5 products kaatu pa", "South region la sales epdi irukku?"]:
    res = agent.run(q)
    print(f"User: '{q}'")
    print("SQL:", res["sql"])
    print("Data count:", len(res["data"]))
    print()

print("=== 5. CONTEXT FOLLOW-UP ===")
hist = [{"sender": "user", "text": "Show sales by region", "sql": res_sales_region["sql"]}]
res_follow = agent.run("Which one is highest?", history=hist)
print("Follow-up: 'Which one is highest?'")
print("SQL:", res_follow["sql"])
print("Data:", json.dumps(res_follow["data"], indent=2))
print("Insights:", res_follow["insights"])
