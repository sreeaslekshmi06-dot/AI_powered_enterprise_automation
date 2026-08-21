import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import DataTable from '../components/DataTable';
import RechartsView from '../components/RechartsView';
import InsightsView from '../components/InsightsView';
import ChatbotView from '../components/ChatbotView';
import DatabaseManager from './DatabaseManager';
import QueryHistoryPage from './QueryHistoryPage';
import SavedQueriesPage from './SavedQueriesPage';
import AnalyticsPage from './AnalyticsPage';
import ReportsPage from './ReportsPage';
import UsersManagerPage from './UsersManagerPage';
import AccessControlPage from './AccessControlPage';
import AuditLogsPage from './AuditLogsPage';
import DatabaseConnectionsPage from './DatabaseConnectionsPage';
import ProfilePage from './ProfilePage';
import SettingsPage from './SettingsPage';
import StockAlertsPage from './StockAlertsPage';
import { apiRequest } from '../utils/api';
import { useI18n } from '../utils/i18n';
import { Send, Sparkles, Terminal, Loader2, AlertCircle, Package, ShieldAlert } from 'lucide-react';

export default function Dashboard({ user, onLogout }) {
  const { t } = useI18n();
  const [history, setHistory] = useState([]);
  const [schema, setSchema] = useState({});
  const [naturalQuery, setNaturalQuery] = useState("");
  const [activeTab, setActiveTab] = useState('dashboard');
  const [alerts, setAlerts] = useState({ summary: { critical:0, warning:0, healthy:0 }, alerts: [] });
  const [notifications, setNotifications] = useState({ unread_count:0, notifications:[] });

  // Active search output states
  const [activeQuery, setActiveQuery] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showSql, setShowSql] = useState(false);
  const [showSqlLearn, setShowSqlLearn] = useState(false);

  useEffect(() => {
    fetchSchema();
    fetchHistory();
    fetchAlerts();
  }, []);

  const fetchSchema = async () => {
    const res = await apiRequest("/api/schema");
    if (res.success) setSchema(res);
  };

  const fetchHistory = async () => {
    const res = await apiRequest("/api/query/history");
    if (res.success) setHistory(res.data || []);
  };

  const fetchAlerts = async () => {
    const [alertsRes, notifRes] = await Promise.all([
      apiRequest("/api/alerts/stock"),
      apiRequest("/api/alerts/notifications")
    ]);
    if (alertsRes.success) setAlerts(alertsRes);
    if (notifRes.success) setNotifications(notifRes);
  };

  const handleQuerySubmit = async (e) => {
    if (e) e.preventDefault();
    if (!naturalQuery.trim()) return;

    setLoading(true);
    setError(null);
    setActiveQuery(null);
    setShowSql(false);

    const res = await apiRequest("/api/query/translate", "POST", { query: naturalQuery });
    setLoading(false);

    if (res.success) {
      setActiveQuery(res);
      fetchHistory(); // refresh sidebar list
    } else {
      setError({
        message: res.error || "Failed to execute search.",
        sql: res.sql || null
      });
    }
  };

  // Central query executor called by ChatbotView (source='chatbot' prevents adding to main history)
  const handleChatbotQuery = async (queryText) => {
    const res = await apiRequest("/api/query/translate", "POST", { query: queryText, source: "chatbot" });
    return res;
  };

  const handleSelectHistory = (item) => {
    setActiveTab('dashboard');
    
    if (item.status === 'blocked') {
      setError({
        message: `Security Validation Blocked: ${item.explanation || "Access Denied"}`,
        sql: item.generated_sql
      });
      setActiveQuery(null);
      return;
    }
    
    if (item.status === 'failed') {
      setError({
        message: `Execution Error: The compiled query was invalid.`,
        sql: item.generated_sql
      });
      setActiveQuery(null);
      return;
    }

    setLoading(true);
    setError(null);
    setActiveQuery(null);
    
    setTimeout(() => {
      setNaturalQuery(item.natural_query);
      setLoading(false);
      executeDirectQuery(item.natural_query);
    }, 150);
  };

  const executeDirectQuery = async (queryText) => {
    setLoading(true);
    setError(null);
    setActiveQuery(null);
    const res = await apiRequest("/api/query/translate", "POST", { query: queryText });
    setLoading(false);
    if (res.success) {
      setActiveQuery(res);
    } else {
      setError({
        message: res.error,
        sql: res.sql
      });
    }
  };

  const handleRunQueryFromPage = (queryText) => {
    setActiveTab('dashboard');
    setNaturalQuery(queryText);
    executeDirectQuery(queryText);
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col font-sans text-slate-100">
      <Navbar
        user={user}
        onLogout={onLogout}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        notifications={notifications}
      />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          history={history}
          schema={schema}
          onSelectHistory={handleSelectHistory}
          activeQueryId={activeQuery ? activeQuery.id : null}
          user={user}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          alertSummary={alerts.summary}
        />

        {/* Workstation Console */}
        <main className="flex-1 overflow-y-auto p-6 bg-slate-950">
          
          {/* Tab 1: Main Search Dashboard */}
          {activeTab === 'dashboard' && (
            <div className="max-w-5xl mx-auto space-y-6">

              {/* Stock Alert Summary Card */}
              {(alerts.summary.critical > 0 || alerts.summary.warning > 0) && (
                <div
                  onClick={() => setActiveTab('stock_alerts')}
                  className="cursor-pointer bg-slate-900 border border-rose-900/40 rounded-3xl p-5 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:border-rose-700/60 transition"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-rose-950/40 rounded-xl border border-rose-900/40">
                      <Package size={20} className="text-rose-400" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        {t('stock_alerts_banner')}
                        {alerts.summary.critical > 0 && (
                          <span className="text-[10px] bg-rose-950 text-rose-300 border border-rose-800 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider animate-pulse">
                            {t('action_required')}
                          </span>
                        )}
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">{t('stock_analysis_sub')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {alerts.summary.critical > 0 && (
                      <div className="flex items-center gap-1.5 bg-rose-950/50 border border-rose-900/50 px-3 py-1.5 rounded-xl">
                        <span className="text-base">🔴</span>
                        <span className="text-xs font-bold text-rose-300">{alerts.summary.critical} {t('critical')}</span>
                      </div>
                    )}
                    {alerts.summary.warning > 0 && (
                      <div className="flex items-center gap-1.5 bg-amber-950/40 border border-amber-900/40 px-3 py-1.5 rounded-xl">
                        <span className="text-base">🟡</span>
                        <span className="text-xs font-bold text-amber-300">{alerts.summary.warning} {t('warning')}</span>
                      </div>
                    )}
                    {alerts.summary.healthy > 0 && (
                      <div className="flex items-center gap-1.5 bg-emerald-950/30 border border-emerald-900/30 px-3 py-1.5 rounded-xl">
                        <span className="text-base">🟢</span>
                        <span className="text-xs font-bold text-emerald-300">{alerts.summary.healthy} {t('healthy')}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* NL Search Bar */}
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                  <Sparkles size={120} className="text-indigo-400" />
                </div>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-2 font-mono">
                  <Sparkles size={14} className="text-indigo-400" />
                  {t('nl_search_title')}
                </h3>
                <form onSubmit={handleQuerySubmit} className="flex gap-3">
                  <input
                    type="text"
                    value={naturalQuery}
                    onChange={(e) => setNaturalQuery(e.target.value)}
                    placeholder={t('search_placeholder')}
                    className="flex-1 px-5 py-3.5 bg-slate-950/60 border border-slate-850 hover:border-slate-800 focus:border-indigo-500/80 rounded-2xl text-slate-200 placeholder-slate-550 focus:outline-none transition text-sm font-semibold"
                  />
                  <button
                    type="submit"
                    disabled={loading || !naturalQuery.trim()}
                    className="bg-indigo-650 hover:bg-indigo-500 text-white font-bold px-6 py-3.5 rounded-2xl transition shadow-lg shadow-indigo-650/20 flex items-center gap-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                    <span>{t('search_btn')}</span>
                  </button>
                </form>
                <div className="mt-4 flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">{t('try_label')}</span>
                  {(user?.role === 'manager' || user?.role === 'admin' ? [
                    'Show top 5 selling products',
                    'Which product has highest sales?',
                    'Show sales by region',
                    'Show monthly sales',
                    'Which region generated most revenue?',
                    'Which products need restocking?'
                  ] : [
                    'Show items with low stock',
                    'Show all products in stock',
                    'Which products cost over $100?',
                    'Show electronics category products',
                    'Which products need restocking?'
                  ]).map(q => (
                    <button key={q} onClick={() => setNaturalQuery(q)}
                      className="text-xs bg-slate-850 hover:bg-slate-800 hover:text-indigo-400 px-3 py-1.5 rounded-xl border border-slate-800 transition font-medium text-slate-400">
                      "{q}"
                    </button>
                  ))}
                </div>
              </div>

              {/* Loading State */}
              {loading && (
                <div className="flex flex-col items-center justify-center py-20 space-y-4">
                  <Loader2 size={36} className="text-indigo-500 animate-spin" />
                  <div className="text-center">
                    <p className="text-slate-200 text-sm font-semibold">{t('running_agent')}</p>
                    <p className="text-slate-500 text-xs mt-1">{t('running_sub')}</p>
                  </div>
                </div>
              )}

              {/* Error Alert */}
              {error && !loading && (
                <div className="bg-rose-950/20 border border-rose-900/50 rounded-3xl p-6 space-y-4 shadow-xl">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="text-rose-500 w-5 h-5 mt-0.5 flex-shrink-0" />
                    <div className="space-y-2">
                      <h4 className="text-sm font-bold text-rose-300">{t('exec_prevented')}</h4>
                      <p className="text-rose-400/80 text-xs leading-relaxed font-semibold">
                        {error.message}
                      </p>
                      {user?.role === 'employee' && (error.message?.includes('Access Denied') || error.message?.includes('permission')) && (
                        <div className="bg-amber-950/30 border border-amber-900/40 p-3 rounded-xl text-amber-300 text-xs">
                          💡 <strong>RBAC Note:</strong> Your current account is logged in as an <strong>Employee</strong> (restricted to product catalog & inventory). To view sales and revenue transaction data, log in as <strong>Manager</strong> (<code>manager@inquireai.com</code>) or <strong>Admin</strong> (<code>admin@inquireai.com</code>).
                        </div>
                      )}
                    </div>
                  </div>
                  {error.sql && (
                    <div className="bg-slate-950/60 border border-slate-855 rounded-2xl p-4 font-mono text-xs text-slate-400">
                      <div className="text-[10px] text-slate-505 uppercase font-bold tracking-wider mb-1">Generated Query:</div>
                      <code className="break-all">{error.sql}</code>
                    </div>
                  )}
                </div>
              )}

              {/* Active Results Console */}
              {activeQuery && !loading && (
                <div className="space-y-6">

                  {/* If conversational chat query */}
                  {activeQuery.is_conversational || !activeQuery.sql ? (
                    <div className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-indigo-500/30 rounded-3xl p-6 shadow-xl flex items-start gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/40 flex items-center justify-center text-indigo-400 flex-shrink-0">
                        <Sparkles size={24} />
                      </div>
                      <div className="space-y-3 flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="text-sm font-bold text-white flex items-center gap-2">
                            <span>InquireAI Assistant</span>
                            <span className="text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800 px-2 py-0.5 rounded-full font-bold uppercase">Friendly AI</span>
                          </h4>
                        </div>
                        <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                          {activeQuery.response_text || activeQuery.explanation}
                        </p>
                        <div className="pt-1 flex items-center gap-3">
                          <button
                            onClick={() => setActiveTab('chatbot')}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-4 py-2 rounded-xl transition flex items-center gap-1.5 shadow-md shadow-indigo-600/30"
                          >
                            <span>Open AI Chatbot Console</span>
                            <span>→</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* 1. Generated SQL & Query Intent Section (Shown Directly Below Search) */}
                      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                          <div>
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1 font-mono flex items-center gap-2">
                              <Terminal size={14} className="text-indigo-400" />
                              <span>Generated SQL Query Representation</span>
                            </h4>
                            <p className="text-slate-200 text-sm font-semibold leading-relaxed">{activeQuery.explanation}</p>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="text-[10px] text-slate-400 bg-slate-950 px-2.5 py-1 rounded-xl border border-slate-800 font-mono">
                              Live Firestore Source
                            </span>
                          </div>
                        </div>

                        {/* SQL Box */}
                        <div className="bg-slate-950 border border-indigo-900/40 rounded-2xl p-4 font-mono text-xs text-indigo-300 relative overflow-x-auto shadow-inner">
                          <div className="flex justify-between items-center pb-2 mb-2 border-b border-slate-850 text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                            <span>SQL Equivalent (NoSQL Adapter Executed)</span>
                            <span className="text-emerald-400 font-mono font-normal">Execution time: {activeQuery.metrics?.executionTimeMs || 0}ms</span>
                          </div>
                          <pre className="whitespace-pre-wrap leading-relaxed text-indigo-200">{activeQuery.sql}</pre>
                        </div>

                        {/* SQL Learning Section */}
                        <div className="pt-1">
                          <button
                            onClick={() => setShowSqlLearn(!showSqlLearn)}
                            className="text-[11px] text-slate-400 hover:text-indigo-300 font-bold flex items-center gap-1.5 transition"
                          >
                            <span>{showSqlLearn ? '▲' : '▼'}</span>
                            {showSqlLearn ? t('hide_learn_sql') : t('learn_sql')}
                          </button>
                          {showSqlLearn && (
                            <div className="mt-3">
                              <SqlLearningPanel sql={activeQuery.sql} />
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Visualizations & Insights Panel */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Recharts chart component */}
                        <RechartsView
                          chartConfig={activeQuery.chartConfig}
                          columns={activeQuery.columns}
                          data={activeQuery.data}
                        />

                        {/* Business Insights component */}
                        <InsightsView insights={activeQuery.insights} />
                      </div>

                      {/* Grid Table result rows */}
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono flex items-center justify-between px-2">
                          <span>{t('query_output')}</span>
                          <span className="text-[10px] text-slate-400">
                            {t('exec_speed')}: <strong className="text-indigo-400 font-bold">{activeQuery.metrics?.executionTimeMs || 0} ms</strong>
                          </span>
                        </h4>
                        <DataTable
                          columns={activeQuery.columns}
                          data={activeQuery.data}
                        />
                      </div>
                    </>
                  )}

                </div>
              )}
            </div>
          )}

          {/* Tab 2: AI Chatbot */}
          {activeTab === 'chatbot' && (
            <div className="max-w-5xl mx-auto">
              <ChatbotView 
                user={user} 
                onQueryExecuted={handleChatbotQuery}
                loading={loading}
              />
            </div>
          )}

          {/* Tab 3: Data Explorer */}
          {activeTab === 'db_manager' && (
            <DatabaseManager user={user} />
          )}

          {/* Tab 4: Query History Page */}
          {activeTab === 'history_page' && (
            <QueryHistoryPage onRunQuery={handleRunQueryFromPage} currentUser={user} />
          )}

          {/* Tab 5: Saved Queries */}
          {activeTab === 'saved' && (
            <SavedQueriesPage onRunQuery={handleRunQueryFromPage} />
          )}

          {/* Tab 6: Analytics */}
          {activeTab === 'analytics' && (
            <AnalyticsPage user={user} />
          )}

          {/* Tab 7: Reports */}
          {activeTab === 'reports' && (
            <ReportsPage user={user} />
          )}

          {/* Tab 8: Users Management (STRICTLY ADMIN ONLY) */}
          {activeTab === 'users' && (
            user.role === 'admin' ? (
              <UsersManagerPage currentUser={user} />
            ) : (
              <div className="max-w-xl mx-auto py-20 text-center space-y-3 bg-rose-950/20 border border-rose-900/40 rounded-3xl p-8">
                <ShieldAlert size={48} className="text-rose-500 mx-auto" />
                <h3 className="text-lg font-bold text-white">Access Restricted — Admin Role Required</h3>
                <p className="text-xs text-slate-400">
                  User Management is restricted exclusively to administrators. Your current role is <strong className="text-rose-300 uppercase">{user.role}</strong>.
                </p>
              </div>
            )
          )}

          {/* Tab 9: RBAC Access Control (STRICTLY ADMIN ONLY) */}
          {activeTab === 'access_control' && (
            user.role === 'admin' ? (
              <AccessControlPage user={user} />
            ) : (
              <div className="max-w-xl mx-auto py-20 text-center space-y-3 bg-rose-950/20 border border-rose-900/40 rounded-3xl p-8">
                <ShieldAlert size={48} className="text-rose-500 mx-auto" />
                <h3 className="text-lg font-bold text-white">Access Restricted — Admin Role Required</h3>
                <p className="text-xs text-slate-400">
                  RBAC Access Control is restricted exclusively to administrators. Your current role is <strong className="text-rose-300 uppercase">{user.role}</strong>.
                </p>
              </div>
            )
          )}

          {/* Tab 10: Security Audit Logs & User Activity (STRICTLY ADMIN ONLY) */}
          {activeTab === 'audit_logs' && (
            user.role === 'admin' ? (
              <AuditLogsPage />
            ) : (
              <div className="max-w-xl mx-auto py-20 text-center space-y-3 bg-rose-950/20 border border-rose-900/40 rounded-3xl p-8">
                <ShieldAlert size={48} className="text-rose-500 mx-auto" />
                <h3 className="text-lg font-bold text-white">Access Restricted — Admin Role Required</h3>
                <p className="text-xs text-slate-400">
                  System Audit Logs and User Search Monitoring are restricted exclusively to administrators.
                </p>
              </div>
            )
          )}

          {/* Tab: Enterprise Database Connections (STRICTLY ADMIN ONLY) */}
          {activeTab === 'db_connections' && (
            user.role === 'admin' ? (
              <DatabaseConnectionsPage currentUser={user} />
            ) : (
              <div className="max-w-xl mx-auto py-20 text-center space-y-3 bg-rose-950/20 border border-rose-900/40 rounded-3xl p-8">
                <ShieldAlert size={48} className="text-rose-500 mx-auto" />
                <h3 className="text-lg font-bold text-white">Access Restricted — Admin Role Required</h3>
                <p className="text-xs text-slate-400">
                  Enterprise Company Database Connection is restricted exclusively to administrators.
                </p>
              </div>
            )
          )}

          {/* Tab 11: Profile Page */}
          {activeTab === 'profile' && (
            <ProfilePage user={user} />
          )}

          {/* Tab 12: Settings Page */}
          {activeTab === 'settings' && (
            <SettingsPage />
          )}

          {/* Tab 13: Stock Alerts */}
          {activeTab === 'stock_alerts' && (
            <StockAlertsPage alerts={alerts} onRefresh={fetchAlerts} />
          )}

        </main>
      </div>
    </div>
  );
}

// ─── SQL Learning Panel ────────────────────────────────────────────────────
function SqlLearningPanel({ sql }) {
  if (!sql) return null;
  const sqlUpper = (sql || '').toUpperCase();

  const clauses = [
    {
      keyword: 'SELECT',
      present: sqlUpper.includes('SELECT'),
      color: 'indigo',
      desc: 'Specifies which columns to retrieve from the database table.',
      example: 'SELECT product_name, SUM(sales) ...',
    },
    {
      keyword: 'FROM',
      present: sqlUpper.includes('FROM'),
      color: 'violet',
      desc: 'Defines which table(s) to query data from.',
      example: 'FROM sales s JOIN products p ...',
    },
    {
      keyword: 'WHERE',
      present: sqlUpper.includes('WHERE'),
      color: 'amber',
      desc: 'Filters rows — only rows matching the condition are returned.',
      example: "WHERE region = 'North' AND amount > 100",
    },
    {
      keyword: 'JOIN',
      present: sqlUpper.includes('JOIN'),
      color: 'sky',
      desc: 'Combines rows from two tables when a related column matches.',
      example: 'JOIN products p ON s.product_id = p.product_id',
    },
    {
      keyword: 'GROUP BY',
      present: sqlUpper.includes('GROUP BY'),
      color: 'teal',
      desc: 'Groups rows that share the same value so aggregate functions (SUM, COUNT) apply per group.',
      example: 'GROUP BY product_name',
    },
    {
      keyword: 'ORDER BY',
      present: sqlUpper.includes('ORDER BY'),
      color: 'emerald',
      desc: 'Sorts results. DESC = highest first, ASC = lowest first.',
      example: 'ORDER BY total_sales DESC',
    },
    {
      keyword: 'LIMIT',
      present: sqlUpper.includes('LIMIT'),
      color: 'rose',
      desc: 'Restricts the number of rows returned — useful for "top N" queries.',
      example: 'LIMIT 5',
    },
  ].filter(c => c.present);

  if (clauses.length === 0) return null;

  const colorMap = {
    indigo: 'bg-indigo-950/40 border-indigo-800/40 text-indigo-300',
    violet: 'bg-violet-950/40 border-violet-800/40 text-violet-300',
    amber:  'bg-amber-950/40  border-amber-800/40  text-amber-300',
    sky:    'bg-sky-950/40    border-sky-800/40    text-sky-300',
    teal:   'bg-teal-950/40   border-teal-800/40   text-teal-300',
    emerald:'bg-emerald-950/40 border-emerald-800/40 text-emerald-300',
    rose:   'bg-rose-950/40   border-rose-800/40   text-rose-300',
  };

  return (
    <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3">
      <p className="text-[10px] uppercase font-bold text-slate-500 tracking-widest">📚 SQL Learning — Clause Breakdown</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {clauses.map(c => (
          <div key={c.keyword} className={`rounded-xl border p-3 space-y-1 ${colorMap[c.color]}`}>
            <p className="font-mono font-bold text-xs">{c.keyword}</p>
            <p className="text-[11px] text-slate-300 leading-relaxed">{c.desc}</p>
            <code className="text-[10px] text-slate-400 block mt-1">{c.example}</code>
          </div>
        ))}
      </div>
    </div>
  );
}
