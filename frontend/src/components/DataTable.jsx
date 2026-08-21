import React, { useState } from 'react';
import { ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight } from 'lucide-react';

export default function DataTable({ columns, data }) {
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });
  const [currentPage, setCurrentPage] = useState(1);
  const rowsPerPage = 10;

  if (!data || data.length === 0) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center text-slate-500 text-sm">
        No records returned by this query.
      </div>
    );
  }

  // Sorting logic
  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const sortedData = [...data].sort((a, b) => {
    if (!sortConfig.key) return 0;
    const aValue = a[sortConfig.key];
    const bValue = b[sortConfig.key];

    if (aValue == null) return 1;
    if (bValue == null) return -1;

    if (typeof aValue === 'number' && typeof bValue === 'number') {
      return sortConfig.direction === 'asc' ? aValue - bValue : bValue - aValue;
    }

    const aStr = String(aValue).toLowerCase();
    const bStr = String(bValue).toLowerCase();
    return sortConfig.direction === 'asc'
      ? aStr.localeCompare(bStr)
      : bStr.localeCompare(aStr);
  });

  // Pagination logic
  const totalPages = Math.ceil(sortedData.length / rowsPerPage);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const paginatedData = sortedData.slice(startIndex, startIndex + rowsPerPage);

  const formatCellValue = (val, colName) => {
    if (val == null) return <span className="text-slate-600 italic">null</span>;
    if (typeof val === 'boolean') return val ? 'true' : 'false';
    
    // Auto format currency for pricing/amount fields
    const nameLower = colName.toLowerCase();
    if (typeof val === 'number' && (nameLower.includes('amount') || nameLower.includes('price') || nameLower.includes('revenue'))) {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
    }
    return String(val);
  };

  const exportToCSV = () => {
    if (!data || data.length === 0) return;
    const headers = columns.join(',');
    const rows = data.map(row => 
      columns.map(col => {
        let val = row[col];
        if (val == null) return '""';
        let str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      }).join(',')
    );
    const csvContent = [headers, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `query_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden flex flex-col">
      {/* Export Toolbar */}
      <div className="bg-slate-950/80 px-6 py-2.5 border-b border-slate-800 flex justify-between items-center text-xs font-semibold text-slate-400">
        <span>Returned Data ({data.length} records)</span>
        <button
          onClick={exportToCSV}
          className="bg-slate-800 hover:bg-slate-750 text-indigo-300 border border-slate-700/80 px-3 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
        >
          <span>Export CSV</span>
        </button>
      </div>

      {/* Table Wrapper */}
      <div className="overflow-x-auto flex-1 max-h-[400px]">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-950/60 border-b border-slate-800 text-xs font-bold text-slate-400 uppercase select-none">
              {columns.map((col) => (
                <th
                  key={col}
                  onClick={() => handleSort(col)}
                  className="px-6 py-4 cursor-pointer hover:bg-slate-800/50 hover:text-white transition duration-150 font-semibold"
                >
                  <div className="flex items-center gap-1.5 font-mono">
                    <span>{col.replace(/_/g, ' ')}</span>
                    {sortConfig.key === col ? (
                      sortConfig.direction === 'asc' ? <ArrowUp size={12} className="text-indigo-400" /> : <ArrowDown size={12} className="text-indigo-400" />
                    ) : (
                      <ArrowUpDown size={12} className="text-slate-600 group-hover:text-slate-400" />
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-sm">
            {paginatedData.map((row, index) => (
              <tr
                key={index}
                className="hover:bg-slate-800/25 transition duration-150 text-slate-300 font-medium"
              >
                {columns.map((col) => (
                  <td key={col} className="px-6 py-3.5 font-mono whitespace-nowrap">
                    {formatCellValue(row[col], col)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="bg-slate-950/40 border-t border-slate-800 px-6 py-4 flex items-center justify-between text-xs font-semibold text-slate-400">
          <span>
            Showing <strong className="text-slate-200">{startIndex + 1}</strong> to{" "}
            <strong className="text-slate-200">
              {Math.min(startIndex + rowsPerPage, data.length)}
            </strong>{" "}
            of <strong className="text-slate-200">{data.length}</strong> entries
          </span>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="p-2 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-750 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="text-slate-300 px-2">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="p-2 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-750 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
