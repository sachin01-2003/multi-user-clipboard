'use client';

import React, { useState } from 'react';

export default function AddClipboard({ onAdd }) {
  const [content, setContent] = useState('');
  const [adding, setAdding] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!content.trim()) return;

    setAdding(true);
    try {
      await onAdd(content);
      setContent('');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl w-full">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="content" className="block text-sm font-semibold text-slate-300 mb-2">
            Add New Clipboard Content
          </label>
          <textarea
            id="content"
            rows={4}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="block w-full px-4 py-3 rounded-2xl bg-slate-950/70 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all text-sm font-mono scrollbar-thin"
            placeholder="Type or paste your content here..."
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={adding || !content.trim()}
            className="flex items-center space-x-2 px-6 py-3 border border-transparent text-sm font-semibold rounded-xl text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 active:scale-[0.98] transition-all shadow-md shadow-indigo-600/10"
          >
            {adding ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>Adding...</span>
              </>
            ) : (
              <>
                <svg className="h-4.5 w-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                </svg>
                <span>Add to Clipboard</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
