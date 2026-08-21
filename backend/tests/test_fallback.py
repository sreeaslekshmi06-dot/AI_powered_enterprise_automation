import os
import sys
import pytest

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from services.agent import NL2SQLAgent

def test_offline_fallback_queries():
    agent = NL2SQLAgent(api_key=None) # No API key -> offline fallback
    
    # 1. Top products
    res1 = agent.run("Show the top 5 selling products.", "manager")
    assert res1["success"] is True
    assert "sales" in res1["sql"].lower()
    assert len(res1["data"]) > 0

    # 2. Sales by region
    res2 = agent.run("What are total sales by region?", "manager")
    assert res2["success"] is True
    assert "region" in res2["sql"].lower()
    assert len(res2["data"]) > 0

    # 3. Monthly sales
    res3 = agent.run("Show monthly sales.", "manager")
    assert res3["success"] is True
    assert "month" in res3["sql"].lower()
    assert len(res3["data"]) > 0

    # 4. Compare regions
    res4 = agent.run("Compare North and South region sales.", "manager")
    assert res4["success"] is True
    assert "north" in res4["sql"].lower() or "region" in res4["sql"].lower()

    # 5. Orders count
    res5 = agent.run("How many orders were placed?", "manager")
    assert res5["success"] is True
    assert "count" in res5["sql"].lower()

    # 6. Employee fallback (products only)
    res6 = agent.run("Show top products", "employee")
    assert res6["success"] is True
    assert "sales" not in res6["sql"].lower()
    assert "products" in res6["sql"].lower()
