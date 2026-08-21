import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';
import { History, Search, Play, CheckCircle2, ShieldAlert, AlertTriangle, Clock, RefreshCw } from 'lucide-react';

export default function QueryHistoryPage({ onRunQuery, currentUser }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    setLoading(true);
    const res = await apiRequest('/api/query/history');
    setLoading(false);
    // Backend returns an array — use res.data (fixed apiRequest)
    if (res.success) {
      const items = res.data || [];
      // Ensure chat messages are excluded from main query history
      setHistory(items.filter(item => item.status !== 'chat' && item.generated_sql !== 'CHAT'));
    }
  };

  const filteredHistory = history.filter(item => {
    if (item.status === 'chat' || item.generated_sql === 'CHAT') return false;
    const matchesSearch = item.natural_query.toLowerCase().includes(searchFilter.toLowerCase()) ||
                          (item.generated_sql && item.generated_sql.toLowerCase().includes(searchFilter.toLowerCase())) ||
                          (item.user_email && item.user_email.toLowerCase().includes(searchFilter.toLowerCase())) ||
                          (item.user_name && item.user_name.toLowerCase().includes(searchFilter.toLowerCase()));
    const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'success':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/60 border border-emerald-900/40 px-2 py-0.5 rounded-md">
            <CheckCircle2 size={11} /> Success
          </span>
        );
      case 'blocked':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-950/60 border border-amber-900/40 px-2 py-0.5 rounded-md">
            <ShieldAlert size={11} /> Blocked (RBAC)
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-400 bg-rose-950/60 border border-rose-900/40 px-2 py-0.5 rounded-md">
            <AlertTriangle size={11} /> Failed
          </span>
        );
    }
  };

  const getRoleBadge = (role) => {
    if (!role) return null;
    const r = role.toLowerCase();
    if (r === 'admin') {
      return <span className="bg-amber-950/60 text-amber-300 border border-amber-900/40 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded">Admin</span>;
    }
    if (r === 'manager') {
      return <span className="bg-purple-950/60 text-purple-300 border border-purple-900/40 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded">Manager</span>;
    }
    return <span className="bg-slate-800 text-slate-300 border border-slate-700 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded">Employee</span>;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <History className="text-indigo-400" size={22} />
            <span>Query Audit History</span>
          </h2>
          <p className="text-slate-400 text-xs mt-1">
            Complete historical log of all natural-language searches, generated AST queries, execution status, and timing metrics.
          </p>
        </div>

        <button
          onClick={fetchHistory}
          disabled={loading}
          className="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-750 px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          <span>Refresh Logs</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-3 text-slate-500" />
          <input
            type="text"
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            placeholder="Search natural language queries, user email, or SQL..."
            className="w-full pl-10 pr-4 py-2 bg-slate-950/60 border border-slate-750 focus:border-indigo-500 rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-950/60 border border-slate-750 text-slate-300 rounded-xl px-3 py-2 text-xs font-medium focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="success">Success</option>
          <option value="blocked">Blocked</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {/* Table List */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-xl overflow-hidden">
        {filteredHistory.length === 0 ? (
          <div className="text-center py-16 text-slate-500 text-sm font-medium">
            No matching query logs found.
          </div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {filteredHistory.map((item) => (
              <div key={item.id} className="p-5 hover:bg-slate-850/40 transition flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    {getStatusBadge(item.status)}
                    <span className="text-xs font-bold text-slate-100">{item.natural_query}</span>
                    {item.user_email && (
                      <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 font-mono ml-auto md:ml-0 bg-slate-950/70 border border-slate-800 px-2 py-0.5 rounded-lg">
                        <span>👤 {item.user_email}</span>
                        {getRoleBadge(item.user_role)}
                      </span>
                    )}
                  </div>

                  {item.generated_sql && (
                    <div className="bg-slate-950 p-3 rounded-xl border border-slate-850 font-mono text-xs text-indigo-300 overflow-x-auto">
                      <code>{item.generated_sql}</code>
                    </div>
                  )}

                  <div className="flex items-center gap-4 text-[10px] text-slate-400 font-medium">
                    <span className="flex items-center gap-1">
                      <Clock size={11} /> {new Date(item.created_at).toLocaleString()}
                    </span>
                    {item.execution_time_ms && (
                      <span>Speed: <strong className="text-indigo-400 font-bold">{item.execution_time_ms} ms</strong></span>
                    )}
                    {item.chart_type && (
                      <span>Chart: <strong className="text-slate-300 uppercase">{item.chart_type}</strong></span>
                    )}
                    {item.results_count !== undefined && (
                      <span>Rows: <strong className="text-emerald-400 font-bold">{item.results_count}</strong></span>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => onRunQuery(item.natural_query)}
                  className="bg-indigo-650/20 hover:bg-indigo-600 text-indigo-400 hover:text-white border border-indigo-500/30 px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition flex-shrink-0"
                >
                  <Play size={13} />
                  <span>Re-Run</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
