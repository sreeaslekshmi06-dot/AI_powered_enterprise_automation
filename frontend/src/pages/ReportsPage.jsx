import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';
import { FileText, Printer, Sparkles, Shield, DollarSign, ShoppingBag, Package, MapPin, Loader2, RefreshCw, AlertTriangle, TrendingUp } from 'lucide-react';

export default function ReportsPage({ user }) {
  const [activeReport, setActiveReport] = useState('sales');
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchReportData();
  }, []);

  const fetchReportData = async () => {
    setLoading(true);
    const res = await apiRequest('/api/reports/data');
    setLoading(false);
    if (res.success) {
      setReportData(res);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-3">
        <Loader2 size={36} className="animate-spin text-indigo-500" />
        <p className="text-slate-400 text-xs font-semibold">Compiling real-time executive report from database collections...</p>
      </div>
    );
  }

  if (!reportData) {
    return (
      <div className="bg-rose-950/20 border border-rose-900/30 text-rose-300 p-6 rounded-2xl text-center text-xs">
        Failed to load executive reports data.
      </div>
    );
  }

  const { sales_report, regional_report, inventory_report, generated_at, connection_info } = reportData;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <FileText className="text-indigo-400" size={22} />
              <span>Executive Business Reports</span>
            </h2>
            {connection_info && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                Live Database: {connection_info.name || connection_info.db_type}
              </span>
            )}
          </div>
          <p className="text-slate-400 text-xs mt-1">
            Real-time computed intelligence compiled directly from live database transactions.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={fetchReportData}
            disabled={loading}
            className="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-750 px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
          <button
            onClick={handlePrint}
            className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shadow-lg"
          >
            <Printer size={14} />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Report Selector Tabs */}
      <div className="flex border-b border-slate-800 p-1 bg-slate-900/60 rounded-2xl gap-2 w-fit">
        <button
          onClick={() => setActiveReport('sales')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${activeReport === 'sales' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
        >
          Sales & Revenue Performance
        </button>
        <button
          onClick={() => setActiveReport('regional')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${activeReport === 'regional' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
        >
          Regional Market Share
        </button>
        <button
          onClick={() => setActiveReport('inventory')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${activeReport === 'inventory' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
        >
          Inventory & Supply Chain
        </button>
      </div>

      {/* Report Container */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl space-y-6">
        {/* Report Document Header */}
        <div className="border-b border-slate-800 pb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <span className="text-[10px] uppercase font-bold text-indigo-400 tracking-widest block mb-1">
              Confidential Real-Time Intelligence Document
            </span>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              {activeReport === 'sales' && 'Live Enterprise Sales & Revenue Performance Report'}
              {activeReport === 'regional' && 'Geographical Market Sector Breakdown & Regional Sales'}
              {activeReport === 'inventory' && 'Live Catalog Inventory & Supply Chain Health Audit'}
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Generated: <strong className="text-slate-200">{new Date(generated_at).toLocaleString()}</strong> | Viewer: <strong className="text-slate-200">{user.email} ({user.role})</strong>
            </p>
          </div>
          <div className="bg-indigo-950/60 border border-indigo-900/40 p-3 rounded-2xl text-right flex-shrink-0">
            <span className="text-[10px] font-mono text-slate-400 uppercase block font-bold">Data Integrity</span>
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">100% Live DB Sync</span>
          </div>
        </div>

        {/* ── REPORT 1: SALES & REVENUE PERFORMANCE ── */}
        {activeReport === 'sales' && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Gross Revenue</span>
                <span className="text-xl font-bold text-emerald-400 font-mono">
                  ${sales_report.gross_revenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Orders</span>
                <span className="text-xl font-bold text-indigo-400 font-mono">
                  {sales_report.total_orders}
                </span>
              </div>
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Units Sold</span>
                <span className="text-xl font-bold text-purple-400 font-mono">
                  {sales_report.total_units_sold}
                </span>
              </div>
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Avg Order Value</span>
                <span className="text-xl font-bold text-amber-400 font-mono">
                  ${sales_report.avg_order_value.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Top 5 Products Table */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300 font-mono flex items-center gap-1.5">
                <TrendingUp size={14} /> Top 5 Revenue Generating Products
              </h3>
              <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-850/60 text-slate-400 font-bold border-b border-slate-800 uppercase text-[10px]">
                      <th className="px-4 py-2.5">Product</th>
                      <th className="px-4 py-2.5">Category</th>
                      <th className="px-4 py-2.5">Units Sold</th>
                      <th className="px-4 py-2.5">Total Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40 text-slate-300">
                    {sales_report.top_products.map((p, i) => (
                      <tr key={i} className="hover:bg-slate-900/50">
                        <td className="px-4 py-2.5 font-bold text-white flex items-center gap-2">
                          <span className="text-indigo-400 font-mono">#{i + 1}</span> {p.product_name}
                        </td>
                        <td className="px-4 py-2.5 text-slate-400">{p.category}</td>
                        <td className="px-4 py-2.5 font-mono text-slate-200">{p.units_sold}</td>
                        <td className="px-4 py-2.5 font-mono font-bold text-emerald-400">${p.total_sales.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Category Breakdown */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300 font-mono">
                Category Revenue Contribution
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {sales_report.category_breakdown.map((cat, i) => (
                  <div key={i} className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-white">{cat.category}</span>
                      <span className="font-mono text-emerald-400 font-bold">${cat.total_sales.toLocaleString()}</span>
                    </div>
                    <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-indigo-500 h-full rounded-full"
                        style={{ width: `${cat.market_share_pct}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-slate-500">
                      <span>{cat.units_sold} units ({cat.order_count} orders)</span>
                      <span>{cat.market_share_pct}% of gross</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── REPORT 2: REGIONAL MARKET SHARE ── */}
        {activeReport === 'regional' && (
          <div className="space-y-6">
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 flex justify-between items-center">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Leading Territory</span>
                <h3 className="text-xl font-bold text-white">{regional_report.top_region} Region</h3>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Territory Volume</span>
                <span className="text-xl font-bold text-emerald-400 font-mono">
                  ${regional_report.top_region_revenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            {/* Regional Table */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-300 font-mono">
                Territory Breakdown
              </h3>
              <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-850/60 text-slate-400 font-bold border-b border-slate-800 uppercase text-[10px]">
                      <th className="px-4 py-2.5">Region</th>
                      <th className="px-4 py-2.5">Total Sales</th>
                      <th className="px-4 py-2.5">Units</th>
                      <th className="px-4 py-2.5">Avg Ticket</th>
                      <th className="px-4 py-2.5">Top Selling Item</th>
                      <th className="px-4 py-2.5">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/40 text-slate-300">
                    {regional_report.regional_breakdown.map((r, i) => (
                      <tr key={i} className="hover:bg-slate-900/50">
                        <td className="px-4 py-3 font-bold text-white flex items-center gap-1.5">
                          <MapPin size={13} className="text-indigo-400" />
                          {r.region}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold text-emerald-400">${r.total_sales.toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                        <td className="px-4 py-3 font-mono text-slate-200">{r.units_sold}</td>
                        <td className="px-4 py-3 font-mono text-slate-400">${r.avg_ticket}</td>
                        <td className="px-4 py-3 text-slate-300">{r.top_product}</td>
                        <td className="px-4 py-3 font-mono text-indigo-300 font-bold">{r.market_share_pct}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ── REPORT 3: INVENTORY & SUPPLY CHAIN ── */}
        {activeReport === 'inventory' && (
          <div className="space-y-6">
            {/* Inventory Metric Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Catalog SKUs</span>
                <span className="text-xl font-bold text-white font-mono">{inventory_report.total_skus}</span>
              </div>
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Stock Units</span>
                <span className="text-xl font-bold text-indigo-400 font-mono">{inventory_report.total_stock_units}</span>
              </div>
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Inventory Valuation</span>
                <span className="text-xl font-bold text-emerald-400 font-mono">
                  ${inventory_report.inventory_valuation.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Critical Low Stock</span>
                <span className={`text-xl font-bold font-mono ${inventory_report.critical_count > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {inventory_report.critical_count} items
                </span>
              </div>
            </div>

            {/* Critical Low Stock Table */}
            {inventory_report.critical_count > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-rose-400 font-mono flex items-center gap-1.5">
                  <AlertTriangle size={14} /> Immediate Replenishment Required (Stock &le; Reorder Level)
                </h3>
                <div className="bg-slate-950 rounded-2xl border border-rose-900/40 overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-rose-950/30 text-rose-300 font-bold border-b border-rose-900/40 uppercase text-[10px]">
                        <th className="px-4 py-2.5">Product</th>
                        <th className="px-4 py-2.5">Category</th>
                        <th className="px-4 py-2.5">Current Stock</th>
                        <th className="px-4 py-2.5">Reorder Level</th>
                        <th className="px-4 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/40 text-slate-300">
                      {inventory_report.critical_low_stock.map((p, i) => (
                        <tr key={i} className="hover:bg-rose-950/10">
                          <td className="px-4 py-2.5 font-bold text-white">{p.product_name}</td>
                          <td className="px-4 py-2.5 text-slate-400">{p.category}</td>
                          <td className="px-4 py-2.5 font-mono font-bold text-rose-400">{p.stock} units</td>
                          <td className="px-4 py-2.5 font-mono text-slate-400">{p.reorder_level} units</td>
                          <td className="px-4 py-2.5">
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-rose-950 text-rose-300 border border-rose-800">
                              {p.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
