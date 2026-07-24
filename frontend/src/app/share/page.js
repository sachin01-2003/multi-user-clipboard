'use client';

import React, { useState, useEffect } from 'react';
import DashboardShell from '../../components/DashboardShell';
import UserSearch from '../../components/UserSearch';
import ActiveShares from '../../components/ActiveShares';
import { sharingAPI } from '../../services/api';

export default function SharePage() {
  const [activeShares, setActiveShares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fetchShares = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await sharingAPI.getShares();
      setActiveShares(data || []);
    } catch (err) {
      console.error('Error fetching shares:', err);
      setError('Unable to load active sharing details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShares();
  }, []);

  const handleShare = async (userId, username) => {
    setError('');
    setSuccess('');
    try {
      const newShare = await sharingAPI.shareClipboard(userId);
      setSuccess(`Clipboard shared successfully with @${username}!`);
      // Update local state by refetching or appending (representation contains shared_with populated)
      setActiveShares((prev) => [newShare, ...prev]);
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      console.error('Error sharing clipboard:', err);
      setError(err.message || 'Failed to share clipboard.');
    }
  };

  const handleRevoke = async (shareId, username) => {
    if (!window.confirm(`Are you sure you want to revoke clipboard access for @${username}?`)) {
      return;
    }

    setError('');
    setSuccess('');
    try {
      await sharingAPI.revokeShare(shareId);
      setSuccess(`Clipboard access revoked for @${username}.`);
      setActiveShares((prev) => prev.filter((share) => share.id !== shareId));
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      console.error('Error revoking share:', err);
      setError(err.message || 'Failed to revoke sharing access.');
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-8 max-w-4xl mx-auto">
        
        {/* Header Title */}
        <div className="text-center md:text-left">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Share Clipboard</h1>
          <p className="mt-2 text-sm text-slate-400">
            Search registered users to grant them access to your synchronized clipboard data, or revoke existing credentials.
          </p>
        </div>

        {/* Global Notifications Banners */}
        {error && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center space-x-2">
            <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-center space-x-2">
            <svg className="h-5 w-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{success}</span>
          </div>
        )}

        {/* Dynamic Panels */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* User Search panel */}
          <UserSearch onShare={handleShare} activeShares={activeShares} />

          {/* Active shares list panel */}
          <ActiveShares shares={activeShares} loading={loading} onRevoke={handleRevoke} />
        </div>

      </div>
    </DashboardShell>
  );
}
