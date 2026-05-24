'use client';

import React, { useState, useEffect } from 'react';
import QuickCapture from '@/components/QuickCapture';
import Dashboard from '@/components/Dashboard';
import Wallet from '@/components/Wallet';
import { triggerHaptic } from '@/lib/haptics';
import { Plus, LineChart, Wallet as WalletIcon, Download } from 'lucide-react';

type ViewMode = 'capture' | 'intelligence' | 'wallet';
type TimeFilter = '1W' | '1M' | '3M' | 'YTD';

export default function Home() {
  const [viewMode, setViewMode] = useState<ViewMode>('capture');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('1M');
  const [refreshTrigger, setRefreshTrigger] = useState<number>(0);
  const [isOnline, setIsOnline] = useState<boolean>(true);

  // Monitor network connectivity changes and run background sync automatically
  useEffect(() => {
    if (typeof window === 'undefined') return;

    setIsOnline(navigator.onLine);

    const handleOnline = async () => {
      setIsOnline(true);
      try {
        const { syncOfflineTransactions } = await import('@/lib/offlineSync');
        const syncRes = await syncOfflineTransactions();
        if (syncRes.success && syncRes.count > 0) {
          triggerHaptic('success');
          setRefreshTrigger((prev) => prev + 1);
        }

        // Register background sync in service worker if available
        if ('serviceWorker' in navigator) {
          const registration = await navigator.serviceWorker.ready;
          if ('sync' in registration) {
            await (registration as any).sync.register('sync-transactions');
          }
        }
      } catch (err) {
        console.warn('Sync routine on connection recovery failed:', err);
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Run initial sync on mount
    if (navigator.onLine) {
      handleOnline();
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleToggleView = (mode: ViewMode) => {
    if (viewMode === mode) return;
    triggerHaptic('tap');
    setViewMode(mode);
  };

  const handleTransactionLogged = () => {
    setRefreshTrigger((prev) => prev + 1);
    setTimeout(() => {
      setViewMode('intelligence');
    }, 400);
  };

  const handleExportCSV = () => {
    triggerHaptic('tap');
    try {
      const link = document.createElement('a');
      link.href = `/api/export?range=${timeFilter}`;
      link.setAttribute('download', `finances_export_${timeFilter.toLowerCase()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      triggerHaptic('error');
      console.error('Error exporting CSV:', error);
      alert('Failed to download CSV');
    }
  };

  return (
    <div className="flex flex-col flex-1 h-[100dvh] overflow-hidden bg-black select-none max-w-md mx-auto border-x border-zinc-950">
      
      {/* Editorial Header (3-column layout ensures FINANCES is centered and actions align right) */}
      <header className="px-6 pb-4 pwa-header grid grid-cols-3 items-center border-b border-zinc-950/80 bg-black z-20">
        {/* Left column spacer */}
        <div></div>
        
        {/* Center column title and offline status indicator */}
        <div className="flex items-center justify-center gap-1.5">
          <h1 className="font-bold tracking-[0.25em] text-xs text-[#f5f5f7] text-center uppercase whitespace-nowrap">
            FINANCES
          </h1>
          {!isOnline && (
            <div className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#c06c53] animate-pulse" />
              <span className="text-[8px] font-bold text-[#c06c53] uppercase tracking-wider">Offline</span>
            </div>
          )}
        </div>
        
        {/* Right column action: Export CSV (Only displayed on Ledger page) */}
        <div className="flex justify-end">
          {viewMode === 'intelligence' && (
            <button
              onClick={handleExportCSV}
              className="p-2 -mr-2 rounded-full text-zinc-500 hover:text-white active:scale-95 transition-all"
              title={`Export ${timeFilter} transactions as CSV`}
            >
              <Download className="w-4 h-4" strokeWidth={1.25} />
            </button>
          )}
        </div>
      </header>

      {/* Main View Area */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        
        {/* Capture View */}
        <div
          className={`flex-1 flex flex-col transition-all duration-300 ease-in-out ${
            viewMode === 'capture' ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-4 pointer-events-none absolute inset-0'
          }`}
        >
          {viewMode === 'capture' && (
            <QuickCapture onTransactionLogged={handleTransactionLogged} />
          )}
        </div>

        {/* Intelligence (Dashboard) View */}
        <div
          className={`flex-1 flex flex-col transition-all duration-300 ease-in-out ${
            viewMode === 'intelligence' ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-4 pointer-events-none absolute inset-0'
          }`}
        >
          {viewMode === 'intelligence' && (
            <Dashboard
              refreshTrigger={refreshTrigger}
              onRefresh={() => setRefreshTrigger(t => t + 1)}
              timeFilter={timeFilter}
              onTimeFilterChange={setTimeFilter}
            />
          )}
        </div>

        {/* Wallet & Settings View */}
        <div
          className={`flex-1 flex flex-col transition-all duration-300 ease-in-out ${
            viewMode === 'wallet' ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-4 pointer-events-none absolute inset-0'
          }`}
        >
          {viewMode === 'wallet' && (
            <Wallet onRefresh={() => setRefreshTrigger(t => t + 1)} />
          )}
        </div>
      </main>

      {/* Premium Floating Bottom Navigation Bar */}
      <nav className="fixed bottom-0 inset-x-0 bg-zinc-950/85 backdrop-blur-xl border-t border-zinc-900/60 pt-3 px-12 pwa-nav flex justify-between items-center z-30 max-w-md mx-auto">
        {/* Plus / Capture */}
        <button
          onClick={() => handleToggleView('capture')}
          className={`flex flex-col items-center gap-1 transition-colors duration-200 ${
            viewMode === 'capture' ? 'text-accent' : 'text-zinc-500 hover:text-zinc-400'
          }`}
        >
          <Plus className="w-5 h-5" strokeWidth={1.25} />
          <span className="text-[8px] font-bold tracking-widest uppercase">Capture</span>
        </button>

        {/* Intelligence / Dashboard */}
        <button
          onClick={() => handleToggleView('intelligence')}
          className={`flex flex-col items-center gap-1 transition-colors duration-200 ${
            viewMode === 'intelligence' ? 'text-accent' : 'text-zinc-500 hover:text-zinc-400'
          }`}
        >
          <LineChart className="w-5 h-5" strokeWidth={1.25} />
          <span className="text-[8px] font-bold tracking-widest uppercase">Ledger</span>
        </button>

        {/* Wallet / Settings */}
        <button
          onClick={() => handleToggleView('wallet')}
          className={`flex flex-col items-center gap-1 transition-colors duration-200 ${
            viewMode === 'wallet' ? 'text-accent' : 'text-zinc-500 hover:text-zinc-400'
          }`}
        >
          <WalletIcon className="w-5 h-5" strokeWidth={1.25} />
          <span className="text-[8px] font-bold tracking-widest uppercase">Wallet</span>
        </button>
      </nav>
    </div>
  );
}
