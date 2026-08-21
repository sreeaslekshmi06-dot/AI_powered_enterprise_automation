import React, { useState, useEffect } from 'react';
import {
  BarChart, Bar, LineChart, Line, AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { BarChart3, LineChart as LineIcon, PieChart as PieIcon, Activity, LayoutGrid } from 'lucide-react';

export default function RechartsView({ chartConfig, columns, data }) {
  const [selectedType, setSelectedType] = useState('bar');

  useEffect(() => {
    if (chartConfig && chartConfig.type && chartConfig.type !== 'none') {
      setSelectedType(chartConfig.type);
    }
  }, [chartConfig]);

  if (!chartConfig || !data || data.length === 0) {
    return null;
  }

  const { xAxis, yAxis } = chartConfig;

  // Verify that the configured columns actually exist in the rows
  const xKey = xAxis && columns.includes(xAxis) ? xAxis : columns[0];
  const yKey = yAxis && columns.includes(yAxis) ? yAxis : (columns[1] || columns[0]);

  // Color palette for Pie/Doughnut components
  const COLORS = ['#4f46e5', '#8b5cf6', '#ec4899', '#f43f5e', '#10b981', '#f59e0b', '#3b82f6'];

  // Tooltip custom formatter
  const formatTooltipValue = (value, name) => {
    const lowerName = String(name).toLowerCase();
    if (typeof value === 'number' && (lowerName.includes('amount') || lowerName.includes('price') || lowerName.includes('revenue') || lowerName.includes('sales'))) {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
    }
    return typeof value === 'number' ? value.toLocaleString() : value;
  };

  const formatAxisLabel = (value) => {
    if (typeof value === 'number') {
      if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
      if (value >= 1e3) return `${(value / 1e3).toFixed(1)}k`;
      return value;
    }
    return value;
  };

  const cleanLabelName = (label) => {
    return String(label).replace(/_/g, ' ').toUpperCase();
  };

  // Render KPI Card if data is single metric or single row
  if (selectedType === 'kpi' || (data.length === 1 && columns.length <= 3 && selectedType === 'none')) {
    const row = data[0];
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col justify-between h-[320px]">
        <div className="flex justify-between items-center mb-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono">
            Key Performance Metric
          </h4>
          <span className="text-[10px] font-bold text-indigo-400 bg-indigo-950/60 border border-indigo-900/40 px-2 py-0.5 rounded uppercase">
            KPI Summary
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 my-auto">
          {columns.map((col) => {
            const val = row[col];
            const isCurrency = col.toLowerCase().includes('amount') || col.toLowerCase().includes('revenue') || col.toLowerCase().includes('price');
            const formatted = typeof val === 'number'
              ? (isCurrency ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val) : val.toLocaleString())
              : String(val);

            return (
              <div key={col} className="bg-slate-950/60 border border-slate-850 p-4 rounded-xl">
                <span className="text-[10px] font-mono font-bold uppercase text-slate-400 block mb-1">
                  {cleanLabelName(col)}
                </span>
                <span className="text-2xl font-bold text-white tracking-tight">
                  {formatted}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const renderChart = () => {
    switch (selectedType) {
      case 'line':
        return (
          <LineChart data={data} margin={{ top: 20, right: 30, left: 10, bottom: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey={xKey} stroke="#94a3b8" fontSize={11} tickLine={false} />
            <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={formatAxisLabel} />
            <Tooltip
              contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
              labelStyle={{ color: '#94a3b8', fontWeight: 'bold' }}
              itemStyle={{ color: '#fff' }}
              formatter={formatTooltipValue}
            />
            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
            <Line
              type="monotone"
              dataKey={yKey}
              name={cleanLabelName(yKey)}
              stroke="#4f46e5"
              strokeWidth={3}
              activeDot={{ r: 8 }}
              dot={{ strokeWidth: 2, r: 4 }}
            />
          </LineChart>
        );

      case 'area':
        return (
          <AreaChart data={data} margin={{ top: 20, right: 30, left: 10, bottom: 10 }}>
            <defs>
              <linearGradient id="colorY" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.8}/>
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey={xKey} stroke="#94a3b8" fontSize={11} tickLine={false} />
            <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={formatAxisLabel} />
            <Tooltip
              contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
              labelStyle={{ color: '#94a3b8', fontWeight: 'bold' }}
              itemStyle={{ color: '#fff' }}
              formatter={formatTooltipValue}
            />
            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
            <Area type="monotone" dataKey={yKey} name={cleanLabelName(yKey)} stroke="#6366f1" fillOpacity={1} fill="url(#colorY)" />
          </AreaChart>
        );

      case 'pie':
      case 'doughnut':
        const isDoughnut = selectedType === 'doughnut';
        return (
          <PieChart margin={{ top: 20, right: 30, left: 30, bottom: 20 }}>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              labelLine={true}
              label={({ name, percent }) => `${String(name).slice(0, 15)} (${(percent * 100).toFixed(0)}%)`}
              outerRadius={80}
              innerRadius={isDoughnut ? 50 : 0}
              fill="#8884d8"
              dataKey={yKey}
              nameKey={xKey}
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
              itemStyle={{ color: '#fff' }}
              formatter={formatTooltipValue}
            />
          </PieChart>
        );

      case 'bar':
      default:
        return (
          <BarChart data={data} margin={{ top: 20, right: 30, left: 10, bottom: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey={xKey} stroke="#94a3b8" fontSize={11} tickLine={false} />
            <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={formatAxisLabel} />
            <Tooltip
              contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
              labelStyle={{ color: '#94a3b8', fontWeight: 'bold' }}
              itemStyle={{ color: '#fff' }}
              formatter={formatTooltipValue}
            />
            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
            <Bar
              dataKey={yKey}
              name={cleanLabelName(yKey)}
              fill="#4f46e5"
              radius={[6, 6, 0, 0]}
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        );
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col h-[320px]">
      {/* Header and Type Toggler */}
      <div className="flex justify-between items-center mb-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 font-mono">
          Visual Representation ({selectedType.toUpperCase()})
        </h4>

        {/* Interactive Chart Type Controls */}
        <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 gap-1">
          <button
            onClick={() => setSelectedType('bar')}
            title="Bar Chart"
            className={`p-1.5 rounded-lg text-xs transition ${selectedType === 'bar' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <BarChart3 size={13} />
          </button>
          <button
            onClick={() => setSelectedType('line')}
            title="Line Chart"
            className={`p-1.5 rounded-lg text-xs transition ${selectedType === 'line' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <LineIcon size={13} />
          </button>
          <button
            onClick={() => setSelectedType('area')}
            title="Area Chart"
            className={`p-1.5 rounded-lg text-xs transition ${selectedType === 'area' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <Activity size={13} />
          </button>
          <button
            onClick={() => setSelectedType('pie')}
            title="Pie / Doughnut Chart"
            className={`p-1.5 rounded-lg text-xs transition ${selectedType === 'pie' || selectedType === 'doughnut' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <PieIcon size={13} />
          </button>
          <button
            onClick={() => setSelectedType('kpi')}
            title="KPI Card View"
            className={`p-1.5 rounded-lg text-xs transition ${selectedType === 'kpi' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
          >
            <LayoutGrid size={13} />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          {renderChart()}
        </ResponsiveContainer>
      </div>
    </div>
  );
}

