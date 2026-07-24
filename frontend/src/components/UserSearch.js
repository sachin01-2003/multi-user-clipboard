'use client';

import React, { useState, useEffect } from 'react';
import { sharingAPI } from '../services/api';

export default function UserSearch({ onShare, activeShares = [] }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Debounce user search query (300ms)
  useEffect(() => {
    const fetchUsers = async () => {
      if (query.trim().length < 2) {
        setResults([]);
        return;
      }

      setLoading(true);
      setError('');
      try {
        const users = await sharingAPI.searchUsers(query);
        setResults(users || []);
      } catch (err) {
        console.error('Error searching users:', err);
        setError('Failed to fetch users.');
      } finally {
        setLoading(false);
      }
    };

    const delayDebounce = setTimeout(fetchUsers, 300);
    return () => clearTimeout(delayDebounce);
  }, [query]);

  // Check if a user is already in our shared-with list
  const isAlreadyShared = (userId) => {
    return activeShares.some((share) => share.shared_with.id === userId);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
      <div>
        <label htmlFor="user-query" className="block text-sm font-semibold text-slate-350 mb-2">
          Search Registered Users
        </label>
        <div className="relative">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none text-slate-500">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </span>
          <input
            id="user-query"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="block w-full pl-11 pr-4 py-3 rounded-2xl bg-slate-950/70 border border-slate-800 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all text-sm"
            placeholder="Search by username or email..."
          />
        </div>
      </div>

      {/* States Feedbacks */}
      {error && <p className="text-xs text-red-400">{error}</p>}

      {loading && (
        <div className="flex items-center space-x-2 py-4 text-xs text-slate-500">
          <svg className="animate-spin h-4 w-4 text-indigo-500" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span>Searching users...</span>
        </div>
      )}

      {/* Results Box */}
      {query.trim().length >= 2 && !loading && (
        <div className="space-y-2.5 pt-2">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Search Results
          </span>

          {results.length === 0 ? (
            <p className="text-sm text-slate-500 py-2">No users found</p>
          ) : (
            <div className="divide-y divide-slate-800/40 max-h-60 overflow-y-auto scrollbar-thin">
              {results.map((usr) => {
                const shared = isAlreadyShared(usr.id);
                return (
                  <div key={usr.id} className="py-3 flex items-center justify-between">
                    <div className="min-w-0">
                      <span className="block font-semibold text-sm text-slate-200 truncate">
                        @{usr.username}
                      </span>
                      <span className="block text-xs text-slate-550 truncate">
                        {usr.email}
                      </span>
                    </div>

                    <button
                      onClick={() => onShare(usr.id, usr.username)}
                      disabled={shared}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all duration-150 active:scale-[0.97] ${
                        shared
                          ? 'bg-slate-800 text-slate-500 border border-slate-800 cursor-not-allowed'
                          : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md shadow-indigo-600/10'
                      }`}
                    >
                      {shared ? 'Shared ✓' : 'Share'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
