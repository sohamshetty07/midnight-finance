'use client';

import React, { useEffect, useState } from 'react';
import { triggerHaptic } from '@/lib/haptics';
import { RefreshCw, X, Trash2, Check, Landmark, DollarSign, Search, ChevronRight } from 'lucide-react';

interface ISplit {
  category: string;
  amount: number;
}

interface ITransaction {
  _id: string;
  amount: number;
  category: string;
  paymentMethod: 'UPI' | 'Cash';
  note?: string;
  date: string;
  isRecurring: boolean;
  type: 'expense' | 'income' | 'transfer';
  splits?: ISplit[];
}

interface DashboardProps {
  refreshTrigger: number;
  onRefresh: () => void;
  timeFilter: '1W' | '1M' | '3M' | 'YTD';
  onTimeFilterChange: (filter: '1W' | '1M' | '3M' | 'YTD') => void;
}

const CATEGORIES = [
  'Food & Dining',
  'Transport',
  'Leisure & Entertainment',
  'Utilities & Bills',
  'ATM Withdrawal',
  'Other',
];

export default function Dashboard({
  refreshTrigger,
  onRefresh,
  timeFilter,
  onTimeFilterChange,
}: DashboardProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeCategories, setActiveCategories] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [hoveredPoint, setHoveredPoint] = useState<any>(null);
  const lastHoveredDayRef = React.useRef<number | null>(null);

  // Edit states (British English naming)
  const [editingTransaction, setEditingTransaction] = useState<ITransaction | null>(null);
  const [showEditSheet, setShowEditSheet] = useState<boolean>(false);
  const [editAmount, setEditAmount] = useState<string>('');
  const [editCategory, setEditCategory] = useState<string>('');
  const [editPaymentMethod, setEditPaymentMethod] = useState<'UPI' | 'Cash'>('UPI');
  const [editNote, setEditNote] = useState<string>('');
  const [editDate, setEditDate] = useState<string>('');
  const [editSplits, setEditSplits] = useState<ISplit[]>([]);
  
  // Splits editor state
  const [isEditSplitMode, setIsEditSplitMode] = useState<boolean>(false);
  const [editSplitAmounts, setEditSplitAmounts] = useState<Record<string, string>>({});
  
  // Drill-down details state
  const [selectedDrillDownCategory, setSelectedDrillDownCategory] = useState<string | null>(null);
  const [showDrillDownSheet, setShowDrillDownSheet] = useState<boolean>(false);

  const formatCurrency = (amount: number | null | undefined) => {
    const val = Number(amount);
    if (isNaN(val) || amount === null || amount === undefined) {
      return '0';
    }
    return val.toLocaleString('en-IN', {
      maximumFractionDigits: 0,
    });
  };

  // Fetch dashboard data
  const fetchData = async () => {
    try {
      const res = await fetch('/api/transactions');
      const json = await res.json();
      if (json.success) {
        setData(json.data);
      }

      // Fetch active categories
      const catRes = await fetch('/api/categories');
      const catJson = await catRes.json();
      if (catJson.success && catJson.data) {
        setActiveCategories(catJson.data.map((c: any) => c.name));
      }
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [refreshTrigger]);

  const handleOpenEdit = (tx: ITransaction) => {
     triggerHaptic('tap');
     setEditingTransaction(tx);
     setEditAmount((tx.amount ?? 0).toString());
     setEditCategory(tx.category);
     setEditPaymentMethod(tx.paymentMethod);
    setEditNote(tx.note || '');

    const d = new Date(tx.date);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    setEditDate(`${yyyy}-${mm}-${dd}`);
    
    setEditSplits(tx.splits || []);
    const splitsMap: Record<string, string> = {};
    tx.splits?.forEach(s => {
      splitsMap[s.category] = (s.amount ?? 0).toString();
    });
    
    const catList = activeCategories.length > 0 ? activeCategories : CATEGORIES;
    catList.filter(c => c !== 'ATM Withdrawal').forEach(cat => {
      if (!splitsMap[cat]) splitsMap[cat] = '0';
    });
    setEditSplitAmounts(splitsMap);
    setIsEditSplitMode(false);
    setShowEditSheet(true);
  };

  const handleSaveChanges = async () => {
    if (!editingTransaction) return;
    const numAmount = parseFloat(editAmount);
    
    if (isNaN(numAmount) || numAmount <= 0) {
      triggerHaptic('error');
      alert('Please enter a valid amount.');
      return;
    }

    triggerHaptic('success');
    
    try {
      const response = await fetch('/api/transactions', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: editingTransaction._id,
          amount: numAmount,
          category: editSplits.length > 0 ? 'Split Bill' : editCategory,
          paymentMethod: editPaymentMethod,
          note: editNote.trim(),
          splits: editSplits,
          date: new Date(editDate),
        }),
      });

      const result = await response.json();
      if (result.success) {
        setShowEditSheet(false);
        setEditingTransaction(null);
        onRefresh();
      } else {
        triggerHaptic('error');
        alert('Failed to save changes: ' + result.error);
      }
    } catch (err) {
      triggerHaptic('error');
      console.error('Error saving transaction changes:', err);
    }
  };

  const handleDeleteTransaction = async () => {
    if (!editingTransaction) return;
    
    const confirmDelete = window.confirm('Are you sure you want to delete this transaction log?');
    if (!confirmDelete) return;

    triggerHaptic('success');
    
    try {
      const response = await fetch(`/api/transactions?id=${editingTransaction._id}`, {
        method: 'DELETE',
      });

      const result = await response.json();
      if (result.success) {
        setShowEditSheet(false);
        setEditingTransaction(null);
        onRefresh();
      } else {
        triggerHaptic('error');
        alert('Failed to delete transaction: ' + result.error);
      }
    } catch (err) {
      triggerHaptic('error');
      console.error('Error deleting transaction:', err);
    }
  };

  const enterEditSplitMode = () => {
    triggerHaptic('tap');
    setIsEditSplitMode(true);
    const parsedAmount = parseFloat(editAmount) || 0;
    
    const currentAllocated = Object.values(editSplitAmounts).reduce((s, v) => s + (parseFloat(v) || 0), 0);
    if (currentAllocated === 0) {
      const initialSplit: Record<string, string> = {};
      const catList = activeCategories.length > 0 ? activeCategories : CATEGORIES;
      catList.filter(c => c !== 'ATM Withdrawal').forEach((cat, idx) => {
        initialSplit[cat] = idx === 0 ? parsedAmount.toFixed(2) : '0';
      });
      setEditSplitAmounts(initialSplit);
    }
  };

  const saveEditSplits = () => {
    triggerHaptic('tap');
    const parsedTotal = parseFloat(editAmount) || 0;
    
    const activeSplits: ISplit[] = [];
    let sum = 0;

    Object.entries(editSplitAmounts).forEach(([cat, val]) => {
      const amt = parseFloat(val) || 0;
      if (amt > 0) {
        activeSplits.push({ category: cat, amount: amt });
        sum += amt;
      }
    });

    if (Math.abs(sum - parsedTotal) > 0.05) {
      alert(`Split total (${sum.toFixed(2)}) must equal the transaction amount (${parsedTotal.toFixed(2)})`);
      return;
    }

    setEditSplits(activeSplits);
    setIsEditSplitMode(false);
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col justify-center items-center text-zinc-500 uppercase tracking-widest text-xs font-semibold">
        <RefreshCw className="w-5 h-5 animate-spin mb-3 text-zinc-700" />
        Analysing Ledger...
      </div>
    );
  }

  // Segment transaction list by active TimeFilter
  const now = new Date();
  const filterDateLimit = new Date();
  if (timeFilter === '1W') {
    filterDateLimit.setDate(now.getDate() - 7);
  } else if (timeFilter === '1M') {
    filterDateLimit.setDate(now.getDate() - 30);
  } else if (timeFilter === '3M') {
    filterDateLimit.setDate(now.getDate() - 90);
  } else if (timeFilter === 'YTD') {
    filterDateLimit.setMonth(0, 1);
    filterDateLimit.setHours(0, 0, 0, 0);
  }

  const allTransactions: ITransaction[] = data?.transactions || [];
  
  const filteredTransactions = allTransactions.filter((tx) => {
    // 1. Timeframe check
    const matchesTimeframe = new Date(tx.date) >= filterDateLimit;
    if (!matchesTimeframe) return false;

    // 2. Search query check (case-insensitive on note, category, or strictly equal amount)
    if (!searchQuery.trim()) return true;

    const query = searchQuery.toLowerCase().trim();
    
    const matchesNote = tx.note ? tx.note.toLowerCase().includes(query) : false;
    const matchesCategory = tx.category ? tx.category.toLowerCase().includes(query) : false;
    
    // Strict match on amount
    const parsedAmount = parseFloat(query);
    const matchesAmount = !isNaN(parsedAmount) ? tx.amount === parsedAmount : false;

    // Handle split categories if present
    let matchesSplits = false;
    if (tx.splits && tx.splits.length > 0) {
      matchesSplits = tx.splits.some(s => s.category.toLowerCase().includes(query));
    }

    return matchesNote || matchesCategory || matchesAmount || matchesSplits;
  });

  const getGroupedTransactions = () => {
    const groups: Record<string, ITransaction[]> = {};
    filteredTransactions.forEach((tx) => {
      const d = new Date(tx.date);
      const day = d.getDate();
      const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
      const month = months[d.getMonth()];
      const year = d.getFullYear();
      const dateStr = `${day} ${month} ${year}`;
      
      if (!groups[dateStr]) {
        groups[dateStr] = [];
      }
      groups[dateStr].push(tx);
    });
    return groups;
  };

  const getDrillDownGroupedTransactions = () => {
    if (!selectedDrillDownCategory) return {};
    const groups: Record<string, ITransaction[]> = {};
    
    filteredTransactions.forEach((tx) => {
      let matches = tx.category === selectedDrillDownCategory;
      if (!matches && tx.splits && tx.splits.length > 0) {
        matches = tx.splits.some(s => s.category === selectedDrillDownCategory);
      }
      
      if (!matches) return;
      
      const d = new Date(tx.date);
      const day = d.getDate();
      const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
      const month = months[d.getMonth()];
      const year = d.getFullYear();
      const dateStr = `${day} ${month} ${year}`;
      
      if (!groups[dateStr]) {
        groups[dateStr] = [];
      }
      groups[dateStr].push(tx);
    });
    return groups;
  };

  const groupedTransactions = getGroupedTransactions();

  const settings = data?.settings || { baseBankBalance: 300000, baseCashBalance: 15000, monthlyTargetBudget: 100000 };
  const balances = data?.balances || { bank: 300000, cash: 15000 };
  const burnRate = data?.burnRate || { monthlyTarget: 100000, dailyCumulative: [], currentCumulative: 0, dailyAverage3M: 0, lastMonthCumulative: 0 };

  const thisMonthSpent = burnRate.currentCumulative || 0;
  const lastMonthSpent = burnRate.lastMonthCumulative || 0;
  let momVarianceText = '0%';
  let isVariancePositive = false;
  
  if (lastMonthSpent > 0) {
    const variance = ((thisMonthSpent - lastMonthSpent) / lastMonthSpent) * 100;
    const absVariance = Math.abs(variance).toFixed(0);
    if (variance > 0) {
      momVarianceText = `↑ ${absVariance}% vs last month`;
      isVariancePositive = false;
    } else {
      momVarianceText = `↓ ${absVariance}% vs last month`;
      isVariancePositive = true;
    }
  } else {
    momVarianceText = thisMonthSpent > 0 ? '↑ 100%' : '0%';
    isVariancePositive = thisMonthSpent > 0 ? false : true;
  }

  // Dynamic Budget Projections (British English)
  const elapsedDays = now.getDate();
  const totalDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dailySpendVelocity = thisMonthSpent / Math.max(elapsedDays, 1);
  const projectedSpend = dailySpendVelocity * totalDays;
  const isBudgetExceeded = projectedSpend > settings.monthlyTargetBudget;
  const budgetDiff = Math.abs(projectedSpend - settings.monthlyTargetBudget);
  const dailyPace = settings.monthlyTargetBudget / Math.max(totalDays, 1);
  const projectedOverUnder = Math.abs(projectedSpend - settings.monthlyTargetBudget);

  let exhaustionDayStr = '';
  if (isBudgetExceeded && dailySpendVelocity > 0) {
    const exhaustionDay = Math.floor(settings.monthlyTargetBudget / dailySpendVelocity);
    if (exhaustionDay > 0 && exhaustionDay <= totalDays) {
      const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
      exhaustionDayStr = `${exhaustionDay} ${months[now.getMonth()]}`;
    }
  }

  // Calculate spending proportion per category
  const categorySpending: Record<string, number> = {};
  let totalPeriodExpenses = 0;

  filteredTransactions.forEach((tx) => {
    if (tx.type === 'expense' && tx.category !== 'ATM Withdrawal') {
      const amt = Number(tx.amount) || 0;
      totalPeriodExpenses += amt;
      
      if (tx.category === 'Split Bill' && tx.splits && tx.splits.length > 0) {
        tx.splits.forEach(s => {
          categorySpending[s.category] = (categorySpending[s.category] || 0) + (Number(s.amount) || 0);
        });
      } else {
        categorySpending[tx.category] = (categorySpending[tx.category] || 0) + amt;
      }
    }
  });

  const sortedCategorySpending = Object.entries(categorySpending)
    .map(([cat, amt]) => ({
      category: cat,
      amount: amt,
      percentage: totalPeriodExpenses > 0 ? (amt / totalPeriodExpenses) * 100 : 0
    }))
    .sort((a, b) => b.amount - a.amount);

  const CHART_PALETTE = [
    'bg-[#8f9e8b]',
    'bg-[#c06c53]',
    'bg-[#f5f5f7]',
    'bg-zinc-400',
    'bg-zinc-650',
    'bg-zinc-800',
    'bg-zinc-900',
  ];

  // Parse Recent Log within selected timeframe (British English)
  let recentLogText = 'None';
  if (filteredTransactions.length > 0) {
    const recentTx = filteredTransactions[0]; // first item is newest
    const amountVal = Number(recentTx.amount) || 0;
    const amtStr = amountVal.toLocaleString('en-IN', {
      maximumFractionDigits: amountVal % 1 !== 0 ? 2 : 0,
      minimumFractionDigits: amountVal % 1 !== 0 ? 2 : 0,
    });
    
    // Fall back to title case transaction type if note is blank
    const logName = recentTx.note && recentTx.note.trim()
      ? recentTx.note.trim()
      : (recentTx.type === 'expense' ? 'Expense' : recentTx.type === 'income' ? 'Income' : 'Transfer');

    recentLogText = `${logName} (₹${amtStr})`;
  }

  // Custom Spline SVG rendering
  const renderSplineGraph = () => {
    const points = burnRate.dailyCumulative || [];
    if (points.length === 0) return null;

    const width = 320;
    const height = 120;
    const padding = 10;
    const daysInMonth = points.length;

    const trailingDailyAverage = burnRate.dailyAverage3M || 0;
    const targetBudget = settings.monthlyTargetBudget;
    
    const maxVal = Math.max(
      targetBudget,
      trailingDailyAverage * daysInMonth,
      ...points.map((p: any) => p.spent || 0)
    ) * 1.1;

    const coords = points
      .filter((p: any) => p.spent !== null)
      .map((p: any) => {
        const x = padding + ((p.day - 1) / (daysInMonth - 1)) * (width - 2 * padding);
        const y = height - padding - (p.spent / maxVal) * (height - 2 * padding);
        return { x, y };
      });

    const trailingCoords = points.map((p: any) => {
      const x = padding + ((p.day - 1) / (daysInMonth - 1)) * (width - 2 * padding);
      const y = height - padding - ((trailingDailyAverage * p.day) / maxVal) * (height - 2 * padding);
      return { x, y };
    });

    let splinePath = '';
    if (coords.length > 0) {
      splinePath = `M ${coords[0].x} ${coords[0].y}`;
      for (let i = 0; i < coords.length - 1; i++) {
        const curr = coords[i];
        const next = coords[i + 1];
        const cpX = (curr.x + next.x) / 2;
        splinePath += ` Q ${curr.x} ${curr.y}, ${cpX} ${(curr.y + next.y) / 2}`;
      }
      if (coords.length > 1) {
        const last = coords[coords.length - 1];
        splinePath += ` L ${last.x} ${last.y}`;
      }
    }

    let trailingSplinePath = '';
    if (trailingCoords.length > 0) {
      trailingSplinePath = `M ${trailingCoords[0].x} ${trailingCoords[0].y}`;
      for (let i = 0; i < trailingCoords.length - 1; i++) {
        const curr = trailingCoords[i];
        const next = trailingCoords[i + 1];
        const cpX = (curr.x + next.x) / 2;
        trailingSplinePath += ` Q ${curr.x} ${curr.y}, ${cpX} ${(curr.y + next.y) / 2}`;
      }
      if (trailingCoords.length > 1) {
        const last = trailingCoords[trailingCoords.length - 1];
        trailingSplinePath += ` L ${last.x} ${last.y}`;
      }
    }

    const targetStartX = padding;
    const targetStartY = height - padding;
    const targetEndX = width - padding;
    const targetEndY = height - padding - (targetBudget / maxVal) * (height - 2 * padding);

    // Interactive hover handlers (British English)
    const handleInteraction = (clientX: number, rect: DOMRect) => {
      const relativeX = clientX - rect.left;
      const pct = Math.min(Math.max(relativeX / rect.width, 0), 1);
      const day = Math.min(
        Math.max(Math.round(pct * (daysInMonth - 1)) + 1, 1),
        daysInMonth
      );
      
      const point = points.find((p: any) => p.day === day);
      if (point && point.spent !== null) {
        setHoveredPoint(point);
        if (lastHoveredDayRef.current !== day) {
          triggerHaptic('tap');
          lastHoveredDayRef.current = day;
        }
      }
    };

    const handleMouseLeave = () => {
      setHoveredPoint(null);
      lastHoveredDayRef.current = null;
    };

    let hoveredX = 0;
    let hoveredY = 0;
    if (hoveredPoint) {
      hoveredX = padding + ((hoveredPoint.day - 1) / (daysInMonth - 1)) * (width - 2 * padding);
      hoveredY = height - padding - (hoveredPoint.spent / maxVal) * (height - 2 * padding);
    }

    return (
      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-32 overflow-visible select-none mt-4 touch-none cursor-crosshair"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            handleInteraction(e.clientX, rect);
          }}
          onTouchMove={(e) => {
            if (e.touches.length > 0) {
              const rect = e.currentTarget.getBoundingClientRect();
              handleInteraction(e.touches[0].clientX, rect);
            }
          }}
          onMouseLeave={handleMouseLeave}
          onTouchEnd={handleMouseLeave}
        >
          <line
            x1={targetStartX}
            y1={targetStartY}
            x2={targetEndX}
            y2={targetEndY}
            className="stroke-zinc-850"
            strokeWidth="1"
            strokeDasharray="4,4"
          />
          {trailingCoords.length > 1 && (
            <path
              d={trailingSplinePath}
              fill="none"
              className="stroke-zinc-700/60"
              strokeWidth="1"
              strokeDasharray="2,2"
              strokeLinecap="round"
            />
          )}
          {coords.length > 1 && (
            <path
              d={splinePath}
              fill="none"
              className="stroke-accent"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {coords.length > 0 && !hoveredPoint && (
            <circle
              cx={coords[coords.length - 1].x}
              cy={coords[coords.length - 1].y}
              r="3"
              className="fill-accent stroke-black"
              strokeWidth="1"
            />
          )}
          {hoveredPoint && (
            <>
              <line
                x1={hoveredX}
                y1={padding}
                x2={hoveredX}
                y2={height - padding}
                className="stroke-zinc-800/80"
                strokeWidth="0.75"
                strokeDasharray="2,2"
              />
              <circle
                cx={hoveredX}
                cy={hoveredY}
                r="4.5"
                className="fill-accent stroke-black"
                strokeWidth="1.5"
              />
            </>
          )}
        </svg>

        {hoveredPoint && (
          <div
            className="absolute pointer-events-none bg-zinc-950/95 border border-zinc-850 rounded-xl px-2.5 py-1.5 backdrop-blur-md text-[9px] font-bold tracking-wide uppercase transition-all duration-75 flex flex-col gap-0.5 z-20 shadow-xl"
            style={{
              left: `${(hoveredX / width) * 100}%`,
              top: `${(hoveredY / height) * 100 - 32}%`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            <span className="text-zinc-500 text-[8px] whitespace-nowrap">Day {hoveredPoint.day}</span>
            <span className="text-accent text-[10px] whitespace-nowrap">₹{hoveredPoint.spent.toLocaleString('en-IN')}</span>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="w-full flex flex-col relative space-y-6">
      
      {/* 1. Time Segmentation Toggle */}
      <div className="flex justify-center mt-1">
        <div className="inline-flex rounded-full bg-zinc-950 p-1 border border-zinc-900/60 w-full max-w-xs justify-between">
          {(['1W', '1M', '3M', 'YTD'] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => {
                triggerHaptic('tap');
                onTimeFilterChange(filter);
              }}
              className={`rounded-full px-4 py-1.5 text-[9px] font-bold tracking-widest uppercase transition-all duration-200 ${
                timeFilter === filter
                  ? 'bg-accent text-black'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      {/* 2. Real-time Balances */}
      <div className="space-y-4 pt-1">
        {/* Total Liquid Balance header */}
        <div className="flex justify-between items-baseline border-b border-zinc-900 pb-2">
          <span className="text-[9px] tracking-widest uppercase font-bold text-zinc-400">
            Total Liquid Balance
          </span>
          <div className="flex items-baseline">
            <span className="text-[10px] font-semibold text-zinc-600 mr-1">₹</span>
            <span className="text-lg font-bold text-accent tracking-tight">
              {formatCurrency(balances.bank + balances.cash)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div>
            <span className="text-[9px] tracking-widest uppercase font-semibold text-zinc-500">
              BANK / UPI FUNDS
            </span>
            <div className="flex items-baseline mt-1">
              <span className="text-xs font-light text-zinc-600 mr-1">₹</span>
              <span className="text-2xl font-extrabold text-white tracking-tight">
                {formatCurrency(balances.bank)}
              </span>
            </div>
          </div>

          <div>
            <span className="text-[9px] tracking-widest uppercase font-semibold text-zinc-500">
              CASH FUNDS
            </span>
            <div className="flex items-baseline mt-1">
              <span className="text-xs font-light text-zinc-600 mr-1">₹</span>
              <span className="text-2xl font-extrabold text-zinc-300 tracking-tight">
                {formatCurrency(balances.cash)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Burn Rate Spline Graph */}
      <div className="border border-zinc-900 rounded-2xl p-5 bg-zinc-950/20 backdrop-blur-sm">
        <div className="flex justify-between items-start">
          <div>
            <span className="text-[10px] tracking-widest uppercase font-semibold text-zinc-500">
              BURN RATE TRAJECTORY
            </span>
            <div className="text-xs text-zinc-400 mt-1 uppercase font-semibold tracking-wide">
              ₹{formatCurrency(thisMonthSpent)} spent of ₹{formatCurrency(settings.monthlyTargetBudget)} budget
            </div>
          </div>
          
          <div className="flex flex-col items-end">
            <span className="text-[10px] tracking-widest uppercase font-semibold text-zinc-500">
              VARIANCE
            </span>
            <span className={`text-[10px] font-extrabold tracking-wider mt-1 uppercase ${
              isVariancePositive ? 'text-accent' : 'text-accent-terracotta'
            }`}>
              {momVarianceText}
            </span>
          </div>
        </div>

        {renderSplineGraph()}

        {/* Dynamic Budget Projection (British English) */}
        <div className="mt-3 pt-3 border-t border-zinc-900 flex justify-between items-center text-[9px] uppercase tracking-wider font-semibold">
          {isBudgetExceeded ? (
            <span className="text-[#c06c53] font-bold animate-pulse">
              Projected Exhaustion: {exhaustionDayStr || 'End of Month'} (Over budget by ₹{formatCurrency(budgetDiff)})
            </span>
          ) : (
            <span className="text-[#8f9e8b] font-bold">
              On Track: Projected spent ₹{formatCurrency(projectedSpend)} (Within budget)
            </span>
          )}
        </div>
      </div>

      {/* 3.5. Trajectory Insights & Recommendations */}
      <div className="border border-zinc-900 rounded-2xl p-5 bg-zinc-950/20 backdrop-blur-sm space-y-4">
        <div className="flex justify-between items-center">
          <span className="text-[10px] tracking-widest uppercase font-semibold text-zinc-500">
            TRAJECTORY INSIGHTS
          </span>
          <div className="flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${dailySpendVelocity > dailyPace ? 'bg-[#c06c53]' : 'bg-[#8f9e8b]'} animate-pulse`} />
            <span className={`text-[8px] font-extrabold tracking-wider uppercase ${dailySpendVelocity > dailyPace ? 'text-[#c06c53]' : 'text-[#8f9e8b]'}`}>
              {dailySpendVelocity > dailyPace ? 'EXCEEDING PACE' : 'ON TARGET'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 pt-1">
          <div className="flex flex-col gap-0.5">
            <span className="text-[8px] font-bold text-zinc-500 uppercase tracking-widest">
              TARGET PACE
            </span>
            <span className="font-mono text-xs font-bold text-zinc-300">
              ₹{formatCurrency(dailyPace)}/d
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[8px] font-bold text-zinc-500 uppercase tracking-widest">
              ACTUAL AVG
            </span>
            <span className="font-mono text-xs font-bold text-zinc-300">
              ₹{formatCurrency(dailySpendVelocity)}/d
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[8px] font-bold text-zinc-500 uppercase tracking-widest">
              PROJECTED END
            </span>
            <span className="font-mono text-xs font-bold text-zinc-300">
              ₹{formatCurrency(projectedSpend)}
            </span>
          </div>
        </div>

        <div className="h-px bg-zinc-900" />

        <div className="space-y-1">
          <p className="text-[10px] leading-relaxed font-medium text-zinc-300">
            {dailySpendVelocity > dailyPace 
              ? `Your current average velocity is ₹${formatCurrency(dailySpendVelocity)}/day, exceeding the target pace of ₹${formatCurrency(dailyPace)}/day. You are projected to finish the month over budget by ₹${formatCurrency(projectedOverUnder)}.`
              : `Outstanding budget control! Your average daily spend is ₹${formatCurrency(dailySpendVelocity)}/day, keeping you well under the target pace of ₹${formatCurrency(dailyPace)}/day. You are projected to finish ₹${formatCurrency(projectedOverUnder)} under budget.`
            }
          </p>
          <p className="text-[8px] font-bold tracking-wide uppercase text-zinc-500">
            {dailySpendVelocity > dailyPace
              ? 'Recommendation: Review dining, leisure, or flexible expenses to restore balance.'
              : 'Recommendation: Maintain current pace. Your savings buffer remains secure.'
            }
          </p>
        </div>
      </div>

      {/* 4. Horizontal TreeMap Bar Chart & Recent highlight */}
      <div className="border border-zinc-900 rounded-2xl p-5 bg-zinc-950/20 backdrop-blur-sm space-y-5">
        <div className="flex justify-between items-baseline">
          <span className="text-[10px] tracking-widest uppercase font-semibold text-zinc-500">
            ANALYSIS ({timeFilter})
          </span>
          
          {/* Recent Log Highlight (Replaces Top Merchant) */}
          <span className="text-[9px] font-bold text-zinc-400 tracking-wide bg-zinc-900 border border-zinc-850 px-2 py-0.5 rounded max-w-[200px] truncate">
            Recent: {recentLogText}
          </span>
        </div>

        {/* Stacked Proportional Bar Chart */}
        <div>
          <span className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-2">
            EXPENDITURE PROPORTIONS
          </span>
          
          {sortedCategorySpending.length === 0 ? (
            <div className="h-6 bg-zinc-900 rounded-full flex items-center justify-center">
              <span className="text-[8px] font-bold tracking-wider text-zinc-600 uppercase">
                No expenditure recorded for this timeframe
              </span>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="w-full h-4 rounded-full overflow-hidden flex bg-zinc-900 cursor-pointer">
                {sortedCategorySpending.map((cat, idx) => {
                  const colorClass = CHART_PALETTE[idx % CHART_PALETTE.length];
                  return (
                    <div
                      key={cat.category}
                      style={{ width: `${cat.percentage}%` }}
                      className={`h-full ${colorClass} transition-all duration-300 hover:opacity-80 active:opacity-60`}
                      title={`${cat.category}: ${cat.percentage.toFixed(1)}%`}
                      onClick={() => {
                        triggerHaptic('tap');
                        setSelectedDrillDownCategory(cat.category);
                        setShowDrillDownSheet(true);
                      }}
                    />
                  );
                })}
              </div>

              <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                {sortedCategorySpending.map((cat, idx) => {
                  const colorClass = CHART_PALETTE[idx % CHART_PALETTE.length];
                  return (
                    <div 
                      key={cat.category} 
                      onClick={() => {
                        triggerHaptic('tap');
                        setSelectedDrillDownCategory(cat.category);
                        setShowDrillDownSheet(true);
                      }}
                      className="flex justify-between items-center text-[10px] py-1.5 px-2 -mx-2 rounded-lg hover:bg-zinc-900/40 active:bg-zinc-900/60 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <div className={`w-2.5 h-2.5 rounded-full ${colorClass}`} />
                        <span className="font-semibold text-zinc-300 uppercase tracking-wide">
                          {cat.category}
                        </span>
                      </div>
                      <div className="text-right flex gap-3 font-semibold font-mono">
                        <span className="text-zinc-500">{cat.percentage.toFixed(0)}%</span>
                        <span className="text-zinc-200">₹{formatCurrency(cat.amount)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 5. Transaction Ledger list */}
      <div className="space-y-4 pt-1">
        <h4 className="text-[10px] tracking-widest uppercase font-semibold text-zinc-500">
          LEDGER ({timeFilter})
        </h4>

        {/* Deep Search Input */}
        <div className="relative">
          <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
            <Search className="w-3.5 h-3.5 text-zinc-500" strokeWidth={1.5} />
          </span>
          <input
            type="text"
            placeholder="Search by note, category, or amount..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-10 py-2.5 bg-white/5 backdrop-blur-md rounded-xl text-xs text-[#f5f5f7] placeholder-zinc-500 border border-zinc-900/40 focus:border-zinc-800 focus:outline-none transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-zinc-500 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {filteredTransactions.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-zinc-900 rounded-2xl">
            <span className="text-xs text-zinc-600 uppercase tracking-wider block">
              No transactions in this timeframe
            </span>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(groupedTransactions).map(([date, txs]) => {
              const dayExpensesTotal = txs.reduce((sum, tx) => {
                if (tx.type === 'expense' && tx.category !== 'ATM Withdrawal') {
                  return sum + (Number(tx.amount) || 0);
                }
                return sum;
              }, 0);

              return (
                <div key={date} className="space-y-3">
                  <div className="flex justify-between items-center border-b border-zinc-950 pb-1">
                    <span className="text-[9px] tracking-wider font-bold text-zinc-500 uppercase">
                      {date}
                    </span>
                    {dayExpensesTotal > 0 && (
                      <span className="text-[9px] font-semibold text-zinc-400 font-mono" title="Daily expense total">
                        ₹{dayExpensesTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                      </span>
                    )}
                  </div>

                <div className="space-y-2">
                  {txs.map((tx) => (
                    <div 
                      key={tx._id} 
                      onClick={() => handleOpenEdit(tx)}
                      className="flex justify-between items-start py-2 px-3 -mx-3 rounded-xl hover:bg-zinc-900/30 active:bg-zinc-900/50 cursor-pointer transition-colors duration-150"
                    >
                      <div className="flex-1 pr-4">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-zinc-200">
                            {tx.category}
                          </span>
                          {tx.isRecurring && (
                            <span className="text-[8px] bg-zinc-900 border border-zinc-850 px-1 py-0.2 rounded text-zinc-500 font-semibold tracking-wide">
                              AUTO
                            </span>
                          )}
                        </div>
                        {tx.note && (
                          <span className="text-[10px] text-zinc-500 font-light block mt-0.5">
                            {tx.note}
                          </span>
                        )}
                        {tx.splits && tx.splits.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-1">
                            {tx.splits.map((s, sIdx) => (
                              <span
                                key={sIdx}
                                className="text-[8px] bg-zinc-950 border border-zinc-900/50 text-zinc-500 px-1 py-0.2 rounded font-medium"
                              >
                                {s.category} (₹{s.amount.toFixed(0)})
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="text-right">
                        <span
                          className={`text-xs font-extrabold font-mono ${
                            tx.type === 'income'
                              ? 'text-accent'
                              : tx.type === 'transfer'
                              ? 'text-zinc-500'
                              : 'text-zinc-300'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : tx.type === 'transfer' ? '⇄' : '-'} ₹
                          {(() => {
                            const amountVal = Number(tx.amount) || 0;
                            return amountVal.toLocaleString('en-IN', {
                              minimumFractionDigits: amountVal % 1 !== 0 ? 2 : 0,
                              maximumFractionDigits: 2,
                            });
                          })()}
                        </span>
                        <span className="text-[8px] text-zinc-600 block mt-0.5 font-bold tracking-widest uppercase">
                          {tx.paymentMethod}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )})}
          </div>
        )}
      </div>

      {/* Backdrop overlay for Edit sheet */}
      {showEditSheet && editingTransaction && !isEditSplitMode && (
        <div
          onClick={() => {
            triggerHaptic('tap');
            setShowEditSheet(false);
            setEditingTransaction(null);
          }}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30"
        />
      )}

      {/* Details & Edit Bottom Sheet Drawer */}
      <div
        className={`fixed inset-x-0 bottom-0 z-40 bg-zinc-950/90 backdrop-blur-2xl border-t border-zinc-900 rounded-t-[32px] p-6 max-h-[85vh] flex flex-col transition-transform duration-500 ease-out transform ${
          showEditSheet && editingTransaction && !isEditSplitMode ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="w-12 h-1 bg-zinc-800 rounded-full mx-auto mb-6" />

        <div className="flex justify-between items-center mb-6">
          <h3 className="text-[10px] font-bold tracking-widest text-zinc-500 uppercase">
            EDIT TRANSACTION LOG
          </h3>
          
          <button
            onClick={() => {
              triggerHaptic('tap');
              setShowEditSheet(false);
              setEditingTransaction(null);
            }}
            className="p-1.5 rounded-full border border-zinc-850 text-zinc-500 active:bg-zinc-900 active:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain pb-24 pr-1 space-y-6" style={{ WebkitOverflowScrolling: 'touch' }}>
          {/* Edit Form */}
          <div className="space-y-4 mb-6">
          <div>
            <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1">
              AMOUNT (₹)
            </label>
            <input
              type="number"
              inputMode="decimal"
              value={editAmount}
              onChange={(e) => setEditAmount(e.target.value)}
              className="w-full bg-zinc-900/60 border border-zinc-900 focus:border-zinc-500 rounded-xl px-4 h-11 py-0 text-sm font-semibold text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1">
              NOTE / DESCRIPTION
            </label>
            <input
              type="text"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              className="w-full bg-zinc-900/60 border border-zinc-900 focus:border-zinc-500 rounded-xl px-4 h-11 py-0 text-sm text-white focus:outline-none"
            />
          </div>

          <div>
            <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1">
              DATE
            </label>
            <input
              type="date"
              value={editDate}
              onChange={(e) => setEditDate(e.target.value)}
              className="w-full bg-zinc-900/60 border border-zinc-900 focus:border-zinc-500 rounded-xl px-4 h-11 py-0 text-sm font-semibold text-white focus:outline-none"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block">
                CATEGORY
              </label>
              
              <button
                onClick={enterEditSplitMode}
                className={`text-[8px] px-2 py-0.5 rounded border border-zinc-800 text-zinc-400 active:bg-zinc-900 transition-colors ${
                  editSplits.length > 0 ? 'border-accent text-accent bg-accent/5' : ''
                }`}
              >
                {editSplits.length > 0 ? 'SPLIT ✓' : 'CONFIGURE SPLIT'}
              </button>
            </div>

            {editSplits.length > 0 ? (
              <div className="p-3 bg-zinc-900/30 border border-zinc-900 rounded-xl flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                {editSplits.map((s, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-850 text-[9px] text-zinc-300"
                  >
                    {s.category}: ₹{s.amount.toFixed(0)}
                  </span>
                ))}
                <button
                  onClick={() => {
                    triggerHaptic('tap');
                    setEditSplits([]);
                  }}
                  className="text-[8px] text-zinc-500 uppercase font-bold self-center ml-1 underline"
                >
                  Clear Split
                </button>
              </div>
            ) : (
              <select
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
                className="w-full bg-zinc-900/60 border border-zinc-900 focus:border-zinc-500 rounded-xl px-4 h-11 py-0 text-sm font-semibold text-white focus:outline-none premium-select"
              >
                {(activeCategories.length > 0 ? activeCategories : CATEGORIES).map((cat) => (
                  <option key={cat} value={cat} className="bg-zinc-950 text-white font-medium">
                    {cat}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="text-[8px] font-bold tracking-widest text-zinc-500 uppercase block mb-1">
              PAYMENT METHOD
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  setEditPaymentMethod('UPI');
                }}
                className={`py-2 rounded-xl border text-[10px] tracking-widest font-bold uppercase transition-all duration-200 ${
                  editPaymentMethod === 'UPI'
                    ? 'border-accent text-accent bg-accent/5'
                    : 'border-zinc-900 text-zinc-500 active:border-zinc-800'
                }`}
              >
                UPI
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap');
                  setEditPaymentMethod('Cash');
                }}
                className={`py-2 rounded-xl border text-[10px] tracking-widest font-bold uppercase transition-all duration-200 ${
                  editPaymentMethod === 'Cash'
                    ? 'border-accent text-accent bg-accent/5'
                    : 'border-zinc-900 text-zinc-500 active:border-zinc-800'
                }`}
              >
                CASH
              </button>
            </div>
          </div>
        </div>

        {/* Action Buttons Panel */}
        <div className="grid grid-cols-5 gap-3 mt-4">
          <button
            onClick={handleDeleteTransaction}
            className="col-span-2 py-3 rounded-2xl bg-zinc-900/40 border border-accent-terracotta/30 text-accent-terracotta hover:bg-accent-terracotta/5 hover:border-accent-terracotta/60 active:scale-95 transition-all flex items-center justify-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="text-[9px] uppercase tracking-widest font-extrabold">DELETE</span>
          </button>

          <button
            onClick={handleSaveChanges}
            className="col-span-3 py-3 rounded-2xl bg-accent text-black font-extrabold active:scale-95 transition-all flex items-center justify-center gap-1.5 hover:bg-accent-hover"
          >
            <Check className="w-3.5 h-3.5 font-extrabold" />
            <span className="text-[9px] uppercase tracking-widest font-extrabold">SAVE CHANGES</span>
          </button>
        </div>
        </div>
      </div>

      {/* Backdrop overlay for Splits edit sheet */}
      {isEditSplitMode && (
        <div
          onClick={() => {
            triggerHaptic('tap');
            setIsEditSplitMode(false);
          }}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-45"
        />
      )}

      {/* Splits edit config overlay */}
      <div
        className={`fixed inset-x-0 bottom-0 z-50 bg-zinc-950/95 backdrop-blur-2xl border-t border-zinc-900 rounded-t-[32px] p-6 max-h-[85vh] flex flex-col transition-transform duration-500 ease-out transform ${
          isEditSplitMode ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="w-12 h-1 bg-zinc-800 rounded-full mx-auto mb-6" />

        <div className="flex justify-between items-center mb-6">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-white">
              CONFIGURE EDIT SPLITS
            </h3>
            <p className="text-[9px] text-zinc-500 uppercase tracking-widest mt-0.5 font-bold">
              Allocate ₹{parseFloat(editAmount || '0').toFixed(2)}
            </p>
          </div>
          <button
            onClick={() => {
              triggerHaptic('tap');
              setIsEditSplitMode(false);
            }}
            className="p-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 active:bg-zinc-850"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain pb-24 pr-1 space-y-6" style={{ WebkitOverflowScrolling: 'touch' }}>
          <div className="space-y-3.5">
            {activeCategories.filter(c => c !== 'ATM Withdrawal').map((cat) => (
              <div key={cat} className="flex justify-between items-center bg-zinc-900/30 p-3 rounded-xl border border-zinc-900/60">
                <span className="text-xs font-bold text-zinc-300">{cat}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-zinc-650">₹</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={editSplitAmounts[cat] || ''}
                    onChange={(e) => {
                      setEditSplitAmounts({
                        ...editSplitAmounts,
                        [cat]: e.target.value,
                      });
                    }}
                    className="w-24 bg-transparent border-b border-zinc-800 focus:border-zinc-500 text-right text-xs py-1 text-zinc-100 placeholder-zinc-800 focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>

          {(() => {
            const total = parseFloat(editAmount || '0') || 0;
            const allocatedSum = Object.values(editSplitAmounts).reduce(
              (sum, val) => sum + (parseFloat(val) || 0),
              0
            );
            const remaining = total - allocatedSum;
            const isValid = Math.abs(remaining) < 0.05;

            return (
              <div className="space-y-4">
                <div className="flex justify-between items-center px-2">
                  <span className="text-[9px] text-zinc-500 uppercase tracking-widest font-bold">
                    {isValid ? 'ALL ALLOCATED' : remaining > 0 ? 'REMAINING' : 'OVER ALLOCATED'}
                  </span>
                  <span
                    className={`text-xs font-extrabold ${
                      isValid
                        ? 'text-accent'
                        : remaining > 0
                        ? 'text-zinc-400'
                        : 'text-accent-terracotta'
                    }`}
                  >
                    ₹{Math.abs(remaining).toFixed(2)}
                  </span>
                </div>

                <button
                  onClick={saveEditSplits}
                  className={`w-full py-3.5 rounded-2xl flex items-center justify-center gap-1.5 transition-all ${
                    isValid
                      ? 'bg-accent text-black font-bold hover:bg-accent-hover active:scale-95'
                      : 'bg-zinc-900 text-zinc-600 border border-zinc-850 cursor-not-allowed'
                  }`}
                  disabled={!isValid}
                >
                  <Check className="w-4 h-4 font-bold" />
                  <span className="text-[10px] uppercase tracking-widest font-extrabold">SAVE EDIT SPLIT</span>
                </button>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Backdrop overlay for Category Drilldown sheet */}
      {showDrillDownSheet && selectedDrillDownCategory && (
        <div
          onClick={() => {
            triggerHaptic('tap');
            setShowDrillDownSheet(false);
            setSelectedDrillDownCategory(null);
          }}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-30"
        />
      )}

      {/* Category Drill-down Bottom Sheet Drawer */}
      <div
        className={`fixed inset-x-0 bottom-0 z-40 bg-zinc-950/95 backdrop-blur-2xl border-t border-zinc-900 rounded-t-[32px] p-6 max-h-[85vh] flex flex-col transition-transform duration-500 ease-out transform ${
          showDrillDownSheet && selectedDrillDownCategory ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="w-12 h-1 bg-zinc-800 rounded-full mx-auto mb-6" />

        <div className="flex justify-between items-center mb-6">
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-bold tracking-widest text-zinc-500 uppercase">
              CATEGORY DETAILS
            </span>
            <h3 className="text-sm font-bold text-zinc-200 uppercase tracking-wide">
              {selectedDrillDownCategory}
            </h3>
          </div>
          
          <button
            onClick={() => {
              triggerHaptic('tap');
              setShowDrillDownSheet(false);
              setSelectedDrillDownCategory(null);
            }}
            className="p-1.5 rounded-full border border-zinc-850 text-zinc-500 active:bg-zinc-900 active:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Scrollable transactions list */}
        <div 
          className="flex-1 overflow-y-auto overscroll-contain space-y-6 pr-1 pb-24"
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          {Object.keys(getDrillDownGroupedTransactions()).length === 0 ? (
            <div className="text-center py-12 border border-dashed border-zinc-900 rounded-2xl">
              <span className="text-xs text-zinc-650 uppercase tracking-wider block">
                No transactions in this category
              </span>
            </div>
          ) : (
            Object.entries(getDrillDownGroupedTransactions()).map(([date, txs]) => {
              const categoryTotal = txs.reduce((sum, tx) => {
                if (tx.category === selectedDrillDownCategory) {
                  return sum + (Number(tx.amount) || 0);
                } else if (tx.splits && tx.splits.length > 0) {
                  const matchingSplit = tx.splits.find(s => s.category === selectedDrillDownCategory);
                  if (matchingSplit) {
                    return sum + (Number(matchingSplit.amount) || 0);
                  }
                }
                return sum;
              }, 0);

              return (
                <div key={date} className="space-y-3">
                  <div className="flex justify-between items-center border-b border-zinc-950 pb-1">
                    <span className="text-[9px] tracking-wider font-bold text-zinc-500 uppercase">
                      {date}
                    </span>
                    <span className="text-[9px] font-semibold text-zinc-400 font-mono" title="Daily category total">
                      ₹{categoryTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {txs.map((tx) => {
                      // Calculate the specific amount for this category (handles split bills)
                      let specificAmount = tx.amount;
                      if (tx.category !== selectedDrillDownCategory && tx.splits && tx.splits.length > 0) {
                        const matchingSplit = tx.splits.find(s => s.category === selectedDrillDownCategory);
                        if (matchingSplit) {
                          specificAmount = matchingSplit.amount;
                        }
                      }

                      return (
                        <div 
                          key={tx._id} 
                          onClick={() => {
                            triggerHaptic('tap');
                            setShowDrillDownSheet(false);
                            // Set editing transaction after a tiny timeout to allow animation
                            setTimeout(() => {
                              handleOpenEdit(tx);
                            }, 300);
                          }}
                          className="flex justify-between items-start py-2 px-3 -mx-3 rounded-xl hover:bg-zinc-900/30 active:bg-zinc-900/50 cursor-pointer transition-colors duration-150"
                        >
                          <div className="flex-1 pr-4">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-zinc-200">
                                {tx.category === 'Split Bill' ? 'Split Bill' : (tx.note || 'No description')}
                              </span>
                              {tx.category === 'Split Bill' && (
                                <span className="text-[8px] bg-zinc-900 border border-zinc-850 px-1 py-0.2 rounded text-zinc-500 font-semibold tracking-wide uppercase">
                                  SPLIT
                                </span>
                              )}
                              {tx.isRecurring && (
                                <span className="text-[8px] bg-zinc-900 border border-zinc-850 px-1 py-0.2 rounded text-zinc-500 font-semibold tracking-wide">
                                  AUTO
                                </span>
                              )}
                            </div>
                            {tx.category === 'Split Bill' && tx.note && (
                              <span className="text-[10px] text-zinc-500 font-light block mt-0.5">
                                {tx.note}
                              </span>
                            )}
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[8px] font-bold text-zinc-500 font-mono">
                                {tx.paymentMethod}
                              </span>
                              {tx.category === 'Split Bill' && (
                                <span className="text-[8px] text-zinc-655 font-semibold">
                                  Category allocation: {selectedDrillDownCategory}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-right flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-zinc-100">
                              ₹{specificAmount.toLocaleString('en-IN')}
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
