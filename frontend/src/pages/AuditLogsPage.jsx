import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';
import { ShieldCheck, Search, Clock, User, Activity, Loader2, RefreshCw, Terminal, Eye, Database, CheckCircle, AlertTriangle } from 'lucide-react';

export default function AuditLogsPage() {
  const [activeTab, setActiveTab] = useState('activity'); // 'activity' | 'security'
  const [securityLogs, setSecurityLogs] = useState([]);
  const [userActivity, setUserActivity] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');

  useEffect(() => {
    fetchAllLogs();
  }, []);

  const fetchAllLogs = async () => {
    setLoading(true);
    const [secRes, actRes] = await Promise.all([
      apiRequest('/api/admin/audit-logs'),
      apiRequest('/api/admin/activity')
    ]);
    setLoading(false);

    if (secRes.success) setSecurityLogs(secRes.data || []);
    if (actRes.success) setUserActivity(actRes.data || []);
  };

  const filteredActivity = userActivity.filter(item => {
    const matchesRole = roleFilter === 'ALL' || (item.user_role || '').toLowerCase() === roleFilter.toLowerCase();
    const q = filterText.toLowerCase();
    const matchesText =
      (item.user_email || '').toLowerCase().includes(q) ||
      (item.natural_query || '').toLowerCase().includes(q) ||
      (item.generated_sql || '').toLowerCase().includes(q) ||
      (item.user_role || '').toLowerCase().includes(q);
    return matchesRole && matchesText;
  });

  const filteredSecurity = securityLogs.filter(l =>
    (l.username || '').toLowerCase().includes(filterText.toLowerCase()) ||
    (l.action || '').toLowerCase().includes(filterText.toLowerCase()) ||
    (l.details || '').toLowerCase().includes(filterText.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <ShieldCheck className="text-indigo-400" size={22} />
            <span>Admin Surveillance & Audit Intelligence</span>
          </h2>
          <p className="text-slate-400 text-xs mt-1">
            Real-time monitoring of all employee and manager natural language searches, database queries, and system security events.
          </p>
        </div>

        <button
          onClick={fetchAllLogs}
          disabled={loading}
          className="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-750 px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shadow-lg"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          <span>Refresh Live Logs</span>
        </button>
      </div>

      {/* Mode Selector Tabs */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="flex bg-slate-900/80 border border-slate-800 p-1 rounded-2xl gap-1">
          <button
            onClick={() => setActiveTab('activity')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
              activeTab === 'activity'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity size={14} />
            <span>User Search & Data Queries ({userActivity.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
              activeTab === 'security'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck size={14} />
            <span>System Security Events ({securityLogs.length})</span>
          </button>
        </div>

        {activeTab === 'activity' && (
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase font-bold text-slate-500 font-mono">Role Filter:</span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="bg-slate-900 border border-slate-800 text-xs text-slate-200 rounded-xl px-3 py-1.5 focus:outline-none focus:border-indigo-500 font-semibold"
            >
              <option value="ALL">All Roles</option>
              <option value="employee">Employees Only</option>
              <option value="manager">Managers Only</option>
              <option value="admin">Admins Only</option>
            </select>
          </div>
        )}
      </div>

      {/* Search Filter */}
      <div className="relative">
        <Search size={16} className="absolute left-3.5 top-3 text-slate-500" />
        <input
          type="text"
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder={
            activeTab === 'activity'
              ? 'Filter by user email, searched question, SQL keyword, or role...'
              : 'Filter system events by username, action type, or details...'
          }
          className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-800 focus:border-indigo-500 rounded-2xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none shadow-inner"
        />
      </div>

      {/* Tab 1: User Search & Data Access Monitoring */}
      {activeTab === 'activity' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-xl overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 space-y-2">
              <Loader2 size={30} className="animate-spin text-indigo-500" />
              <p className="text-slate-500 text-xs">Loading user search activity...</p>
            </div>
          ) : filteredActivity.length === 0 ? (
            <div className="text-center py-16 text-slate-500 text-sm font-medium">
              No user search activity recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-850/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                    <th className="px-5 py-3.5">User / Role</th>
                    <th className="px-5 py-3.5">Natural Language Question Asked</th>
                    <th className="px-5 py-3.5">Generated SQL & Data Access</th>
                    <th className="px-5 py-3.5">Rows Returned</th>
                    <th className="px-5 py-3.5">Speed</th>
                    <th className="px-5 py-3.5">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40 text-slate-300 font-medium">
                  {filteredActivity.map((act) => (
                    <tr key={act.id} className="hover:bg-slate-800/30 transition">
                      {/* User & Role */}
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-100 flex items-center gap-1.5">
                            <User size={12} className="text-indigo-400" />
                            {act.user_email}
                          </span>
                          <span className={`text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded w-fit mt-1 border ${
                            act.user_role === 'admin'
                              ? 'bg-purple-950/60 text-purple-300 border-purple-800/50'
                              : act.user_role === 'manager'
                              ? 'bg-indigo-950/60 text-indigo-300 border-indigo-800/50'
                              : 'bg-slate-800 text-slate-300 border-slate-700'
                          }`}>
                            {act.user_role}
                          </span>
                        </div>
                      </td>

                      {/* Natural Query */}
                      <td className="px-5 py-3.5 font-medium text-slate-200 max-w-xs">
                        <p className="line-clamp-2">{act.natural_query}</p>
                      </td>

                      {/* Generated SQL */}
                      <td className="px-5 py-3.5 max-w-sm">
                        <div className="font-mono text-[11px] bg-slate-950/80 border border-slate-800 p-2 rounded-xl text-emerald-400 break-all leading-tight max-h-20 overflow-y-auto">
                          {act.generated_sql || 'Conversational Chat (No SQL)'}
                        </div>
                      </td>

                      {/* Rows Returned */}
                      <td className="px-5 py-3.5 whitespace-nowrap font-mono">
                        <span className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-indigo-300 font-bold">
                          {act.results_count ?? 0} rows
                        </span>
                      </td>

                      {/* Execution Speed */}
                      <td className="px-5 py-3.5 whitespace-nowrap font-mono text-slate-400">
                        {act.execution_time_ms ? `${act.execution_time_ms}ms` : '—'}
                      </td>

                      {/* Timestamp */}
                      <td className="px-5 py-3.5 whitespace-nowrap text-slate-400">
                        {new Date(act.created_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: System Security Audit Trail */}
      {activeTab === 'security' && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-xl overflow-hidden">
          {loading ? (
            <div className="flex justify-center py-20">
              <Loader2 size={30} className="animate-spin text-indigo-500" />
            </div>
          ) : filteredSecurity.length === 0 ? (
            <div className="text-center py-16 text-slate-500 text-sm font-medium">
              No security events recorded.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-850/60 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                    <th className="px-6 py-4">Event ID</th>
                    <th className="px-6 py-4">Timestamp</th>
                    <th className="px-6 py-4">User</th>
                    <th className="px-6 py-4">Action</th>
                    <th className="px-6 py-4">Details & Target</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40 text-slate-300 font-medium">
                  {filteredSecurity.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-800/25 transition">
                      <td className="px-6 py-3.5 font-mono text-indigo-400 font-bold">#{log.id}</td>
                      <td className="px-6 py-3.5 text-slate-400 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td className="px-6 py-3.5 font-bold text-slate-100 flex items-center gap-1.5">
                        <User size={13} className="text-slate-400" />
                        {log.username}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-950 border border-slate-800 text-indigo-300 px-2 py-0.5 rounded-md">
                          {log.action}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 font-mono text-[11px] text-slate-400 leading-relaxed max-w-md break-all">
                        {log.details}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
