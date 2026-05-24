'use client';

import React, { useState, useEffect } from 'react';
import { triggerHaptic } from '@/lib/haptics';
import { Plus, X, Check, Save, EyeOff, Edit3, Landmark, DollarSign, RefreshCw, Download, Upload, Calendar, Trash2 } from 'lucide-react';

interface ICategory {
  _id: string;
  name: string;
  type: 'expense' | 'income' | 'transfer';
  isActive: boolean;
}

interface ISubscription {
  _id: string;
  name: string;
  amount: number;
  category: string;
  frequency: 'weekly' | 'monthly' | 'yearly';
  nextDueDate: string;
  paymentMethod: 'UPI' | 'Cash';
  isActive: boolean;
}

const getDueLabel = (dueDateStr: string) => {
  const date = new Date(dueDateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(date);
  due.setHours(0, 0, 0, 0);

  const diffTime = due.getTime() - today.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return { text: 'Due today', status: 'today' };
  if (diffDays === 1) return { text: 'Due tomorrow', status: 'tomorrow' };
  if (diffDays > 1) return { text: `Due in ${diffDays} days`, status: 'upcoming' };
  return { text: `Overdue by ${Math.abs(diffDays)} days`, status: 'overdue' };
};

interface WalletProps {
  onRefresh: () => void;
}

export default function Wallet({ onRefresh }: WalletProps) {
  const [loading, setLoading] = useState<boolean>(true);
  const [savingSettings, setSavingSettings] = useState<boolean>(false);
  const [loggingIncome, setLoggingIncome] = useState<boolean>(false);
  const [creatingCategory, setCreatingCategory] = useState<boolean>(false);

  // Settings states
  const [baseBank, setBaseBank] = useState<string>('300000');
  const [baseCash, setBaseCash] = useState<string>('15000');
  const [targetBudget, setTargetBudget] = useState<string>('100000');

  // Income logger states
  const [incomeAmount, setIncomeAmount] = useState<string>('');
  const [incomeNote, setIncomeNote] = useState<string>('');
  const [incomeMethod, setIncomeMethod] = useState<'UPI' | 'Cash'>('UPI');
  const [incomeCategory, setIncomeCategory] = useState<string>('Salary');

  // Categories states
  const [categories, setCategories] = useState<ICategory[]>([]);
  const [newCatName, setNewCatName] = useState<string>('');
  const [newCatType, setNewCatType] = useState<'expense' | 'income' | 'transfer'>('expense');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState<string>('');

  // Backup & Restore Vault states
  const [exportPin, setExportPin] = useState<string>('');
  const [importPin, setImportPin] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);
  const [importing, setImporting] = useState<boolean>(false);

  // Subscriptions states
  const [subscriptions, setSubscriptions] = useState<ISubscription[]>([]);
  const [subName, setSubName] = useState<string>('');
  const [subAmount, setSubAmount] = useState<string>('');
  const [subCategory, setSubCategory] = useState<string>('Utilities & Bills');
  const [subFrequency, setSubFrequency] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [subNextDueDate, setSubNextDueDate] = useState<string>('');
  const [subPaymentMethod, setSubPaymentMethod] = useState<'UPI' | 'Cash'>('UPI');
  const [creatingSubscription, setCreatingSubscription] = useState<boolean>(false);
  const [selectedFilterDate, setSelectedFilterDate] = useState<Date | null>(null);

  // Helper to generate next 7 days starting from today (local timezone)
  const getTimelineDates = () => {
    const dates = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      dates.push(d);
    }
    return dates;
  };

  const timelineDates = getTimelineDates();

  const isSubscriptionDueOnDate = (sub: ISubscription, date: Date) => {
    const subDate = new Date(sub.nextDueDate);
    return (
      subDate.getFullYear() === date.getFullYear() &&
      subDate.getMonth() === date.getMonth() &&
      subDate.getDate() === date.getDate()
    );
  };

  const filteredSubscriptions = selectedFilterDate
    ? subscriptions.filter(sub => isSubscriptionDueOnDate(sub, selectedFilterDate))
    : subscriptions;

  // Fetch settings, categories, and subscriptions
  const fetchData = async () => {
    try {
      // Fetch Settings
      const settingsRes = await fetch('/api/settings');
      const settingsJson = await settingsRes.json();
      if (settingsJson.success && settingsJson.data) {
        setBaseBank(settingsJson.data.baseBankBalance.toString());
        setBaseCash(settingsJson.data.baseCashBalance.toString());
        setTargetBudget(settingsJson.data.monthlyTargetBudget.toString());
      }

      // Fetch Categories
      const categoriesRes = await fetch('/api/categories');
      const categoriesJson = await categoriesRes.json();
      if (categoriesJson.success && categoriesJson.data) {
        setCategories(categoriesJson.data);
      }

      // Fetch Subscriptions
      const subRes = await fetch('/api/subscriptions');
      const subJson = await subRes.json();
      if (subJson.success && subJson.data) {
        setSubscriptions(subJson.data);
      }
    } catch (error) {
      console.error('Error fetching wallet settings:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Set default subscription category
  useEffect(() => {
    if (categories.length > 0) {
      const expenses = categories.filter(c => c.type === 'expense' && c.isActive);
      if (expenses.length > 0) {
        setSubCategory(expenses[0].name);
      }
    }
  }, [categories]);

  // Update Settings
  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic('tap');
    setSavingSettings(true);

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          baseBankBalance: Number(baseBank),
          baseCashBalance: Number(baseCash),
          monthlyTargetBudget: Number(targetBudget),
        }),
      });

      const json = await res.json();
      if (json.success) {
        triggerHaptic('success');
        onRefresh();
        alert('Balances and budget settings updated successfully.');
      } else {
        triggerHaptic('error');
        alert('Failed to update settings: ' + json.error);
      }
    } catch (err) {
      triggerHaptic('error');
      console.error('Error saving settings:', err);
    } finally {
      setSavingSettings(false);
    }
  };

  // Log Incoming Income
  const handleLogIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(incomeAmount);
    if (!amt || amt <= 0) {
      triggerHaptic('error');
      alert('Please enter a valid income amount.');
      return;
    }

    triggerHaptic('success');
    setLoggingIncome(true);

    try {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amt,
          category: incomeCategory,
          paymentMethod: incomeMethod,
          note: incomeNote.trim() || 'Salary Credit',
          type: 'income',
          date: new Date(),
        }),
      });

      const json = await res.json();
      if (json.success) {
        setIncomeAmount('');
        setIncomeNote('');
        onRefresh();
        alert('Income logged successfully.');
      } else {
        triggerHaptic('error');
        alert('Failed to log income: ' + json.error);
      }
    } catch (err) {
      triggerHaptic('error');
      console.error('Error logging income:', err);
    } finally {
      setLoggingIncome(false);
    }
  };

  // Create Category
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    triggerHaptic('tap');
    creatingCategory && triggerHaptic('tap');

    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCatName.trim(),
          type: newCatType,
        }),
      });

      const json = await res.json();
      if (json.success) {
        triggerHaptic('success');
        setNewCatName('');
        // Reload categories list
        const categoriesRes = await fetch('/api/categories');
        const categoriesJson = await categoriesRes.json();
        if (categoriesJson.success && categoriesJson.data) {
          setCategories(categoriesJson.data);
        }
      } else {
        triggerHaptic('error');
        alert('Failed to create category: ' + json.error);
      }
    } catch (err) {
      triggerHaptic('error');
      console.error('Error creating category:', err);
    }
  };

  // Deactivate Category (Hide)
  const handleDeactivateCategory = async (id: string) => {
    const confirmHide = window.confirm('Are you sure you want to deactivate and hide this category?');
    if (!confirmHide) return;

    triggerHaptic('success');

    try {
      const res = await fetch('/api/categories', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          isActive: false,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setCategories(categories.filter(c => c._id !== id));
      }
    } catch (err) {
      triggerHaptic('error');
      console.error('Error deactivating category:', err);
    }
  };

  // Rename Category Save
  const handleRenameCategory = async (id: string) => {
    if (!editingCatName.trim()) return;

    triggerHaptic('success');

    try {
      const res = await fetch('/api/categories', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          name: editingCatName.trim(),
        }),
      });

      const json = await res.json();
      if (json.success) {
        setEditingCatId(null);
        setEditingCatName('');
        // Reload
        const categoriesRes = await fetch('/api/categories');
        const categoriesJson = await categoriesRes.json();
        if (categoriesJson.success && categoriesJson.data) {
          setCategories(categoriesJson.data);
        }
      }
    } catch (err) {
      triggerHaptic('error');
      console.error('Error renaming category:', err);
    }
  };

  // Subscriptions & Bills Handlers
  const handleCreateSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim() || !subAmount || !subNextDueDate) {
      triggerHaptic('error');
      alert('Please fill out all fields.');
      return;
    }

    triggerHaptic('tap');
    setCreatingSubscription(true);

    try {
      const res = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: subName.trim(),
          amount: Number(subAmount),
          category: subCategory,
          frequency: subFrequency,
          nextDueDate: new Date(subNextDueDate),
          paymentMethod: subPaymentMethod,
        }),
      });

      const json = await res.json();
      if (json.success) {
        triggerHaptic('success');
        setSubName('');
        setSubAmount('');
        setSubNextDueDate('');
        // Reload subscriptions
        const subRes = await fetch('/api/subscriptions');
        const subJson = await subRes.json();
        if (subJson.success && subJson.data) {
          setSubscriptions(subJson.data);
        }
      } else {
        triggerHaptic('error');
        alert('Failed to create subscription: ' + json.error);
      }
    } catch (err) {
      triggerHaptic('error');
      console.error('Error creating subscription:', err);
    } finally {
      setCreatingSubscription(false);
    }
  };

  const handleDeleteSubscription = async (id: string) => {
    const confirmDelete = window.confirm('Are you sure you want to cancel and delete this subscription?');
    if (!confirmDelete) return;

    triggerHaptic('success');

    try {
      const res = await fetch(`/api/subscriptions?id=${id}`, {
        method: 'DELETE',
      });

      const json = await res.json();
      if (json.success) {
        setSubscriptions(subscriptions.filter(s => s._id !== id));
      } else {
        triggerHaptic('error');
        alert('Failed to delete subscription: ' + json.error);
      }
    } catch (err) {
      triggerHaptic('error');
      console.error('Error deleting subscription:', err);
    }
  };

  const handleMarkPaid = async (id: string) => {
    triggerHaptic('success');

    try {
      const res = await fetch('/api/subscriptions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          paid: true,
        }),
      });

      const json = await res.json();
      if (json.success) {
        onRefresh(); // Refresh parent totals
        // Reload settings & subscriptions
        fetchData();
      } else {
        triggerHaptic('error');
        alert('Failed to record payment: ' + json.error);
      }
    } catch (err) {
      triggerHaptic('error');
      console.error('Error marking subscription as paid:', err);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleExportBackup = async () => {
    if (exportPin.length !== 4) {
      triggerHaptic('error');
      alert('Please enter a 4-digit export PIN passcode.');
      return;
    }

    setExporting(true);
    triggerHaptic('tap');

    try {
      const res = await fetch('/api/backup');
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || 'Failed to export database.');
      }

      // Encrypt the JSON data client-side using the export PIN
      const plainText = JSON.stringify(json.data);
      const { encryptData } = await import('@/lib/crypto');
      const encrypted = await encryptData(plainText, exportPin);

      // Trigger file download
      const blob = new Blob([encrypted], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `finances_backup_${new Date().toISOString().split('T')[0]}.enc`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      triggerHaptic('success');
      setExportPin('');
      alert('Backup file generated and downloaded successfully.');
    } catch (err: any) {
      triggerHaptic('error');
      console.error('Backup export failed:', err);
      alert('Export failed: ' + err.message);
    } finally {
      setExporting(false);
    }
  };

  const handleImportBackup = async () => {
    if (!selectedFile) return;
    if (importPin.length !== 4) {
      triggerHaptic('error');
      alert('Please enter the 4-digit PIN passcode that was used to encrypt this backup.');
      return;
    }

    const confirmRestore = window.confirm(
      'WARNING: Restoring a backup will completely overwrite your current settings, categories, and transactions list. This action is irreversible. Proceed?'
    );
    if (!confirmRestore) return;

    setImporting(true);
    triggerHaptic('tap');

    try {
      // Read file content
      const fileText = await selectedFile.text();

      // Decrypt data client-side using the import PIN
      const { decryptData } = await import('@/lib/crypto');
      const decryptedText = await decryptData(fileText, importPin);

      // Parse JSON payload
      const payload = JSON.parse(decryptedText);

      // POST to backup route
      const res = await fetch('/api/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (json.success) {
        triggerHaptic('success');
        setImportPin('');
        setSelectedFile(null);
        // Reset file input value
        const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
        if (fileInput) fileInput.value = '';

        onRefresh();
        await fetchData(); // Reload local states
        alert('Vault backup restored successfully.');
      } else {
        throw new Error(json.error || 'Failed to restore database.');
      }
    } catch (err: any) {
      triggerHaptic('error');
      console.error('Backup restoration failed:', err);
      alert('Restore failed: ' + (err.message.includes('CipherJob') || err.message.includes('decrypt') ? 'Incorrect passcode PIN.' : err.message));
    } finally {
      setImporting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col justify-center items-center text-zinc-500 uppercase tracking-widest text-xs font-semibold">
        <RefreshCw className="w-5 h-5 animate-spin mb-3 text-zinc-700" />
        Loading Configs...
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col space-y-8 select-none">
      
      {/* SECTION 1: Subscriptions & Upcoming Bills */}
      <section className="space-y-4 pb-4">
        <h3 className="text-[10px] font-bold tracking-widest text-zinc-500 uppercase flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-zinc-500" />
            UPCOMING BILLS & SUBSCRIPTIONS
          </span>
          {selectedFilterDate && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setSelectedFilterDate(null);
              }}
              className="text-[8px] font-bold tracking-wider text-accent border border-accent/20 px-2 py-0.5 rounded-md hover:bg-accent/10 transition-all uppercase"
            >
              Show All
            </button>
          )}
        </h3>

        {/* Timeline Calendar Strip */}
        {subscriptions.length > 0 && (
          <div className="flex overflow-x-auto gap-2 pb-2 -mx-1 px-1 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            {timelineDates.map((date, idx) => {
              const isSelected = selectedFilterDate && 
                selectedFilterDate.getFullYear() === date.getFullYear() &&
                selectedFilterDate.getMonth() === date.getMonth() &&
                selectedFilterDate.getDate() === date.getDate();
                
              const hasBills = subscriptions.some(sub => isSubscriptionDueOnDate(sub, date));
              
              const weekday = date.toLocaleDateString('en-GB', { weekday: 'short' }); // e.g. "Sun"
              const dayNum = date.getDate();
              
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    if (isSelected) {
                      setSelectedFilterDate(null);
                    } else {
                      setSelectedFilterDate(date);
                    }
                  }}
                  className={`flex-shrink-0 w-12 py-2 flex flex-col items-center justify-center gap-1.5 rounded-xl border transition-all active:scale-95 cursor-pointer ${
                    isSelected 
                      ? 'border-accent bg-zinc-900/60' 
                      : 'border-zinc-900 bg-zinc-950/20 hover:border-zinc-800'
                  }`}
                >
                  <span className="text-[8px] font-bold tracking-wider text-zinc-500 uppercase">
                    {weekday}
                  </span>
                  <span className={`text-xs font-mono font-bold ${isSelected ? 'text-white' : 'text-zinc-300'}`}>
                    {dayNum}
                  </span>
                  <span className={`w-1 h-1 rounded-full ${hasBills ? 'bg-[#c06c53]' : 'bg-transparent'}`} />
                </button>
              );
            })}
          </div>
        )}

        {/* List of upcoming bills */}
        {subscriptions.length > 0 ? (
          filteredSubscriptions.length > 0 ? (
            <div className="space-y-2">
              {filteredSubscriptions.map((sub) => {
                const labelInfo = getDueLabel(sub.nextDueDate);
                let statusColor = 'text-zinc-400';
                if (labelInfo.status === 'overdue' || labelInfo.status === 'today') {
                  statusColor = 'text-[#c06c53]';
                } else if (labelInfo.status === 'tomorrow' || labelInfo.status === 'upcoming') {
                  statusColor = 'text-[#8f9e8b]';
                }

                return (
                  <div
                    key={sub._id}
                    className="flex justify-between items-center bg-zinc-950/20 border border-zinc-900 rounded-xl p-3"
                  >
                    <div className="flex-1 flex flex-col gap-0.5">
                      <span className="text-xs font-bold text-zinc-200">{sub.name}</span>
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[8px] font-bold uppercase tracking-wider ${statusColor}`}>
                          {labelInfo.text}
                        </span>
                        <span className="text-zinc-700 font-bold text-[8px]">•</span>
                        <span className="text-[8px] uppercase tracking-wider text-zinc-500 font-bold">
                          {sub.category}
                        </span>
                        <span className="text-zinc-700 font-bold text-[8px]">•</span>
                        <span className="text-[8px] text-zinc-555 font-mono font-semibold">
                          {sub.paymentMethod}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="font-mono text-xs font-bold text-zinc-100">
                        ₹{sub.amount.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleMarkPaid(sub._id)}
                        className="p-1.5 rounded-full border border-zinc-850 text-zinc-400 hover:text-accent active:bg-zinc-900 hover:border-accent/40 active:scale-95 transition-all flex items-center justify-center cursor-pointer"
                        title="Mark as paid"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-5 border border-dashed border-zinc-900 rounded-xl">
              <span className="text-[9px] font-bold text-zinc-650 uppercase tracking-widest">
                No bills due on this day
              </span>
            </div>
          )
        ) : (
          <div className="text-center py-5 border border-dashed border-zinc-900 rounded-xl">
            <span className="text-[9px] font-bold text-zinc-650 uppercase tracking-widest">
              No active bills or subscriptions
            </span>
          </div>
        )}

        {/* Add Subscription Form */}
        <div className="border border-zinc-900 rounded-2xl p-5 bg-zinc-950/20 backdrop-blur-sm space-y-4 mt-4">
          <span className="text-[9px] font-bold text-zinc-455 uppercase tracking-wider block border-b border-zinc-900 pb-1.5">
            Add Recurring Subscription
          </span>

          <form onSubmit={handleCreateSubscription} className="space-y-3.5">
            {/* Row 1: Name (Full Width) */}
            <div>
              <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1">
                Name
              </label>
              <input
                type="text"
                placeholder="e.g. Netflix..."
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                className="w-full bg-zinc-900/50 border border-zinc-900 focus:border-zinc-500 rounded-xl px-3 h-10 py-0 text-xs text-white focus:outline-none"
              />
            </div>

            {/* Row 2: Amount & Frequency (Grid) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
              <div className="w-full">
                <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1 break-words whitespace-normal">
                  Amount
                </label>
                <input
                  type="number"
                  placeholder="0.00"
                  value={subAmount}
                  onChange={(e) => setSubAmount(e.target.value)}
                  className="w-full bg-zinc-900/50 border border-zinc-900 focus:border-zinc-500 rounded-xl px-3 h-10 py-0 text-xs text-white focus:outline-none"
                />
              </div>

              <div className="w-full">
                <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1 break-words whitespace-normal">
                  Frequency
                </label>
                <select
                  value={subFrequency}
                  onChange={(e) => setSubFrequency(e.target.value as any)}
                  className="w-full bg-zinc-900/50 border border-zinc-900 focus:border-zinc-500 rounded-xl px-3 h-10 py-0 text-xs text-white focus:outline-none premium-select"
                >
                  <option value="weekly">WEEKLY</option>
                  <option value="monthly">MONTHLY</option>
                  <option value="yearly">YEARLY</option>
                </select>
              </div>
            </div>

            {/* Row 3: Category (Full Width) */}
            <div>
              <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1">
                Category
              </label>
              <select
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
                className="w-full bg-zinc-900/50 border border-zinc-900 focus:border-zinc-500 rounded-xl px-3 h-10 py-0 text-xs text-white focus:outline-none premium-select"
              >
                {categories.filter(c => c.type === 'expense' && c.isActive).map(c => (
                  <option key={c._id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>

            {/* Row 4: Next Due Date & Payment Method (Grid) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
              <div className="w-full">
                <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1 break-words whitespace-normal">
                  Next Due Date
                </label>
                <input
                  type="date"
                  value={subNextDueDate}
                  onChange={(e) => setSubNextDueDate(e.target.value)}
                  className="w-full bg-zinc-900/50 border border-zinc-900 focus:border-zinc-500 rounded-xl px-3 h-10 py-0 text-xs text-white focus:outline-none"
                />
              </div>

              <div className="w-full">
                <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1 break-words whitespace-normal">
                  Payment Method
                </label>
                <select
                  value={subPaymentMethod}
                  onChange={(e) => setSubPaymentMethod(e.target.value as any)}
                  className="w-full bg-zinc-900/50 border border-zinc-900 focus:border-zinc-500 rounded-xl px-3 h-10 py-0 text-xs text-white focus:outline-none premium-select"
                >
                  <option value="UPI">UPI</option>
                  <option value="Cash">CASH</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={creatingSubscription}
              className="w-full py-2.5 rounded-xl bg-zinc-900 border border-zinc-855 hover:border-zinc-700 active:scale-95 text-zinc-300 hover:text-white font-bold text-[9px] tracking-wider uppercase flex items-center justify-center gap-1.5 transition-all mt-2"
            >
              <Plus className="w-3.5 h-3.5" />
              {creatingSubscription ? 'ADDING...' : 'ADD RECURRING SUBSCRIPTION'}
            </button>
          </form>
        </div>

        {/* Active Subscriptions list */}
        {subscriptions.length > 0 && (
          <div className="space-y-2 mt-4 max-h-36 overflow-y-auto pr-1">
            <span className="text-[9px] font-bold text-zinc-550 uppercase tracking-wider block mb-2">
              Active Subscriptions list
            </span>
            {subscriptions.map((sub) => (
              <div
                key={sub._id}
                className="flex justify-between items-center bg-zinc-950/20 border border-zinc-900 rounded-xl p-2.5 px-3"
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-zinc-350">{sub.name}</span>
                  <span className="text-[7px] bg-zinc-900 border border-zinc-850 px-1 py-0.2 rounded text-zinc-500 font-bold uppercase tracking-wider">
                    {sub.frequency}
                  </span>
                </div>
                <button
                  onClick={() => handleDeleteSubscription(sub._id)}
                  className="p-1 rounded bg-zinc-900/40 border border-zinc-900 text-zinc-600 hover:text-accent-terracotta active:scale-95 transition-colors cursor-pointer"
                  title="Delete subscription"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SECTION 2: Log Income Form */}
      <section className="space-y-4">
        <h3 className="text-[10px] font-bold tracking-widest text-zinc-500 uppercase">
          LOG INCOMING FUNDS
        </h3>

        <form onSubmit={handleLogIncome} className="space-y-4 border border-zinc-900 rounded-2xl p-5 bg-zinc-950/20 backdrop-blur-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
            <div className="w-full">
              <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1 break-words whitespace-normal">
                AMOUNT (₹)
              </label>
              <input
                type="number"
                placeholder="0.00"
                value={incomeAmount}
                onChange={(e) => setIncomeAmount(e.target.value)}
                className="w-full bg-zinc-900/60 border border-zinc-900 focus:border-zinc-500 rounded-xl px-3 h-10 py-0 text-xs font-semibold text-white focus:outline-none"
              />
            </div>

            <div className="w-full">
              <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1 break-words whitespace-normal">
                INCOME CATEGORY
              </label>
              <select
                value={incomeCategory}
                onChange={(e) => setIncomeCategory(e.target.value)}
                className="w-full bg-zinc-900/60 border border-zinc-900 focus:border-zinc-500 rounded-xl px-3 h-10 py-0 text-xs font-semibold text-white focus:outline-none premium-select"
              >
                <option value="Salary" className="bg-zinc-950 text-white font-medium">Salary</option>
                <option value="Refund" className="bg-zinc-950 text-white font-medium">Refund</option>
                <option value="Other" className="bg-zinc-950 text-white font-medium">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1">
              NOTE / DESCRIPTION
            </label>
            <input
              type="text"
              placeholder="e.g. Freelance project credit"
              value={incomeNote}
              onChange={(e) => setIncomeNote(e.target.value)}
              className="w-full bg-zinc-900/60 border border-zinc-900 focus:border-zinc-500 rounded-xl px-3 h-10 py-0 text-xs text-white focus:outline-none"
            />
          </div>

          {/* Payment Method Toggle */}
          <div>
            <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1">
              RECEIVE METHOD
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  setIncomeMethod('UPI');
                }}
                className={`h-10 py-0 rounded-xl border text-[10px] tracking-widest font-bold uppercase transition-all duration-200 flex items-center justify-center gap-1 ${
                  incomeMethod === 'UPI'
                    ? 'border-accent text-accent bg-accent/5'
                    : 'border-zinc-900 text-zinc-500 active:border-zinc-800'
                }`}
              >
                <Landmark className="w-3 h-3" />
                UPI
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  setIncomeMethod('Cash');
                }}
                className={`h-10 py-0 rounded-xl border text-[10px] tracking-widest font-bold uppercase transition-all duration-200 flex items-center justify-center gap-1 ${
                  incomeMethod === 'Cash'
                    ? 'border-accent text-accent bg-accent/5'
                    : 'border-zinc-900 text-zinc-500 active:border-zinc-800'
                }`}
              >
                <DollarSign className="w-3 h-3" />
                CASH
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loggingIncome}
            className="w-full py-2.5 rounded-xl bg-accent text-black font-extrabold text-[10px] tracking-wider uppercase flex items-center justify-center gap-1.5 active:scale-95 transition-all hover:bg-accent-hover"
          >
            <Check className="w-3.5 h-3.5 font-bold" />
            {loggingIncome ? 'RECORDING...' : 'RECORD INCOME'}
          </button>
        </form>
      </section>

      {/* SECTION 3: Category Management */}
      <section className="space-y-4 pb-4">
        <h3 className="text-[10px] font-bold tracking-widest text-zinc-500 uppercase">
          CATEGORIES CONFIGURATION
        </h3>

        {/* Add New Category Form */}
        <form onSubmit={handleCreateCategory} className="flex gap-2 mb-4">
          <input
            type="text"
            placeholder="New category name..."
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            className="flex-1 bg-zinc-905 border border-zinc-900 focus:border-zinc-500 rounded-xl px-3 h-9 py-0 text-xs text-white focus:outline-none"
          />
          <select
            value={newCatType}
            onChange={(e) => setNewCatType(e.target.value as any)}
            className="bg-zinc-905 border border-zinc-900 focus:border-zinc-500 rounded-xl px-2 h-9 py-0 text-[10px] font-bold text-white focus:outline-none premium-select-compact"
          >
            <option value="expense">EXPENSE</option>
            <option value="income">INCOME</option>
            <option value="transfer">TRANSFER</option>
          </select>
          <button
            type="submit"
            className="h-9 w-9 rounded-xl bg-zinc-900 border border-zinc-850 hover:border-zinc-700 active:scale-95 text-zinc-300 hover:text-white flex items-center justify-center shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>
        </form>

        {/* Categories List */}
        <div className="space-y-2 max-h-[30vh] overflow-y-auto pr-1">
          {categories.map((cat) => (
            <div
              key={cat._id}
              className="flex justify-between items-center bg-zinc-950/20 border border-zinc-900 rounded-xl p-3"
            >
              <div className="flex-1 flex items-center gap-2 pr-4">
                {editingCatId === cat._id ? (
                  <input
                    type="text"
                    value={editingCatName}
                    onChange={(e) => setEditingCatName(e.target.value)}
                    className="flex-1 bg-zinc-900 border border-zinc-500 rounded px-2 py-0.5 text-xs text-white focus:outline-none"
                  />
                ) : (
                  <span className="text-xs font-semibold text-zinc-200">
                    {cat.name}
                  </span>
                )}
                <span className="text-[8px] bg-zinc-900 border border-zinc-850 px-1 py-0.2 rounded text-zinc-500 font-semibold uppercase tracking-wider">
                  {cat.type}
                </span>
              </div>

              <div className="flex gap-2">
                {editingCatId === cat._id ? (
                  <button
                    onClick={() => handleRenameCategory(cat._id)}
                    className="p-1 rounded bg-zinc-900 border border-zinc-850 text-accent"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      triggerHaptic('tap');
                      setEditingCatId(cat._id);
                      setEditingCatName(cat.name);
                    }}
                    className="p-1 rounded bg-zinc-900/50 border border-zinc-900 text-zinc-500 active:text-white"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  onClick={() => handleDeactivateCategory(cat._id)}
                  className="p-1 rounded bg-zinc-900/50 border border-zinc-900 text-zinc-500 hover:text-accent-terracotta active:scale-95"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 4: Starting Balances & Budget */}
      <section className="space-y-4">
        <h3 className="text-[10px] font-bold tracking-widest text-zinc-500 uppercase">
          BASE PARAMETERS
        </h3>

        <form onSubmit={handleUpdateSettings} className="space-y-4 border border-zinc-900 rounded-2xl p-5 bg-zinc-950/20 backdrop-blur-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
            <div className="w-full">
              <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1 break-words whitespace-normal">
                BASE BANK BALANCE (₹)
              </label>
              <input
                type="number"
                value={baseBank}
                onChange={(e) => setBaseBank(e.target.value)}
                className="w-full bg-zinc-900/60 border border-zinc-900 focus:border-zinc-500 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none"
              />
            </div>

            <div className="w-full">
              <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1 break-words whitespace-normal">
                BASE CASH BALANCE (₹)
              </label>
              <input
                type="number"
                value={baseCash}
                onChange={(e) => setBaseCash(e.target.value)}
                className="w-full bg-zinc-900/60 border border-zinc-900 focus:border-zinc-500 rounded-xl px-3 py-2 text-xs font-semibold text-zinc-300 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1">
              MONTHLY TARGET BUDGET (₹)
            </label>
            <input
              type="number"
              value={targetBudget}
              onChange={(e) => setTargetBudget(e.target.value)}
              className="w-full bg-zinc-900/60 border border-zinc-900 focus:border-zinc-500 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="w-full py-2.5 rounded-xl bg-accent text-black font-extrabold text-[10px] tracking-wider uppercase flex items-center justify-center gap-1.5 active:scale-95 transition-all hover:bg-accent-hover"
          >
            <Save className="w-3.5 h-3.5 font-bold" />
            {savingSettings ? 'SAVING...' : 'SAVE SETTINGS'}
          </button>
        </form>
      </section>

      {/* SECTION 5: Backup & Restore Cryptographic Vault */}
      <section className="space-y-4 pb-12">
        <h3 className="text-[10px] font-bold tracking-widest text-zinc-500 uppercase">
          BACKUP & RESTORE VAULT
        </h3>

        <div className="space-y-6 border border-zinc-900 rounded-2xl p-5 bg-zinc-950/20 backdrop-blur-sm">
          
          {/* Export Sub-form */}
          <div className="space-y-3">
            <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider block">
              Export Encrypted Backup
            </span>
            <div className="flex gap-2">
              <input
                type="password"
                maxLength={4}
                pattern="\d*"
                placeholder="4-digit export PIN..."
                value={exportPin}
                onChange={(e) => setExportPin(e.target.value)}
                className="w-2/5 bg-zinc-900/60 border border-zinc-900 focus:border-zinc-500 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none text-center"
              />
              <button
                type="button"
                onClick={handleExportBackup}
                disabled={exporting}
                className="flex-1 py-2.5 rounded-xl bg-zinc-900 border border-zinc-850 hover:border-zinc-700 active:scale-95 text-zinc-300 hover:text-white font-bold text-[9px] tracking-wider uppercase flex items-center justify-center gap-1.5 transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                {exporting ? 'EXPORTING...' : 'EXPORT BACKUP'}
              </button>
            </div>
          </div>

          <div className="h-px bg-zinc-900" />

          {/* Import Sub-form */}
          <div className="space-y-3">
            <span className="text-[9px] font-bold text-zinc-400 uppercase tracking-wider block">
              Restore Encrypted Backup
            </span>
            
            <div className="space-y-3">
              <div>
                <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1">
                  Select Backup File (.enc)
                </label>
                <input
                  type="file"
                  accept=".enc"
                  onChange={handleFileChange}
                  className="w-full text-xs text-zinc-500 file:mr-4 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-[9px] file:font-bold file:tracking-wider file:uppercase file:bg-zinc-900 file:text-zinc-300 hover:file:bg-zinc-850 cursor-pointer"
                />
              </div>

              <div className="flex gap-2">
                <input
                  type="password"
                  maxLength={4}
                  pattern="\d*"
                  placeholder="4-digit restore PIN..."
                  value={importPin}
                  onChange={(e) => setImportPin(e.target.value)}
                  className="w-2/5 bg-zinc-900/60 border border-zinc-900 focus:border-zinc-500 rounded-xl px-3 py-2 text-xs font-semibold text-white focus:outline-none text-center"
                />
                <button
                  type="button"
                  onClick={handleImportBackup}
                  disabled={importing || !selectedFile}
                  className="flex-1 py-2.5 rounded-xl bg-accent text-black font-extrabold text-[9px] tracking-wider uppercase flex items-center justify-center gap-1.5 active:scale-95 transition-all hover:bg-accent-hover disabled:bg-zinc-900 disabled:text-zinc-600 disabled:border disabled:border-zinc-950 disabled:cursor-not-allowed"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {importing ? 'RESTORING...' : 'RESTORE BACKUP'}
                </button>
              </div>
            </div>
          </div>
          
        </div>
      </section>
    </div>
  );
}
