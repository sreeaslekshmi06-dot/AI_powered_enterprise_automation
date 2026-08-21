import json
import logging
from typing import TypedDict, List, Dict, Any, Optional

try:
    from langgraph.graph import StateGraph, END
    HAS_LANGGRAPH = True
except ImportError:
    HAS_LANGGRAPH = False

from services.sql_validator import SQLSecurityValidator, SQLValidationError
from services.adapters.adapter_factory import get_adapter_for_company
from services.insights import BusinessInsightsGenerator
from services.query_planner import SemanticQueryPlanner
from services.conversational import is_casual_conversation, get_casual_response

logger = logging.getLogger(__name__)

# Define LangGraph state dictionary
class AgentState(TypedDict):
    query: str
    user_role: str
    company_id: Optional[int]
    user_permissions: Optional[Dict[str, Any]]
    sql: Optional[str]
    explanation: Optional[str]
    chart_type: Optional[str]
    error: Optional[str]
    attempts: int
    success: bool
    status: str  # 'success', 'blocked', 'failed', 'chat'
    columns: List[str]
    data: List[Dict[str, Any]]
    insights: List[str]
    execution_time_ms: float
    api_key: Optional[str]
    history: Optional[List[Dict[str, Any]]]
    is_conversational: bool


class NL2SQLAgent:
    def __init__(self, api_key: str = None):
        self.api_key = api_key
        if HAS_LANGGRAPH:
            try:
                self.workflow = self._build_workflow()
            except Exception as e:
                logger.warning(f"Failed to build LangGraph workflow: {e}. Using pure-Python fallback.")
                self.workflow = None
        else:
            self.workflow = None

    def _build_workflow(self):
        if not HAS_LANGGRAPH:
            return None
        builder = StateGraph(AgentState)
        
        # Define nodes
        builder.add_node("generate_sql", self.node_generate_sql)
        builder.add_node("validate_sql", self.node_validate_sql)
        builder.add_node("execute_query", self.node_execute_query)
        builder.add_node("generate_insights", self.node_generate_insights)
        
        # Flow rules
        builder.set_entry_point("generate_sql")
        builder.add_edge("generate_sql", "validate_sql")
        
        builder.add_conditional_edges(
            "validate_sql",
            self.route_after_validation,
            {
                "retry": "generate_sql",
                "execute": "execute_query",
                "blocked": END,
                "failed": END
            }
        )
        
        builder.add_edge("execute_query", "generate_insights")
        builder.add_edge("generate_insights", END)
        
        return builder.compile()

    def node_generate_sql(self, state: AgentState) -> Dict[str, Any]:
        """Node to parse natural query (multilingual) to SQL representation using active company database schema."""
        query = state['query']
        user_role = state['user_role']
        company_id = state.get('company_id')
        user_permissions = state.get('user_permissions')
        attempts = state['attempts']
        previous_error = state.get('error')
        history = state.get('history', [])

        # 1. Resolve company's active database adapter & discover schema
        adapter = get_adapter_for_company(company_id)
        try:
            schema_data = adapter.get_schema()
            tables_dict = schema_data.get("tables", {})
        except Exception as e:
            logger.warning(f"Could not retrieve dynamic schema from adapter: {e}")
            tables_dict = {}

        # Format dynamic schema description
        schema_lines = []
        for t_name, t_meta in tables_dict.items():
            schema_lines.append(f"Table: {t_name}")
            schema_lines.append("Columns:")
            for col in t_meta.get("columns", []):
                pk_str = f" ({col['key']})" if col.get('key') else ""
                schema_lines.append(f"- {col['name']} ({col.get('type', 'TEXT')}{pk_str})")
            schema_lines.append("")
        
        schema_info = "\n".join(schema_lines) if schema_lines else "Standard Products, Customers, Sales, and Inventory catalog."

        system_instruction = (
            "You are a Natural Language to SQL translator for an enterprise database.\n"
            f"Database Schema:\n{schema_info}\n\n"
            f"Database Type: {adapter.db_type.upper()}\n"
            "Translate the user query (which may be in English, Tamil, Malayalam, Hindi, or Tanglish) into a safe, valid read-only SELECT query.\n"
            "CRITICAL INSTRUCTIONS:\n"
            "1. Output ONLY a valid JSON response with keys 'sql', 'explanation', and 'chartType'.\n"
            "2. No markdown backticks outside the JSON.\n"
            "3. The query must be strictly read-only SELECT (no semicolons, no write statements).\n"
            "4. HIGHEST sales query: MUST use 'ORDER BY total_sales DESC' or 'ORDER BY total_sold DESC'.\n"
            "5. LOWEST sales query: MUST use 'ORDER BY total_sales ASC' or 'ORDER BY total_sold ASC'.\n"
            "6. 'Which product' (singular): use LIMIT 1. 'Top 5': use LIMIT 5.\n"
            "7. Choose chartType: 'bar' (categories/products), 'line' (time series / monthly), 'pie' (distribution), or 'none'."
        )

        sql = ""
        explanation = ""
        chart_type = "none"

        is_valid_gemini_key = bool(self.api_key and self.api_key.startswith("AIzaSy") and len(self.api_key) > 20)
        if is_valid_gemini_key:
            try:
                from google import genai
                from google.genai import types
                client = genai.Client(api_key=self.api_key)
                prompt = f"User Request: \"{query}\"\n"
                if history:
                    prompt += f"\nConversation Context: {json.dumps(history[-4:], default=str)}\n"
                if previous_error and attempts > 0:
                    prompt += f"\nPrevious error: {previous_error}. Please fix the SQL syntax."

                response = client.models.generate_content(
                    model='gemini-2.5-flash',
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        response_mime_type="application/json"
                    )
                )
                
                result = json.loads(response.text.strip())
                sql = result.get('sql', '').strip()
                explanation = result.get('explanation', '')
                chart_type = result.get('chartType', 'bar')
            except Exception as e:
                logger.info(f"Gemini API generation error: {str(e)}. Using dynamic SemanticQueryPlanner.")
                plan = SemanticQueryPlanner.plan_query(query, user_role, history=history, schema=schema_data, db_type=adapter.db_type)
                sql = plan["sql"]
                explanation = plan["explanation"]
                chart_type = plan["chart_type"]
        else:
            plan = SemanticQueryPlanner.plan_query(query, user_role, history=history, schema=schema_data, db_type=adapter.db_type)
            sql = plan["sql"]
            explanation = plan["explanation"]
            chart_type = plan["chart_type"]

        return {
            "sql": sql,
            "explanation": explanation,
            "chart_type": chart_type,
            "error": None
        }

    def node_validate_sql(self, state: AgentState) -> Dict[str, Any]:
        """Validates query against security restrictions and company/role permissions."""
        sql = state.get('sql')
        user_role = state.get('user_role', 'manager')
        user_permissions = state.get('user_permissions')
        attempts = state.get('attempts', 0)
        error = state.get('error')

        if error or not sql:
            return {"status": "failed", "success": False, "error": error or "Failed to generate query."}

        try:
            SQLSecurityValidator.validate_query(sql, user_role, user_permissions=user_permissions)
        except SQLValidationError as e:
            logger.warning(f"Query blocked by safety validator: {str(e)}")
            return {
                "status": "blocked",
                "success": False,
                "error": str(e)
            }

        return {
            "status": "execute",
            "success": True,
            "error": None
        }

    def route_after_validation(self, state: AgentState) -> str:
        status = state['status']
        attempts = state['attempts']
        if status == "retry":
            return "retry" if attempts < 2 else "failed"
        return status

    def node_execute_query(self, state: AgentState) -> Dict[str, Any]:
        """Node to execute the SQL query against the company's active enterprise database adapter."""
        sql = state['sql']
        company_id = state.get('company_id')
        adapter = get_adapter_for_company(company_id)
        
        db_res = adapter.execute_query(sql)
        
        if not db_res["success"]:
            return {
                "status": "failed",
                "success": False,
                "error": db_res["error"] or "Company database is currently unavailable."
            }
            
        data = db_res["data"]
        return {
            "columns": db_res["columns"],
            "data": data,
            "execution_time_ms": db_res["execution_time_ms"],
            "status": "success",
            "success": True
        }

    def node_generate_insights(self, state: AgentState) -> Dict[str, Any]:
        """Generates dynamic business insights strictly from the returned dataset."""
        sql = state['sql']
        data = state.get('data', [])
        query = state['query']
        api_key = state.get('api_key')
        
        insights = BusinessInsightsGenerator.generate_insights(
            sql_query=sql,
            data_rows=data,
            natural_query=query,
            api_key=api_key
        )
        
        return {
            "insights": insights
        }

    def run(self, natural_query: str, user_role: str = "manager", history: List[Dict[str, Any]] = None, company_id: Optional[int] = None, user_permissions: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """Runs the complete dynamic NL2SQL and conversational assistant pipeline."""
        
        # ─── 1. Check for casual conversation (Hi, Thanks, Help, etc.) ───
        if is_casual_conversation(natural_query):
            casual_reply = get_casual_response(natural_query)
            return {
                "success": True,
                "status": "chat",
                "is_conversational": True,
                "query": natural_query,
                "sql": None,
                "explanation": casual_reply,
                "response_text": casual_reply,
                "chart_type": "none",
                "columns": [],
                "data": [],
                "insights": [],
                "error": None,
                "metrics": {
                    "executionTimeMs": 0.0,
                    "rowsReturned": 0
                }
            }

        # ─── 2. Business Question Pipeline ───
        initial_state = {
            "query": natural_query,
            "user_role": user_role,
            "company_id": company_id,
            "user_permissions": user_permissions,
            "sql": None,
            "explanation": None,
            "chart_type": None,
            "error": None,
            "attempts": 0,
            "success": False,
            "status": "init",
            "columns": [],
            "data": [],
            "insights": [],
            "execution_time_ms": 0.0,
            "api_key": self.api_key,
            "history": history,
            "is_conversational": False
        }
        
        if self.workflow:
            final_state = self.workflow.invoke(initial_state)
        else:
            # Pure-Python fallback execution flow (used when pydantic/langgraph DLLs are blocked)
            state = initial_state.copy()
            
            # Step 1: generate_sql
            sql_res = self.node_generate_sql(state)
            state.update(sql_res)
            
            # Step 2: validate_sql
            val_res = self.node_validate_sql(state)
            state.update(val_res)
            
            route = self.route_after_validation(state)
            
            if route == "retry":
                # Attempt 2
                state["attempts"] += 1
                sql_res = self.node_generate_sql(state)
                state.update(sql_res)
                
                val_res = self.node_validate_sql(state)
                state.update(val_res)
                route = self.route_after_validation(state)
                
            if route == "execute":
                # Step 3: execute_query
                exec_res = self.node_execute_query(state)
                state.update(exec_res)
                
                if state["success"]:
                    # Step 4: generate_insights
                    insights_res = self.node_generate_insights(state)
                    state.update(insights_res)
            elif route == "blocked":
                state["status"] = "blocked"
                state["success"] = False
            else:
                state["status"] = "failed"
                state["success"] = False
                
            final_state = state
        
        # Format response
        rows = final_state.get("data", [])
        return {
            "success": final_state["success"],
            "status": final_state["status"],
            "is_conversational": False,
            "query": final_state["query"],
            "sql": final_state["sql"],
            "explanation": final_state["explanation"],
            "chart_type": final_state["chart_type"],
            "columns": final_state["columns"],
            "data": rows,
            "insights": final_state["insights"],
            "error": final_state["error"],
            "metrics": {
                "executionTimeMs": final_state.get("execution_time_ms", 0.0),
                "rowsReturned": len(rows)
            }
        }
