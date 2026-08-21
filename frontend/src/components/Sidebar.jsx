import React, { useState } from 'react';
import {
  History, TableProperties, ChevronDown, ChevronRight, BadgeAlert, BadgeCheck, ShieldAlert,
  BarChart3, Bot, DatabaseZap, Bookmark, LineChart, FileText, Users, Lock, ShieldCheck,
  Package, Database
} from 'lucide-react';
import { useI18n } from '../utils/i18n';

export default function Sidebar({ history, schema, onSelectHistory, activeQueryId, user, activeTab, setActiveTab, alertSummary = {} }) {
  const { t } = useI18n();
  const [sidebarTab, setSidebarTab] = useState('menu');
  const [expandedTables, setExpandedTables] = useState({});

  const toggleTable = (tName) => setExpandedTables(prev => ({ ...prev, [tName]: !prev[tName] }));

  const getStatusBadge = (status) => {
    switch (status) {
      case 'success': return <BadgeCheck className="text-emerald-500 w-4 h-4 flex-shrink-0" />;
      case 'blocked': return <ShieldAlert className="text-amber-500 w-4 h-4 flex-shrink-0" />;
      default:        return <BadgeAlert  className="text-rose-500  w-4 h-4 flex-shrink-0" />;
    }
  };

  // Group history items by date label (exclude chat records)
  const groupHistory = (items) => {
    if (!Array.isArray(items) || items.length === 0) return [];
    const validItems = items.filter(item => item && item.status !== 'chat' && item.generated_sql !== 'CHAT');
    if (validItems.length === 0) return [];
    const now   = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);

    const groups = {};
    for (const item of validItems) {
      const d = new Date(item.created_at);
      const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      let label;
      if (day >= today)          label = 'Today';
      else if (day >= yesterday) label = 'Yesterday';
      else                       label = d.toLocaleDateString([], { month: 'short', day: 'numeric' });

      if (!groups[label]) groups[label] = [];
      groups[label].push(item);
    }
    const ordered = [];
    if (groups['Today'])     ordered.push({ label: 'Today',     items: groups['Today'] });
    if (groups['Yesterday']) ordered.push({ label: 'Yesterday', items: groups['Yesterday'] });
    Object.keys(groups)
      .filter(k => k !== 'Today' && k !== 'Yesterday')
      .sort((a, b) => new Date(b) - new Date(a))
      .forEach(k => ordered.push({ label: k, items: groups[k] }));
    return ordered;
  };

  const historyGroups = groupHistory(history);
  const totalAlerts   = (alertSummary.critical || 0) + (alertSummary.warning || 0);

  return (
    <div className="w-80 bg-slate-900 border-r border-slate-800 flex flex-col h-[calc(100vh-65px)] text-slate-300">
      {/* Top Tab Switcher */}
      <div className="flex border-b border-slate-800 p-2 gap-1 bg-slate-950/50">
        {[
          { id: 'menu',    label: 'Workspace' },
          { id: 'history', label: t('history'),  icon: <History size={13} /> },
          { id: 'schema',  label: 'Schema',   icon: <TableProperties size={13} /> },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setSidebarTab(tab.id)}
            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition ${
              sidebarTab === tab.id
                ? 'bg-slate-800 text-white shadow-sm border border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6">

        {/* ── Workspace Menu ─────────────────────────── */}
        {sidebarTab === 'menu' && (
          <div className="space-y-6">
            {/* Core Console */}
            <div className="space-y-1">
              <h4 className="text-[10px] uppercase font-bold text-slate-500 tracking-wider px-3 mb-2 font-mono">Core Console</h4>

              {[
                { id: 'dashboard', icon: <BarChart3 size={15} />, label: t('dashboard') },
                { id: 'chatbot',   icon: <Bot size={15} />,       label: t('chatbot') },
                { id: 'db_manager',icon: <DatabaseZap size={15} />,label: t('db_manager') },
              ].map(item => (
                <button key={item.id} onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === item.id
                      ? 'bg-indigo-650/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                  }`}>
                  {item.icon}<span>{item.label}</span>
                </button>
              ))}
            </div>

            {/* Business Intelligence */}
            <div className="space-y-1">
              <h4 className="text-[10px] uppercase font-bold text-slate-500 tracking-wider px-3 mb-2 font-mono">Business Intelligence</h4>

              {[
                { id: 'analytics',    icon: <LineChart size={15} />, label: t('analytics') },
                { id: 'reports',      icon: <FileText size={15} />,  label: t('reports') },
                { id: 'saved',        icon: <Bookmark size={15} />,  label: t('saved_queries') },
                { id: 'history_page', icon: <History size={15} />,   label: t('history') },
              ].map(item => (
                <button key={item.id} onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                    activeTab === item.id
                      ? 'bg-indigo-650/20 text-indigo-300 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                  }`}>
                  {item.icon}<span>{item.label}</span>
                </button>
              ))}

              {/* Stock Alerts button with live badge */}
              <button onClick={() => setActiveTab('stock_alerts')}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                  activeTab === 'stock_alerts'
                    ? 'bg-rose-950/30 text-rose-300 border border-rose-800/40'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}>
                <Package size={15} />
                <span className="flex-1 text-left">{t('stock_alerts')}</span>
                {totalAlerts > 0 && (
                  <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-full border ${
                    (alertSummary.critical || 0) > 0
                      ? 'bg-rose-950 text-rose-300 border-rose-800'
                      : 'bg-amber-950 text-amber-300 border-amber-800'
                  }`}>
                    {totalAlerts}
                  </span>
                )}
              </button>
            </div>

            {/* Admin Exclusive Section (STRICTLY ADMIN ONLY) */}
            {user && user.role === 'admin' && (
              <div className="space-y-1 pt-2 border-t border-slate-800">
                <h4 className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider px-3 mb-2 font-mono flex items-center justify-between">
                  <span>Administration</span>
                  <span className="bg-indigo-950 text-indigo-300 text-[8px] px-1.5 py-0.5 rounded border border-indigo-900">
                    ADMIN EXCLUSIVE
                  </span>
                </h4>

                {[
                  { id: 'users',          icon: <Users size={15} />,       label: t('users_manager') },
                  { id: 'access_control', icon: <Lock size={15} />,        label: t('access_control') },
                  { id: 'db_connections', icon: <Database size={15} />,    label: 'Database Connections' },
                  { id: 'audit_logs',     icon: <ShieldCheck size={15} />, label: 'Audit & Activity Logs' },
                ].map(item => (
                  <button key={item.id} onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition ${
                      activeTab === item.id
                        ? 'bg-purple-950/40 text-purple-300 border border-purple-800/50'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                    }`}>
                    {item.icon}<span>{item.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── History Tab ────────────────────────────── */}
        {sidebarTab === 'history' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <span>Past Queries</span>
                <span className="bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded text-[10px]">
                  {Array.isArray(history) ? history.length : 0}
                </span>
              </h3>
            </div>

            {!Array.isArray(history) || history.length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-sm">
                No search queries yet. Try asking a business question!
              </div>
            ) : (
              <div className="space-y-4">
                {historyGroups.map(group => (
                  <div key={group.label}>
                    <p className="text-[9px] uppercase font-black text-slate-600 tracking-widest px-1 mb-1.5">{group.label}</p>
                    <div className="space-y-1.5">
                      {group.items.map(item => (
                        <div
                          key={item.id}
                          onClick={() => onSelectHistory(item)}
                          className={`p-3 rounded-xl border cursor-pointer transition ${
                            activeQueryId === item.id
                              ? 'bg-indigo-650/15 border-indigo-500/50 text-white shadow-sm'
                              : 'bg-slate-800/45 border-slate-800 hover:bg-slate-800 hover:border-slate-700/80'
                          }`}
                        >
                          <div className="flex justify-between items-start gap-2">
                            <p className="text-xs font-semibold line-clamp-2 leading-relaxed">
                              {item.natural_query}
                            </p>
                            {getStatusBadge(item.status)}
                          </div>

                          <div className="flex justify-between items-center mt-2 text-[10px] text-slate-500 font-medium">
                            <span>{new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            <div className="flex items-center gap-2">
                              {item.results_count != null && item.status === 'success' && (
                                <span className="text-slate-400">{item.results_count} rows</span>
                              )}
                              {item.execution_time_ms != null && item.status === 'success' && (
                                <span className="text-indigo-400 bg-indigo-950/40 px-1.5 py-0.5 rounded border border-indigo-900/30">
                                  {item.execution_time_ms}ms
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── Schema Tab ─────────────────────────────── */}
        {sidebarTab === 'schema' && (
          <div className="space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Database Directory</h3>

            {Object.keys(schema).length === 0 ? (
              <div className="text-center py-8 text-slate-500 text-sm">No schema information available.</div>
            ) : (
              <div className="space-y-3">
                {Object.entries(schema)
                  .filter(([k]) => !['success', 'status'].includes(k))
                  .map(([tableName, tableDetails]) => {
                    const isExpanded = !!expandedTables[tableName];
                    return (
                      <div key={tableName} className="border border-slate-850 rounded-xl overflow-hidden bg-slate-950/20">
                        <button
                          onClick={() => toggleTable(tableName)}
                          className="w-full flex items-center justify-between p-3 bg-slate-850/50 hover:bg-slate-800/50 transition text-left text-sm font-semibold"
                        >
                          <span className="text-indigo-400 font-mono">{tableName}</span>
                          {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        </button>
                        {isExpanded && tableDetails && tableDetails.columns && (
                          <div className="p-3 border-t border-slate-850 bg-slate-900/40 space-y-3">
                            <p className="text-xs text-slate-400 italic font-medium leading-relaxed">
                              {tableDetails.description}
                            </p>
                            <div className="border-t border-slate-850 pt-2 space-y-2">
                              {tableDetails.columns.map((col) => (
                                <div key={col.name} className="text-xs flex flex-col gap-0.5 pb-1.5 border-b border-slate-850/50 last:border-0 last:pb-0">
                                  <div className="flex justify-between font-mono">
                                    <span className="font-semibold text-slate-300">{col.name}</span>
                                    <span className="text-slate-500 text-[10px]">{col.type}</span>
                                  </div>
                                  <span className="text-[10px] text-slate-400">{col.description}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
