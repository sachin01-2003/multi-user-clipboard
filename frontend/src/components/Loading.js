'use client';

import React from 'react';

export default function Loading({ message = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center p-8 space-y-4">
      <div className="relative flex items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-850 border-t-indigo-500"></div>
        <div className="absolute h-6 w-6 animate-ping rounded-full bg-indigo-500/20"></div>
      </div>
      {message && <span className="text-xs text-slate-500 font-medium">{message}</span>}
    </div>
  );
}
