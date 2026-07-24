'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import DashboardShell from '../../components/DashboardShell';
import ClipboardSearch from '../../components/ClipboardSearch';
import AddClipboard from '../../components/AddClipboard';
import ClipboardList from '../../components/ClipboardList';
import { clipboardAPI } from '../../services/api';
import { useClipboardSocket } from '../../hooks/useClipboardSocket';

export default function ClipboardPage() {
  const router = useRouter();
  
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Debounce search query changes (400ms delay)
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
    }, 400);
    return () => clearTimeout(handler);
  }, [search]);

  const fetchItems = async (query = '') => {
    setLoading(true);
    setError('');
    try {
      const data = await clipboardAPI.getItems(query);
      setItems(data || []);
    } catch (err) {
      console.error(err);
      setError('Unable to load clipboard. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Handle real-time WebSockets synchronization
  const handleSocketMessage = useCallback((event) => {
    if (event.type === 'clipboard.created') {
      setItems((prev) => {
        // Prevent duplicate appending
        if (prev.some((item) => item.id === event.item.id)) return prev;
        return [event.item, ...prev];
      });
    } else if (event.type === 'clipboard.deleted') {
      setItems((prev) => prev.filter((item) => item.id !== event.item_id));
    }
  }, []);

  const handleSocketReconnect = useCallback(() => {
    // Re-sync clipboard feed from REST database upon successful reconnection
    fetchItems(debouncedSearch);
  }, [debouncedSearch]);

  useClipboardSocket(handleSocketMessage, handleSocketReconnect);

  useEffect(() => {
    fetchItems(debouncedSearch);
  }, [debouncedSearch]);

  const handleAddItem = async (content) => {
    setError('');
    setSuccess('');
    try {
      const created = await clipboardAPI.createItem(content);
      setItems((prev) => [created, ...prev]);
      setSuccess('Clipboard item added successfully.');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to add clipboard item.');
      throw err; // Propagate to AddClipboard component to resolve its loading state
    }
  };

  const handleDeleteItem = async (id) => {
    if (!window.confirm('Are you sure you want to delete this clipboard item?')) {
      return;
    }

    setError('');
    setSuccess('');
    try {
      await clipboardAPI.deleteItem(id);
      setItems((prev) => prev.filter((item) => item.id !== id));
      setSuccess('Clipboard item deleted.');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to delete item.');
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-8 max-w-4xl mx-auto">
        
        {/* Header Title */}
        <div className="text-center md:text-left">
          <h1 className="text-3xl font-extrabold tracking-tight text-white">My Clipboard</h1>
          <p className="mt-2 text-sm text-slate-400">
            Store snippet texts, copy contents dynamically, or search historical sync data.
          </p>
        </div>

        {/* Global feedbacks notifications */}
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

        {/* Form add snippet */}
        <AddClipboard onAdd={handleAddItem} />

        {/* Search Input Box */}
        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
            Search Content
          </label>
          <ClipboardSearch value={search} onChange={setSearch} placeholder="🔍 Search clipboard..." />
        </div>

        {/* Grid Lists items */}
        <div className="space-y-4 pt-4 border-t border-slate-900">
          <h3 className="text-lg font-bold text-white">Synchronized Feeds</h3>
          
          <ClipboardList
            items={items}
            loading={loading}
            onDelete={handleDeleteItem}
            emptyMessage={search ? "No clipboard items found." : "Your clipboard is empty. Add your first clipboard item."}
          />
        </div>

        {/* Footer Navigation Link */}
        <div className="flex justify-center pt-8 border-t border-slate-900">
          <button
            onClick={() => router.push('/shared')}
            className="flex items-center space-x-2 px-8 py-3.5 border border-indigo-500/30 text-indigo-400 hover:bg-indigo-500/10 active:scale-[0.98] rounded-xl font-bold transition-all text-sm shadow-md"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 10.742l-2.007-2.007a1 1 0 010-1.414l3.586-3.586a1 1 0 011.414 0l2.007 2.007" />
            </svg>
            <span>Share Clipboard</span>
          </button>
        </div>

      </div>
    </DashboardShell>
  );
}
