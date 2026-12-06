import React from 'react';
import { Icons } from './Icons.jsx';

export default function SaveModal({
  isOpen,
  currentMonthName,
  currentYear,
  fleetLength,
  lastSavedAt,
  exportedSaveCode,
  saveCodeInput,
  setSaveCodeInput,
  confirmReset,
  setConfirmReset,
  onManualSave,
  onCopySaveCode,
  onExportJson,
  onImportJson,
  onLoadSaveCode,
  onResetCareer,
  onClose
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-3.5 bg-slate-800 border-b border-slate-700 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
            <Icons.Save className="w-4 h-4 text-emerald-400" />
            <span>Save, Load & Backup Career</span>
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <Icons.X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {/* Current Save Status */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-extrabold text-white">
                {currentMonthName} {currentYear} • {fleetLength} Apparatus
              </div>
              <div className="text-[11px] text-slate-400">
                {lastSavedAt
                  ? `Auto-saved at ${new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : 'Auto-save enabled in this browser'}
              </div>
            </div>
            <button
              onClick={onManualSave}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold cursor-pointer transition"
            >
              Save Now
            </button>
          </div>

          {/* Portable Save Code & File Backup */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="font-extrabold text-white">Portable Backup (Keep Across Reloads & Devices)</div>
            <p className="text-[11px] text-slate-400">
              Copy a Save Code to paste into your phone's Notes app, or download a `.json` backup file.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                onClick={onCopySaveCode}
                className="py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-extrabold cursor-pointer transition"
              >
                Copy Save Code
              </button>
              <button
                onClick={onExportJson}
                className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold cursor-pointer transition"
              >
                Download .JSON File
              </button>
            </div>

            {exportedSaveCode && (
              <div className="pt-1">
                <label className="block text-[10px] uppercase font-bold text-slate-400 mb-1">
                  Generated Save Code (Select All & Copy)
                </label>
                <textarea
                  readOnly
                  rows={3}
                  value={exportedSaveCode}
                  onFocus={(e) => e.target.select()}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2 text-[10px] font-mono text-emerald-300"
                />
              </div>
            )}
          </div>

          {/* Load Save Code or Import JSON */}
          <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <div className="font-extrabold text-white">Load Saved Career</div>
            <textarea
              rows={3}
              value={saveCodeInput}
              onChange={(e) => setSaveCodeInput(e.target.value)}
              placeholder="Paste your Save Code (or .JSON text) here..."
              className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-[11px] font-mono text-white placeholder:text-slate-500"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-bold cursor-pointer transition">
                <span>Import .JSON File</span>
                <input type="file" accept=".json,application/json" onChange={onImportJson} className="hidden" />
              </label>
              <button
                onClick={onLoadSaveCode}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-extrabold cursor-pointer transition"
              >
                Load Save Code
              </button>
            </div>
          </div>

          {/* Two-Step Reset Career */}
          <div className="bg-rose-950/30 border border-rose-500/40 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-extrabold text-rose-200">Start New Career</div>
              <div className="text-[11px] text-rose-300/80">Resets Northbridge back to Jan 2026.</div>
            </div>
            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="px-3.5 py-2 rounded-xl bg-rose-900/70 hover:bg-rose-800 border border-rose-500/50 text-rose-100 font-bold cursor-pointer transition"
              >
                Reset Career
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={onResetCareer}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold cursor-pointer"
                >
                  Confirm Reset
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
