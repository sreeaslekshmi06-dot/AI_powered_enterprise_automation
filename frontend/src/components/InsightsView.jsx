import React from 'react';
import { Lightbulb, CheckCircle2 } from 'lucide-react';

export default function InsightsView({ insights }) {
  if (!insights || insights.length === 0) {
    return null;
  }

  const parseBolding = (text) => {
    // Splits by double asterisks to extract bold segments
    const parts = text.split(/\*\*([^*]+)\*\*/);
    return parts.map((part, i) => 
      i % 2 === 1 ? <strong key={i} className="text-white font-bold">{part}</strong> : part
    );
  };

  return (
    <div className="bg-gradient-to-br from-slate-900 to-indigo-950/20 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col">
      <div className="flex items-center space-x-2.5 mb-4">
        <div className="bg-amber-500/10 p-1.5 rounded-lg text-amber-500 border border-amber-500/20">
          <Lightbulb size={18} />
        </div>
        <h4 className="text-sm font-bold text-slate-200">
          AI Business Insights
        </h4>
      </div>

      <div className="space-y-3.5">
        {insights.map((insight, idx) => (
          <div key={idx} className="flex items-start space-x-3 text-slate-300 text-sm leading-relaxed">
            <div className="mt-1 flex-shrink-0">
              <CheckCircle2 size={15} className="text-emerald-500" />
            </div>
            <p className="font-medium">
              {parseBolding(insight)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
