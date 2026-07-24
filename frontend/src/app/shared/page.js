'use client';

import React, { useState, useEffect, useCallback } from 'react';
import DashboardShell from '../../components/DashboardShell';
import ClipboardList from '../../components/ClipboardList';
import { clipboardAPI } from '../../services/api';
import { useClipboardSocket } from '../../hooks/useClipboardSocket';

export default function SharedClipboardPage() {
  const [sharedItems, setSharedItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const fetchSharedItems = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await clipboardAPI.getSharedItems();
      setSharedItems(data || []);
    } catch (err) {
      console.error(err);
      setError('Unable to load shared clipboard. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Handle WebSocket events for shared items
  const handleSocketMessage = useCallback((event) => {
    if (event.type === 'clipboard.shared') {
      setSharedItems((prev) => {
        // Prevent duplicate appending
        if (prev.some((item) => item.id === event.item.id)) return prev;
        return [event.item, ...prev];
      });
    } else if (event.type === 'clipboard.deleted') {
      setSharedItems((prev) => prev.filter((item) => item.id !== event.item_id));
    } else if (event.type === 'clipboard.shared_access_granted') {
      // Re-fetch all shared items to fetch the newly shared clipboard
      fetchSharedItems();
    } else if (event.type === 'clipboard.share_revoked') {
      // Access was revoked, immediately drop all items belonging to the revoking user
      setSharedItems((prev) => prev.filter((item) => item.owner_username !== event.owner_username));
    }
  }, []);

  const handleSocketReconnect = useCallback(() => {
    // Re-fetch all shared items upon reconnection
    fetchSharedItems();
  }, []);

  useClipboardSocket(handleSocketMessage, handleSocketReconnect);

  useEffect(() => {
    fetchSharedItems();
  }, []);

  const handleCloneItem = async (id) => {
    setError('');
    setMessage('');
    try {
      await clipboardAPI.copySharedItem(id);
      setMessage('Successfully added this snippet to your own clipboard!');
      // Clear alert message after 3 seconds
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to clone this item.');
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Shared With Me</h1>
          <p className="mt-2 text-sm text-slate-400">
            View clipboard items shared by other registered users. You can copy content or save it to your own list.
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
            {error}
          </div>
        )}

        {message && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm">
            {message}
          </div>
        )}

        <div className="space-y-4">
          <ClipboardList
            items={sharedItems}
            loading={loading}
            onClone={handleCloneItem}
            isShared={true}
            emptyMessage="No clipboard items have been shared with you yet."
          />
        </div>
      </div>
    </DashboardShell>
  );
}
