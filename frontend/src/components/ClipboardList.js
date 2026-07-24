'use client';

import React from 'react';
import ClipboardItem from './ClipboardItem';
import Loading from './Loading';

export default function ClipboardList({
  items,
  loading,
  onDelete,
  onClone,
  isShared = false,
  emptyMessage = "No clipboard items found."
}) {
  if (loading) {
    return <Loading message="Retrieving clipboard data..." />;
  }

  if (!items || items.length === 0) {
    return (
      <div className="bg-slate-900/40 border border-slate-800 border-dashed rounded-3xl p-12 text-center flex flex-col items-center justify-center space-y-3">
        <div className="h-12 w-12 rounded-2xl bg-slate-800/80 flex items-center justify-center text-slate-500">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <p className="text-slate-400 font-medium text-sm">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {items.map((item) => (
        <ClipboardItem
          key={item.id}
          item={item}
          onDelete={onDelete}
          onClone={onClone}
          isShared={isShared}
        />
      ))}
    </div>
  );
}
