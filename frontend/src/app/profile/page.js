'use client';

import React from 'react';
import { useAuth } from '../../context/AuthContext';
import DashboardShell from '../../components/DashboardShell';

export default function ProfilePage() {
  const { user, logout } = useAuth();

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white">Profile</h1>
          <p className="mt-2 text-sm text-slate-400">
            Manage your account credentials and application sessions.
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 shadow-xl max-w-2xl relative overflow-hidden">
          {/* Subtle decoration */}
          <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-indigo-500/5 blur-2xl pointer-events-none"></div>

          <div className="space-y-6">
            <div className="flex items-center space-x-4">
              <div className="h-16 w-16 rounded-2xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center text-xl font-bold text-white shadow-lg shadow-indigo-500/10">
                {user?.username ? user.username.substring(0, 2).toUpperCase() : 'U'}
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">{user?.username || 'Loading...'}</h3>
                <p className="text-sm text-slate-500">Registered member</p>
              </div>
            </div>

            <div className="border-t border-slate-800/80 pt-6 space-y-4">
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Username
                </span>
                <span className="mt-1 block text-slate-200 font-medium">
                  {user?.username || '—'}
                </span>
              </div>

              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Email Address
                </span>
                <span className="mt-1 block text-slate-200 font-medium">
                  {user?.email || '—'}
                </span>
              </div>

              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Created At
                </span>
                <span className="mt-1 block text-slate-200 font-medium">
                  {user?.created_at ? new Date(user.created_at).toLocaleString() : '—'}
                </span>
              </div>
            </div>

            <div className="border-t border-slate-800/80 pt-6">
              <button
                onClick={logout}
                className="flex items-center justify-center space-x-2 px-6 py-3 border border-red-500/30 text-red-400 hover:bg-red-500/10 active:scale-[0.98] rounded-xl font-semibold transition-all duration-200 text-sm"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                <span>Logout Session</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
