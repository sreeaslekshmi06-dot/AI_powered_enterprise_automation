import React, { useState, useEffect } from 'react';
import { apiRequest } from '../utils/api';
import { Plus, Edit2, Trash2, Loader2, AlertCircle, RefreshCw, X, Check } from 'lucide-react';

export default function DatabaseManager({ user }) {
  const [activeTable, setActiveTable] = useState('products');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  // Modal editor states
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' or 'edit'
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({});
  const [saving, setSaving] = useState(false);

  // Determine tables user has permission to edit
  const tables = user.role === 'manager' 
    ? [
        { id: 'products', label: 'Products' },
        { id: 'customers', label: 'Customers' },
        { id: 'sales', label: 'Sales Transactions' }
      ]
    : [
        { id: 'products', label: 'Products' }
      ];

  useEffect(() => {
    // Ensure activeTable is reset to products if employee has customers/sales cached somehow
    if (user.role === 'employee' && activeTable !== 'products') {
      setActiveTable('products');
    }
    fetchRecords();
  }, [activeTable]);

  const fetchRecords = async () => {
    setLoading(true);
    setError(null);
    const res = await apiRequest(`/api/database/${activeTable}`);
    setLoading(false);
    
    if (res.success) {
      // Sort records by primary key descending by default to show newest additions first
      const pkey = _getPrimaryKeyField(activeTable);
      const sorted = [...res.data].sort((a, b) => (b[pkey] || 0) - (a[pkey] || 0));
      setRecords(sorted);
    } else {
      setError(res.error || "Failed to load database records.");
    }
  };

  const handleDelete = async (recordId) => {
    if (!confirm(`Are you sure you want to delete this record (ID: ${recordId})?`)) return;
    
    setLoading(true);
    const res = await apiRequest(`/api/database/${activeTable}/${recordId}`, 'DELETE');
    if (res.success) {
      fetchRecords();
    } else {
      setLoading(false);
      alert(res.error || "Failed to delete record.");
    }
  };

  const handleOpenAddModal = () => {
    setModalMode('add');
    setEditingId(null);
    
    // Set empty defaults based on table columns
    const emptyForm = {};
    const columns = _getColumnsForTable(activeTable);
    columns.forEach(col => {
      emptyForm[col.name] = col.type === 'number' ? '' : '';
    });
    setFormData(emptyForm);
    setShowModal(true);
  };

  const handleOpenEditModal = (record) => {
    setModalMode('edit');
    const pkey = _getPrimaryKeyField(activeTable);
    setEditingId(record[pkey]);
    setFormData({ ...record });
    setShowModal(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    // Validate types and parse inputs
    const columns = _getColumnsForTable(activeTable);
    const parsedData = { ...formData };
    
    try {
      columns.forEach(col => {
        const val = parsedData[col.name];
        if (col.required && (val === undefined || val === null || val === '')) {
          throw new Error(`Field '${col.label}' is required.`);
        }
        
        if (col.type === 'number' && val !== '') {
          const parsed = Number(val);
          if (isNaN(parsed)) {
            throw new Error(`Field '${col.label}' must be a valid number.`);
          }
          parsedData[col.name] = parsed;
        }
      });
    } catch (err) {
      setSaving(false);
      alert(err.message);
      return;
    }

    let res;
    if (modalMode === 'add') {
      res = await apiRequest(`/api/database/${activeTable}`, 'POST', parsedData);
    } else {
      res = await apiRequest(`/api/database/${activeTable}/${editingId}`, 'PUT', parsedData);
    }

    setSaving(false);
    if (res.success) {
      setShowModal(false);
      fetchRecords();
    } else {
      alert(res.error || "Failed to save record.");
    }
  };

  // Helper utility functions mapping table schema
  const _getPrimaryKeyField = (table) => {
    if (table === 'products') return 'product_id';
    if (table === 'customers') return 'customer_id';
    if (table === 'sales') return 'sale_id';
    return 'id';
  };

  const _getColumnsForTable = (table) => {
    if (table === 'products') {
      return [
        { name: 'product_id', label: 'Product ID', type: 'number', required: true, isKey: true },
        { name: 'product_name', label: 'Product Name', type: 'text', required: true },
        { name: 'category', label: 'Category', type: 'select', options: ['Electronics', 'Furniture', 'Apparel', 'Kitchenware'], required: true },
        { name: 'price', label: 'Unit Price ($)', type: 'number', required: true },
        { name: 'stock', label: 'Stock Level', type: 'number', required: true }
      ];
    }
    if (table === 'customers') {
      return [
        { name: 'customer_id', label: 'Customer ID', type: 'number', required: true, isKey: true },
        { name: 'customer_name', label: 'Customer/Company Name', type: 'text', required: true },
        { name: 'segment', label: 'Market Segment', type: 'select', options: ['Enterprise', 'SMB', 'Consumer'], required: true },
        { name: 'join_date', label: 'Join Date', type: 'date', required: true }
      ];
    }
    if (table === 'sales') {
      return [
        { name: 'sale_id', label: 'Sale ID', type: 'number', required: true, isKey: true },
        { name: 'product_id', label: 'Product ID (FK)', type: 'number', required: true },
        { name: 'customer_id', label: 'Customer ID (FK)', type: 'number', required: true },
        { name: 'amount', label: 'Sale Amount ($)', type: 'number', required: true },
        { name: 'quantity', label: 'Quantity Sold', type: 'number', required: true },
        { name: 'region', label: 'Sales Region', type: 'select', options: ['North', 'South', 'East', 'West'], required: true },
        { name: 'sale_date', label: 'Sale Date', type: 'date', required: true }
      ];
    }
    return [];
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header and Sync bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <span>Database Editor Console</span>
            <span className="text-xs bg-indigo-950 text-indigo-400 font-semibold px-2 py-0.5 rounded border border-indigo-905">
              Firebase Firestore Mode
            </span>
          </h2>
          <p className="text-slate-400 text-xs mt-1">
            Add, update, or remove records from tables. Updates will instantly reflect in your AI chatbot searches.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={fetchRecords}
            disabled={loading}
            className="bg-slate-900 hover:bg-slate-800 text-slate-350 border border-slate-750 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            <span>Reload</span>
          </button>
          <button
            onClick={handleOpenAddModal}
            className="bg-indigo-650 hover:bg-indigo-500 text-white px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-lg shadow-indigo-650/15"
          >
            <Plus size={14} />
            <span>Add Record</span>
          </button>
        </div>
      </div>

      {/* Table Selector Tabs */}
      <div className="flex border-b border-slate-850 p-1 bg-slate-900/30 rounded-2xl gap-2 w-fit">
        {tables.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTable(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${
              activeTable === tab.id
                ? 'bg-slate-800 text-white border border-slate-700 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Error Alert */}
      {error && (
        <div className="bg-rose-950/20 border border-rose-900/30 text-rose-300 p-4 rounded-2xl flex items-start gap-2.5 text-xs font-medium">
          <AlertCircle size={16} className="text-rose-500 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Database Table view */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-xl overflow-hidden">
        {loading && records.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-3">
            <Loader2 size={30} className="text-indigo-500 animate-spin" />
            <span className="text-slate-500 text-xs font-medium">Fetching Firestore collection documents...</span>
          </div>
        ) : records.length === 0 ? (
          <div className="text-center py-20 text-slate-500 text-sm">
            No records found in '{activeTable}' collection. Add some to get started.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-850/50 border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  {_getColumnsForTable(activeTable).map(col => (
                    <th key={col.name} className="px-5 py-4 font-semibold">{col.label}</th>
                  ))}
                  <th className="px-5 py-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40 text-slate-300 font-medium">
                {records.map((record, index) => {
                  const pkey = _getPrimaryKeyField(activeTable);
                  return (
                    <tr key={index} className="hover:bg-slate-800/25 transition">
                      {_getColumnsForTable(activeTable).map(col => {
                        let val = record[col.name];
                        if (col.type === 'number' && col.name.includes('price')) {
                          val = `$${Number(val).toFixed(2)}`;
                        } else if (col.type === 'number' && col.name.includes('amount')) {
                          val = `$${Number(val).toFixed(2)}`;
                        }
                        return (
                          <td key={col.name} className={`px-5 py-3.5 ${col.isKey ? 'font-mono text-indigo-400 font-semibold' : ''}`}>
                            {val}
                          </td>
                        );
                      })}
                      <td className="px-5 py-3.5 text-right flex justify-end gap-2.5">
                        <button
                          onClick={() => handleOpenEditModal(record)}
                          className="p-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white rounded-lg border border-slate-750 transition"
                          title="Edit Row"
                        >
                          <Edit2 size={12} />
                        </button>
                        <button
                          onClick={() => handleDelete(record[pkey])}
                          className="p-1.5 bg-rose-950/15 hover:bg-rose-900/30 text-rose-400 hover:text-rose-350 rounded-lg border border-rose-900/20 transition"
                          title="Delete Row"
                        >
                          <Trash2 size={12} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Editor Modal Popup */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-filter backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-850 border-b border-slate-800 flex justify-between items-center">
              <h3 className="font-bold text-slate-100 text-sm">
                {modalMode === 'add' ? 'Add New' : 'Edit'} {activeTable.slice(0, -1).toUpperCase()} Record
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-200 transition">
                <X size={16} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleFormSubmit} className="p-6 space-y-4">
              {_getColumnsForTable(activeTable).map(col => {
                const isKeyField = col.isKey;
                const isDisabled = modalMode === 'edit' && isKeyField;
                
                return (
                  <div key={col.name} className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      {col.label} {col.required && <span className="text-rose-500">*</span>}
                    </label>

                    {col.type === 'select' ? (
                      <select
                        value={formData[col.name] || ""}
                        onChange={(e) => setFormData({ ...formData, [col.name]: e.target.value })}
                        required={col.required}
                        className="w-full bg-slate-950/60 border border-slate-750 focus:border-indigo-500 text-slate-200 rounded-xl px-4 py-2.5 text-xs font-medium focus:outline-none transition"
                      >
                        <option value="" disabled>Select option...</option>
                        {col.options.map(opt => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={col.type === 'number' ? 'text' : col.type}
                        value={formData[col.name] === undefined ? "" : formData[col.name]}
                        onChange={(e) => setFormData({ ...formData, [col.name]: e.target.value })}
                        required={col.required}
                        disabled={isDisabled}
                        placeholder={isKeyField ? "e.g. 105" : `Enter ${col.label.toLowerCase()}`}
                        className={`w-full bg-slate-950/60 border text-slate-200 rounded-xl px-4 py-2.5 text-xs font-medium focus:outline-none transition ${
                          isDisabled 
                            ? 'opacity-40 border-slate-800 cursor-not-allowed font-mono' 
                            : 'border-slate-750 focus:border-indigo-500'
                        }`}
                      />
                    )}
                  </div>
                );
              })}

              {/* Form buttons */}
              <div className="pt-4 border-t border-slate-850 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="bg-slate-800 hover:bg-slate-750 text-slate-300 px-4 py-2.5 rounded-xl text-xs font-semibold border border-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-indigo-650 hover:bg-indigo-500 text-white font-bold px-5 py-2.5 rounded-xl text-xs flex items-center gap-1.5 transition shadow-lg shadow-indigo-650/15"
                >
                  {saving ? (
                    <>
                      <Loader2 size={12} className="animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check size={12} />
                      <span>Save Record</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
