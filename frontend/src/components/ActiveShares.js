'use client';

import React from 'react';
import Loading from './Loading';

export default function ActiveShares({ shares = [], loading, onRevoke }) {
  if (loading) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl">
        <Loading message="Retrieving active shares..." />
      </div>
    );
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
      <h2 className="text-lg font-bold text-white">Active Shares</h2>
      <p className="text-xs text-slate-400">
        These users have access to copy and save items from your synchronized clipboard feed.
      </p>

      {shares.length === 0 ? (
        <p className="text-xs text-slate-500 py-4 text-center">
          You are not currently sharing your clipboard with anyone.
        </p>
      ) : (
        <div className="divide-y divide-slate-800/40">
          {shares.map((share) => (
            <div key={share.id} className="py-3 flex items-center justify-between">
              <div className="min-w-0">
                <span className="block font-semibold text-slate-200 text-sm truncate">
                  @{share.shared_with.username}
                </span>
                <span className="block text-[10px] text-slate-500">
                  Shared on {new Date(share.created_at).toLocaleDateString()}
                </span>
              </div>
              <button
                onClick={() => onRevoke(share.id, share.shared_with.username)}
                className="text-xs font-semibold text-red-500 hover:text-red-400 hover:bg-red-500/10 px-3.5 py-2 rounded-xl transition-all active:scale-[0.97] shrink-0"
              >
                Revoke Access
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
