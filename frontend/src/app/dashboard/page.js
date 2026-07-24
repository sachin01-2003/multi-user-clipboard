'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '../../context/AuthContext';
import DashboardShell from '../../components/DashboardShell';
import ClipboardList from '../../components/ClipboardList';
import { clipboardAPI, sharingAPI } from '../../services/api';

export default function DashboardPage() {
  const { user } = useAuth();
  
  const [items, setItems] = useState([]);
  const [sharedItems, setSharedItems] = useState([]);
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboardData = async () => {
    setLoading(true);
    setError('');
    try {
      const [ownList, sharedList, activeShares] = await Promise.all([
        clipboardAPI.getItems(),
        clipboardAPI.getSharedItems(),
        sharingAPI.getShares()
      ]);
      setItems(ownList || []);
      setSharedItems(sharedList || []);
      setShares(activeShares || []);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError(err.message || 'Failed to load dashboard data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleDeleteItem = async (id) => {
    try {
      await clipboardAPI.deleteItem(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      alert(err.message || 'Failed to delete clipboard item.');
    }
  };

  const handleCloneItem = async (id) => {
    try {
      const cloned = await clipboardAPI.copySharedItem(id);
      setItems((prev) => [cloned, ...prev]);
      alert('Item copied to your clipboard!');
    } catch (err) {
      alert(err.message || 'Failed to copy item to your clipboard.');
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-8">
        
        {/* Welcome Section */}
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Welcome back, <span className="text-indigo-400 font-extrabold">{user?.username || 'User'}</span>!
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Here is a snapshot of your synchronized clipboard activity.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 flex items-center justify-between shadow-lg relative overflow-hidden group hover:border-slate-700 transition-all">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                My Snippets
              </span>
              <span className="text-3xl font-bold text-white block">
                {items.length}
              </span>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2" />
              </svg>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 flex items-center justify-between shadow-lg relative overflow-hidden group hover:border-slate-700 transition-all">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                Shared With Me
              </span>
              <span className="text-3xl font-bold text-white block">
                {sharedItems.length}
              </span>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 10.742l-2.007-2.007a1 1 0 010-1.414l3.586-3.586a1 1 0 011.414 0l2.007 2.007" />
              </svg>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 flex items-center justify-between shadow-lg relative overflow-hidden group hover:border-slate-700 transition-all">
            <div className="space-y-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                Access Shares
              </span>
              <span className="text-3xl font-bold text-white block">
                {shares.length}
              </span>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            </div>
          </div>

        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* Recent Items Section */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-white">Recent Clipboard Items</h2>
            <Link
              href="/clipboard"
              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center space-x-1"
            >
              <span>Manage Clipboard</span>
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>

          <ClipboardList
            items={items.slice(0, 3)}
            loading={loading}
            onDelete={handleDeleteItem}
            emptyMessage="Your clipboard is empty. Go to My Clipboard to add something."
          />
        </div>

        {/* Shared With Me Highlights */}
        {sharedItems.length > 0 && (
          <div className="space-y-6 pt-4 border-t border-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">Recent Shared Snippets</h2>
              <Link
                href="/shared"
                className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 flex items-center space-x-1"
              >
                <span>View All Shared</span>
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </div>

            <ClipboardList
              items={sharedItems.slice(0, 3)}
              loading={loading}
              onClone={handleCloneItem}
              isShared={true}
            />
          </div>
        )}

      </div>
    </DashboardShell>
  );
}
