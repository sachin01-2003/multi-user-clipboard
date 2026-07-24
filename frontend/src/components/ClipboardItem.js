'use client';

import React, { useState, useEffect } from 'react';
import { sharingAPI } from '../services/api';

export default function ClipboardItem({ item, onDelete, onClone, isShared = false }) {
  const [copied, setCopied] = useState(false);
  const [cloning, setCloning] = useState(false);

  // Sharing states
  const [showShareModal, setShowShareModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [activeShares, setActiveShares] = useState([]);
  const [loadingShares, setLoadingShares] = useState(false);
  const [shareError, setShareError] = useState('');
  const [shareSuccess, setShareSuccess] = useState('');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(item.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
    }
  };

  const handleClone = async () => {
    if (!onClone) return;
    setCloning(true);
    try {
      await onClone(item.id);
    } finally {
      setCloning(false);
    }
  };

  // Fetch current shares for this specific item
  const fetchItemShares = async () => {
    setLoadingShares(true);
    setShareError('');
    try {
      const data = await sharingAPI.getItemShares(item.id);
      setActiveShares(data || []);
    } catch (err) {
      console.error('Error fetching item shares:', err);
      setShareError('Failed to fetch active shares.');
    } finally {
      setLoadingShares(false);
    }
  };

  // Open Share Modal and fetch active shares
  const openShareModal = () => {
    setShowShareModal(true);
    setSearchQuery('');
    setSearchResults([]);
    setShareError('');
    setShareSuccess('');
    fetchItemShares();
  };

  // Debounced User Search
  useEffect(() => {
    if (!showShareModal) return;

    const performSearch = async () => {
      if (searchQuery.trim().length < 2) {
        setSearchResults([]);
        return;
      }
      setSearching(true);
      setShareError('');
      try {
        const users = await sharingAPI.searchUsers(searchQuery);
        setSearchResults(users || []);
      } catch (err) {
        console.error('Error searching users:', err);
        setShareError('Failed to search users.');
      } finally {
        setSearching(false);
      }
    };

    const debounceTimer = setTimeout(performSearch, 300);
    return () => clearTimeout(debounceTimer);
  }, [searchQuery, showShareModal]);

  // Share item with user
  const handleShareItem = async (userId, username) => {
    setShareError('');
    setShareSuccess('');
    try {
      const newShare = await sharingAPI.shareItem(item.id, userId);
      setShareSuccess(`Shared successfully with @${username}!`);
      setActiveShares((prev) => [newShare, ...prev]);
      setTimeout(() => setShareSuccess(''), 3000);
    } catch (err) {
      console.error('Error sharing item:', err);
      setShareError(err.message || 'Failed to share item.');
    }
  };

  // Revoke item share
  const handleRevokeItemShare = async (shareId, username) => {
    setShareError('');
    setShareSuccess('');
    try {
      await sharingAPI.revokeItemShare(shareId);
      setShareSuccess(`Revoked sharing access for @${username}.`);
      setActiveShares((prev) => prev.filter((s) => s.id !== shareId));
      setTimeout(() => setShareSuccess(''), 3000);
    } catch (err) {
      console.error('Error revoking share:', err);
      setShareError(err.message || 'Failed to revoke sharing access.');
    }
  };

  // Helper to format date
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // Check if content looks like code
  const isCode = item.content.includes('\n') && 
    (item.content.includes('def ') || 
     item.content.includes('import ') || 
     item.content.includes('function ') || 
     item.content.includes('const ') || 
     item.content.includes('let ') || 
     item.content.includes('{') || 
     item.content.includes('class '));

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 hover:border-slate-700 transition-all duration-300 flex flex-col justify-between space-y-4 group shadow-md hover:shadow-xl relative overflow-hidden">
      
      {/* Visual background accents */}
      <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-indigo-500 to-violet-600 opacity-0 group-hover:opacity-100 transition-opacity"></div>

      <div className="space-y-3">
        {/* Header containing meta info */}
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="font-medium bg-slate-800/80 text-slate-300 px-2.5 py-1 rounded-lg">
            {isShared ? `Shared by @${item.owner_username}` : 'My Clipboard'}
          </span>
          <span>{formatDate(item.created_at || item.updated_at)}</span>
        </div>

        {/* Core Content */}
        <div className="relative">
          {isCode ? (
            <pre className="text-xs bg-slate-950/80 p-4 rounded-xl font-mono text-indigo-200 border border-slate-900 overflow-x-auto max-h-60 whitespace-pre scrollbar-thin scrollbar-thumb-slate-800">
              <code>{item.content}</code>
            </pre>
          ) : (
            <p className="text-slate-300 text-sm break-words whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto scrollbar-thin">
              {item.content}
            </p>
          )}
        </div>
      </div>

      {/* Footer controls */}
      <div className="flex items-center justify-between pt-2 border-t border-slate-800/50">
        
        {/* Left footer buttons (e.g. delete / share / clone) */}
        <div className="flex items-center space-x-1">
          {!isShared && onDelete && (
            <>
              <button
                onClick={() => onDelete(item.id)}
                className="flex items-center space-x-1.5 px-3 py-1.5 text-xs text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                title="Delete Clipboard Item"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                <span>Delete</span>
              </button>

              <button
                onClick={openShareModal}
                className="flex items-center space-x-1.5 px-3 py-1.5 text-xs text-slate-500 hover:text-indigo-400 hover:bg-indigo-500/10 rounded-lg transition-all"
                title="Share Clipboard Item"
              >
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 10.742l-2.007-2.007a1 1 0 010-1.414l3.586-3.586a1 1 0 011.414 0l2.007 2.007" />
                </svg>
                <span>Share</span>
              </button>
            </>
          )}

          {isShared && onClone && (
            <button
              onClick={handleClone}
              disabled={cloning}
              className="flex items-center space-x-1.5 px-3 py-1.5 text-xs text-slate-500 hover:text-indigo-400 hover:bg-indigo-500/10 rounded-lg transition-all disabled:opacity-50"
              title="Clone to My Clipboard"
            >
              {cloning ? (
                <svg className="animate-spin h-3.5 w-3.5 text-indigo-400" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              ) : (
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
              )}
              <span>Clone to Mine</span>
            </button>
          )}
        </div>

        {/* Right footer buttons (Copy) */}
        <button
          onClick={handleCopy}
          className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm transition-all duration-200 active:scale-[0.97] ${
            copied
              ? 'bg-emerald-500 text-white shadow-emerald-500/10'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/10'
          }`}
        >
          {copied ? (
            <>
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              <span>Copied!</span>
            </>
          ) : (
            <>
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <span>Copy</span>
            </>
          )}
        </button>

      </div>

      {/* Share Modal Dialog */}
      {showShareModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-3xl p-6 shadow-2xl relative flex flex-col space-y-4 max-h-[85vh] overflow-y-auto scrollbar-thin">
            
            {/* Header */}
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Share Snippet</h3>
              <button 
                onClick={() => setShowShareModal(false)}
                className="text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg transition-all"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Snippet Preview */}
            <div className="bg-slate-955 border border-slate-850 p-3.5 rounded-xl">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">Snippet Preview</span>
              <p className="text-xs text-slate-300 truncate font-mono">{item.content}</p>
            </div>

            {/* Error / Success */}
            {shareError && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 px-3 py-2.5 rounded-xl flex items-center gap-1.5">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <span>{shareError}</span>
              </p>
            )}
            {shareSuccess && (
              <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-2.5 rounded-xl flex items-center gap-1.5">
                <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>{shareSuccess}</span>
              </p>
            )}

            {/* User Search Input */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-400">Search Users to Share With</label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-500">
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </span>
                <input
                  type="text"
                  placeholder="Enter username or email (min. 2 chars)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 text-xs rounded-xl bg-slate-950 border border-slate-850 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {searching && (
                  <div className="absolute right-3 top-3.5 flex items-center">
                    <svg className="animate-spin h-3.5 w-3.5 text-indigo-500" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                  </div>
                )}
              </div>
            </div>

            {/* Search Results */}
            {searchQuery.trim().length >= 2 && !searching && (
              <div className="space-y-2">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Search Results</span>
                {searchResults.length === 0 ? (
                  <p className="text-[11px] text-slate-500">No users found</p>
                ) : (
                  <div className="space-y-2 max-h-36 overflow-y-auto scrollbar-thin">
                    {searchResults.map((usr) => {
                      const alreadyShared = activeShares.some((s) => s.shared_with.id === usr.id);
                      return (
                        <div key={usr.id} className="flex items-center justify-between bg-slate-950/40 p-2.5 rounded-xl border border-slate-850/40">
                          <div className="min-w-0 flex flex-col text-[11px]">
                            <span className="font-bold text-slate-200">@{usr.username}</span>
                            <span className="text-slate-500 text-[10px] truncate">{usr.email}</span>
                          </div>
                          <button
                            onClick={() => handleShareItem(usr.id, usr.username)}
                            disabled={alreadyShared}
                            className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all ${
                              alreadyShared
                                ? 'bg-slate-800 text-slate-500 border border-slate-800/20 cursor-not-allowed'
                                : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm'
                            }`}
                          >
                            {alreadyShared ? 'Shared ✓' : 'Share'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Active Item Shares */}
            <div className="space-y-2 pt-2 border-t border-slate-800/40">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">Shared With ({activeShares.length})</span>
              {loadingShares ? (
                <p className="text-[11px] text-slate-500">Loading active shares...</p>
              ) : activeShares.length === 0 ? (
                <p className="text-[11px] text-slate-500 py-1">This snippet is not shared with anyone yet.</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto scrollbar-thin">
                  {activeShares.map((share) => (
                    <div key={share.id} className="flex items-center justify-between bg-slate-950/40 p-2.5 rounded-xl border border-slate-850/40">
                      <div className="min-w-0 flex flex-col text-[11px]">
                        <span className="font-bold text-slate-200">@{share.shared_with.username}</span>
                        <span className="text-slate-500 text-[9px]">{formatDate(share.created_at)}</span>
                      </div>
                      <button
                        onClick={() => handleRevokeItemShare(share.id, share.shared_with.username)}
                        className="text-[10px] font-bold text-red-400 hover:text-red-300 bg-red-500/5 hover:bg-red-500/10 px-3 py-1.5 rounded-lg transition-colors border border-red-550/10"
                      >
                        Revoke
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
