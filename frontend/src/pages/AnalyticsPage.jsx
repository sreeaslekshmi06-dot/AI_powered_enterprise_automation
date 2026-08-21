import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';
import { BarChart3, TrendingUp, DollarSign, ShoppingBag, Package, MapPin, Loader2, Award, AlertCircle } from 'lucide-react';
import RechartsView from '../components/RechartsView';

export default function AnalyticsPage({ user }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    setLoading(true);
    const res = await apiRequest('/api/analytics/summary');
    setLoading(false);
    if (res.success) {
      setSummary(res);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3">
        <Loader2 size={36} className="animate-spin text-indigo-500" />
        <p className="text-slate-400 text-xs font-semibold">Calculating live business analytics from Firestore...</p>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="bg-rose-950/20 border border-rose-900/30 text-rose-300 p-6 rounded-2xl text-center text-xs">
        Failed to load executive analytics summary.
      </div>
    );
  }

  const { metrics, regionShare, topProducts, monthlyTrend, lowStockCount, connection_info } = summary;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <BarChart3 className="text-indigo-400" size={22} />
              <span>Executive Intelligence Analytics</span>
            </h2>
            {connection_info && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                Live Database: {connection_info.name || connection_info.db_type}
              </span>
            )}
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Real-time aggregated KPIs across revenue, regional distribution, top product models, and inventory levels.
          </p>
        </div>

        <button
          onClick={fetchAnalytics}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold border border-slate-800 transition shadow-sm self-start sm:self-auto"
        >
          <span>Refresh Analytics</span>
        </button>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-lg flex items-center gap-4">
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400">
            <DollarSign size={22} />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Gross Revenue</span>
            <h3 className="text-xl font-bold text-white tracking-tight">
              ${metrics.totalRevenue.toLocaleString()}
            </h3>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-lg flex items-center gap-4">
          <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
            <ShoppingBag size={22} />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Total Orders</span>
            <h3 className="text-xl font-bold text-white tracking-tight">
              {metrics.totalOrders.toLocaleString()}
            </h3>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-lg flex items-center gap-4">
          <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl text-purple-400">
            <MapPin size={22} />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Top Region</span>
            <h3 className="text-xl font-bold text-white tracking-tight">
              {metrics.topRegion}
            </h3>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-lg flex items-center gap-4">
          <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-400">
            <Award size={22} />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Top Product</span>
            <h3 className="text-sm font-bold text-white leading-snug line-clamp-1">
              {metrics.topProduct}
            </h3>
          </div>
        </div>
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Monthly Trend */}
        <RechartsView
          chartConfig={{ type: 'line', xAxis: 'month', yAxis: 'total_sales' }}
          columns={['month', 'total_sales']}
          data={monthlyTrend}
        />

        {/* Regional Market Share */}
        <RechartsView
          chartConfig={{ type: 'pie', xAxis: 'region', yAxis: 'total_sales' }}
          columns={['region', 'total_sales']}
          data={regionShare}
        />
      </div>

      {/* Top 5 Products Bar Chart */}
      <RechartsView
        chartConfig={{ type: 'bar', xAxis: 'product_name', yAxis: 'total_sales' }}
        columns={['product_name', 'total_sales']}
        data={topProducts}
      />

      {/* Stock Health Banner */}
      {lowStockCount > 0 && (
        <div className="bg-amber-950/20 border border-amber-900/30 p-5 rounded-2xl flex items-center justify-between gap-4 text-xs font-semibold">
          <div className="flex items-center gap-3 text-amber-300">
            <AlertCircle size={20} className="text-amber-500 flex-shrink-0" />
            <span>
              Warehouse Inventory Alert: <strong className="text-white font-bold">{lowStockCount} items</strong> are currently below minimum safety stock levels (&lt; 20 units).
            </span>
          </div>
          <span className="text-[10px] bg-amber-950 text-amber-400 border border-amber-800 px-3 py-1.5 rounded-xl uppercase tracking-wider font-bold">
            Reorder Recommended
          </span>
        </div>
      )}
    </div>
  );
}
