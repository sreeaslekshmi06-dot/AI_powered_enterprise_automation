import React, { useState } from 'react';
import { AlertCircle, RefreshCw, Package, Clock, TrendingUp, AlertTriangle, CheckCircle2, Search, Zap, ArrowDownRight, Flame } from 'lucide-react';
import { useI18n } from '../utils/i18n';

/**
 * StockAlertsPage
 * Props:
 *   alerts: { summary: { critical, warning, healthy }, alerts: [] }
 *   onRefresh: () => void
 */
export default function StockAlertsPage({ alerts, onRefresh }) {
  const { t } = useI18n();
  const { summary, alerts: alertList, connection_info } = alerts || { summary: {}, alerts: [] };

  const [searchTerm, setSearchTerm] = useState('');
  const [filterSeverity, setFilterSeverity] = useState('all'); // 'all', 'critical', 'warning', 'increasing'
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    if (onRefresh) await onRefresh();
    setTimeout(() => setRefreshing(false), 600);
  };

  // Helper to compute days until stockout (assuming 30-day sales velocity)
  const calculateStockoutDays = (stock, qtySold) => {
    if (!qtySold || qtySold <= 0) return stock > 0 ? 999 : 0;
    const dailyRate = qtySold / 30; // avg units sold per day
    const days = Math.round(stock / dailyRate);
    return Math.max(0, days);
  };

  // Filter alerts
  const filteredAlerts = (alertList || []).filter(item => {
    const matchesSearch = !searchTerm || 
      item.product_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.category?.toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;

    if (filterSeverity === 'critical') return item.severity === 'critical';
    if (filterSeverity === 'warning') return item.severity === 'warning';
    if (filterSeverity === 'increasing') return (item.total_qty_sold > 0 && (item.severity === 'critical' || item.severity === 'warning' || item.is_top_seller));

    return true;
  });

  const highDemandLowStockCount = (alertList || []).filter(
    a => (a.severity === 'critical' || a.severity === 'warning') && (a.total_qty_sold >= 10 || a.is_top_seller)
  ).length;

  return (
    <div className="max-w-6xl mx-auto space-y-6 text-slate-100">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold flex items-center gap-2.5">
              <div className="p-2 bg-rose-950/50 border border-rose-800/40 rounded-xl text-rose-400">
                <Package size={22} />
              </div>
              <span>{t('stock_alerts_title')}</span>
            </h2>
            {connection_info && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                Live Database: {connection_info.name || connection_info.db_type}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {t('stock_alerts_desc')}
          </p>
        </div>

        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold px-4 py-2.5 rounded-2xl text-xs transition shadow-lg shadow-indigo-600/20 self-start sm:self-auto"
        >
          <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
          <span>{t('refresh')}</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Critical Card */}
        <div 
          onClick={() => setFilterSeverity(filterSeverity === 'critical' ? 'all' : 'critical')}
          className={`cursor-pointer bg-slate-900 border rounded-3xl p-5 shadow-xl transition flex items-center gap-4 ${
            filterSeverity === 'critical' ? 'border-rose-500 bg-rose-950/20' : 'border-slate-800 hover:border-rose-800/50'
          }`}
        >
          <div className="p-3 rounded-2xl bg-rose-950/60 border border-rose-800/40 text-rose-400 flex-shrink-0">
            <AlertCircle size={24} className="animate-pulse" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
              {t('critical')} Stock
            </span>
            <p className="text-2xl font-black text-rose-400 mt-0.5">{summary?.critical ?? 0}</p>
            <span className="text-[10px] text-rose-300/80 font-medium">Stock ≤ Reorder Level</span>
          </div>
        </div>

        {/* Warning Card */}
        <div 
          onClick={() => setFilterSeverity(filterSeverity === 'warning' ? 'all' : 'warning')}
          className={`cursor-pointer bg-slate-900 border rounded-3xl p-5 shadow-xl transition flex items-center gap-4 ${
            filterSeverity === 'warning' ? 'border-amber-500 bg-amber-950/20' : 'border-slate-800 hover:border-amber-800/50'
          }`}
        >
          <div className="p-3 rounded-2xl bg-amber-950/60 border border-amber-800/40 text-amber-400 flex-shrink-0">
            <AlertTriangle size={24} />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
              {t('warning')} Nearing Reorder
            </span>
            <p className="text-2xl font-black text-amber-300 mt-0.5">{summary?.warning ?? 0}</p>
            <span className="text-[10px] text-amber-400/80 font-medium">Within 1.5x Reorder Threshold</span>
          </div>
        </div>

        {/* Surge Demand + Depletion Warning Card */}
        <div 
          onClick={() => setFilterSeverity(filterSeverity === 'increasing' ? 'all' : 'increasing')}
          className={`cursor-pointer bg-slate-900 border rounded-3xl p-5 shadow-xl transition flex items-center gap-4 ${
            filterSeverity === 'increasing' ? 'border-indigo-500 bg-indigo-950/30' : 'border-slate-800 hover:border-indigo-800/50'
          }`}
        >
          <div className="p-3 rounded-2xl bg-indigo-950/60 border border-indigo-800/40 text-indigo-400 flex-shrink-0">
            <Flame size={24} />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
              Surge Sales + Low Stock
            </span>
            <p className="text-2xl font-black text-indigo-300 mt-0.5">{highDemandLowStockCount}</p>
            <span className="text-[10px] text-indigo-400/80 font-medium">Fast depleting items 🔥</span>
          </div>
        </div>

        {/* Healthy Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl flex items-center gap-4">
          <div className="p-3 rounded-2xl bg-emerald-950/60 border border-emerald-800/40 text-emerald-400 flex-shrink-0">
            <CheckCircle2 size={24} />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
              {t('healthy')} Stock
            </span>
            <p className="text-2xl font-black text-emerald-300 mt-0.5">{summary?.healthy ?? 0}</p>
            <span className="text-[10px] text-emerald-400/80 font-medium">Ample warehouse supply</span>
          </div>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative flex-1 w-full">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t('search_products')}
            className="w-full bg-slate-950/80 border border-slate-800 focus:border-indigo-500 rounded-2xl pl-10 pr-4 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
          {[
            { id: 'all', label: t('all_severity') },
            { id: 'critical', label: '🔴 ' + t('filter_critical') },
            { id: 'warning', label: '🟡 ' + t('filter_warning') },
            { id: 'increasing', label: '🔥 Surge Sales' },
          ].map(f => (
            <button
              key={f.id}
              onClick={() => setFilterSeverity(f.id)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap transition ${
                filterSeverity === f.id
                  ? 'bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-600/30'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Product Stock Alert Cards */}
      {filteredAlerts && filteredAlerts.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredAlerts.map((item) => {
            const stock = Number(item.current_stock || 0);
            const reorder = Number(item.reorder_level || 20);
            const qtySold = Number(item.total_qty_sold || 0);
            const daysLeft = calculateStockoutDays(stock, qtySold);
            const isIncreasing = qtySold > 0;
            const stockPercent = Math.min(100, Math.round((stock / Math.max(reorder * 2, 1)) * 100));

            const isCritical = item.severity === 'critical';
            const isWarning = item.severity === 'warning';

            return (
              <div 
                key={item.product_id || item.product_name}
                className={`bg-slate-900 border rounded-3xl p-5 shadow-xl space-y-4 transition ${
                  isCritical 
                    ? 'border-rose-900/60 bg-gradient-to-br from-slate-900 via-slate-900 to-rose-950/20' 
                    : isWarning 
                    ? 'border-amber-900/50 bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/15'
                    : 'border-slate-800'
                }`}
              >
                {/* Top Row: Title & Badges */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-white">{item.product_name}</h3>
                      {item.is_top_seller && (
                        <span className="text-[9px] bg-indigo-950 text-indigo-300 border border-indigo-800 px-2 py-0.5 rounded-md font-bold uppercase tracking-wider flex items-center gap-1">
                          <Flame size={10} className="text-indigo-400" />
                          {t('top_seller')}
                        </span>
                      )}
                      {isIncreasing && (
                        <span className="text-[9px] bg-amber-950/60 text-amber-300 border border-amber-900/50 px-2 py-0.5 rounded-md font-bold flex items-center gap-1">
                          <TrendingUp size={10} className="text-amber-400" />
                          {t('increasing_sales')}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-500 uppercase font-semibold tracking-wider">
                      {item.category}
                    </span>
                  </div>

                  {/* Severity Badge */}
                  <span className={`text-[10px] uppercase font-bold tracking-wider px-2.5 py-1 rounded-full border flex-shrink-0 ${
                    isCritical 
                      ? 'bg-rose-950 text-rose-300 border-rose-800 animate-pulse' 
                      : isWarning 
                      ? 'bg-amber-950 text-amber-300 border-amber-800'
                      : 'bg-emerald-950 text-emerald-300 border-emerald-800'
                  }`}>
                    {isCritical ? '🔴 ' + t('critical') : isWarning ? '🟡 ' + t('warning') : '🟢 ' + t('healthy')}
                  </span>
                </div>

                {/* Stock Bar & Depletion Speed */}
                <div className="bg-slate-950/70 p-4 rounded-2xl border border-slate-850 space-y-3">
                  <div className="flex justify-between items-end text-xs">
                    <div>
                      <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider block">
                        Warehouse Stock Level
                      </span>
                      <span className={`text-base font-black ${isCritical ? 'text-rose-400' : isWarning ? 'text-amber-300' : 'text-emerald-300'}`}>
                        {stock} {t('units_in_stock')}
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider block">
                        {t('reorder_threshold')}
                      </span>
                      <span className="text-xs font-mono font-bold text-slate-300">
                        {reorder} units
                      </span>
                    </div>
                  </div>

                  {/* Visual Progress Bar */}
                  <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${
                        isCritical ? 'bg-rose-500' : isWarning ? 'bg-amber-400' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.max(5, stockPercent)}%` }}
                    />
                  </div>

                  {/* Stockout Timeline & Velocity */}
                  <div className="flex justify-between items-center text-[11px] pt-1 border-t border-slate-850 text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <Clock size={12} className={daysLeft <= 7 ? "text-rose-400" : "text-slate-400"} />
                      <span>
                        {t('days_to_stockout')}:{" "}
                        <strong className={`font-mono font-bold ${daysLeft <= 7 ? 'text-rose-400' : daysLeft <= 14 ? 'text-amber-300' : 'text-slate-200'}`}>
                          {daysLeft >= 999 ? "Ample (>30d)" : `~${daysLeft} days`}
                        </strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 font-mono">
                      <span>Sales: <strong className="text-slate-200">{qtySold} units (${item.total_revenue || 0})</strong></span>
                    </div>
                  </div>
                </div>

                {/* AI Recommendation */}
                {item.recommendation && (
                  <div className={`p-3 rounded-2xl border text-xs leading-relaxed ${
                    isCritical 
                      ? 'bg-rose-950/20 border-rose-900/30 text-rose-200' 
                      : isWarning
                      ? 'bg-amber-950/20 border-amber-900/30 text-amber-200'
                      : 'bg-slate-950/40 border-slate-800 text-slate-300'
                  }`}>
                    <div className="flex items-start gap-2">
                      <Zap size={14} className={`flex-shrink-0 mt-0.5 ${isCritical ? 'text-rose-400' : 'text-amber-400'}`} />
                      <p className="text-[11px]">
                        <strong className="text-white uppercase text-[9px] tracking-wider mr-1">AI Recommendation:</strong>
                        {item.recommendation}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center text-slate-400 space-y-2">
          <Package size={36} className="mx-auto text-slate-600" />
          <p className="text-sm font-semibold text-slate-300">No stock alerts found</p>
          <p className="text-xs text-slate-500">All product inventory levels are currently above reorder thresholds.</p>
        </div>
      )}
    </div>
  );
}
