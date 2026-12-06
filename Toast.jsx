import React from 'react';
import { Icons } from './Icons.jsx';

export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;

  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[92vw] max-w-md">
      <div
        className={`px-4 py-3 rounded-xl border shadow-2xl text-xs font-semibold flex items-center justify-between gap-3 ${
          toast.tone === 'error'
            ? 'bg-rose-950/95 border-rose-500 text-rose-100'
            : 'bg-slate-900/95 border-emerald-500 text-emerald-100'
        }`}
      >
        <span>{toast.msg}</span>
        <button onClick={onDismiss} className="text-slate-300 hover:text-white cursor-pointer">
          <Icons.X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
