'use client';

import React, { useState, useEffect } from 'react';
import { triggerHaptic } from '@/lib/haptics';
import { Plus, X, Check, Landmark, DollarSign, ChevronRight } from 'lucide-react';

interface ISplit {
  category: string;
  amount: number;
}

interface QuickCaptureProps {
  onTransactionLogged: () => void;
}

const getRelativeDate = (dateStr: string) => {
  const date = new Date(dateStr);
  const now = new Date();
  const diffTime = Math.abs(now.getTime() - date.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  if (diffDays <= 1) return 'today';
  if (diffDays === 2) return 'yesterday';
  if (diffDays <= 7) return `${diffDays - 1}d ago`;
  if (diffDays <= 30) return `${Math.floor((diffDays - 1) / 7)}w ago`;
  return `${Math.floor((diffDays - 1) / 30)}m ago`;
};

const PREDICTIVE_MAP: Record<string, string> = {
  mcdonald: 'Cafes & Takeaways',
  mcdonalds: 'Cafes & Takeaways',
  burger: 'Cafes & Takeaways',
  pizza: 'Cafes & Takeaways',
  starbucks: 'Cafes & Takeaways',
  coffee: 'Cafes & Takeaways',
  dinner: 'Cafes & Takeaways',
  lunch: 'Cafes & Takeaways',
  swiggy: 'Cafes & Takeaways',
  zomato: 'Cafes & Takeaways',
  cafe: 'Cafes & Takeaways',
  tea: 'Cafes & Takeaways',
  restaurant: 'Cafes & Takeaways',
  dessert: 'Cafes & Takeaways',
  coke: 'Cafes & Takeaways',
  food: 'Cafes & Takeaways',
  kfc: 'Cafes & Takeaways',
  subway: 'Cafes & Takeaways',
  domino: 'Cafes & Takeaways',
  dominos: 'Cafes & Takeaways',
  cafeteria: 'Cafes & Takeaways',
  bakery: 'Cafes & Takeaways',
  'street food': 'Cafes & Takeaways',
  snacks: 'Cafes & Takeaways',
  chai: 'Cafes & Takeaways',
  boba: 'Cafes & Takeaways',
  bar: 'Cafes & Takeaways',
  pub: 'Cafes & Takeaways',
  breakfast: 'Cafes & Takeaways',
  
  grocery: 'Groceries',
  groceries: 'Groceries',
  milk: 'Groceries',
  egg: 'Groceries',
  eggs: 'Groceries',
  bread: 'Groceries',
  buttermilk: 'Groceries',
  curd: 'Groceries',
  'ice cream': 'Groceries',
  icecream: 'Groceries',
  butter: 'Groceries',
  cheese: 'Groceries',
  vegetable: 'Groceries',
  vegetables: 'Groceries',
  fruit: 'Groceries',
  fruits: 'Groceries',
  supermarket: 'Groceries',
  provisions: 'Groceries',
  market: 'Groceries',
  'vegetable shop': 'Groceries',
  'grocery shop': 'Groceries',
  soda: 'Groceries',
  cookie: 'Groceries',
  cookies: 'Groceries',
  chocolate: 'Groceries',
  chocolates: 'Groceries',
  biscuit: 'Groceries',
  biscuits: 'Groceries',
  yogurt: 'Groceries',
  flour: 'Groceries',
  rice: 'Groceries',
  oil: 'Groceries',
  sugar: 'Groceries',
  salt: 'Groceries',
  spices: 'Groceries',
  dal: 'Groceries',
  paneer: 'Groceries',
  meat: 'Groceries',
  chicken: 'Groceries',
  fish: 'Groceries',
  
  uber: 'Transport',
  ola: 'Transport',
  train: 'Transport',
  metro: 'Transport',
  cab: 'Transport',
  commute: 'Transport',
  petrol: 'Transport',
  fuel: 'Transport',
  fare: 'Transport',
  taxi: 'Transport',
  bus: 'Transport',
  auto: 'Transport',
  rickshaw: 'Transport',
  flight: 'Transport',
  parking: 'Transport',
  toll: 'Transport',
  
  netflix: 'Leisure & Entertainment',
  spotify: 'Leisure & Entertainment',
  movie: 'Leisure & Entertainment',
  cinema: 'Leisure & Entertainment',
  game: 'Leisure & Entertainment',
  ticket: 'Leisure & Entertainment',
  show: 'Leisure & Entertainment',
  concert: 'Leisure & Entertainment',
  'youtube premium': 'Leisure & Entertainment',
  hulu: 'Leisure & Entertainment',
  disney: 'Leisure & Entertainment',
  theatre: 'Leisure & Entertainment',
  bowling: 'Leisure & Entertainment',
  arcade: 'Leisure & Entertainment',
  clubbing: 'Leisure & Entertainment',
  'amusement park': 'Leisure & Entertainment',
  
  airtel: 'Utilities & Bills',
  jio: 'Utilities & Bills',
  rent: 'Utilities & Bills',
  electricity: 'Utilities & Bills',
  water: 'Utilities & Bills',
  bill: 'Utilities & Bills',
  wifi: 'Utilities & Bills',
  broadband: 'Utilities & Bills',
  gas: 'Utilities & Bills',
  'mobile recharge': 'Utilities & Bills',
  recharge: 'Utilities & Bills',
  postpaid: 'Utilities & Bills',
  prepaid: 'Utilities & Bills',
  dth: 'Utilities & Bills',
  insurance: 'Utilities & Bills',
  tax: 'Utilities & Bills',
  
  amazon: 'Shopping & Subscriptions',
  flipkart: 'Shopping & Subscriptions',
  shopping: 'Shopping & Subscriptions',
  myntra: 'Shopping & Subscriptions',
  zara: 'Shopping & Subscriptions',
  clothes: 'Shopping & Subscriptions',
  shoes: 'Shopping & Subscriptions',
  watch: 'Shopping & Subscriptions',
  't-shirt': 'Shopping & Subscriptions',
  jeans: 'Shopping & Subscriptions',
  'h&m': 'Shopping & Subscriptions',
  mall: 'Shopping & Subscriptions',
  electronics: 'Shopping & Subscriptions',
  gadget: 'Shopping & Subscriptions',
  iphone: 'Shopping & Subscriptions',
  accessory: 'Shopping & Subscriptions',
  gift: 'Shopping & Subscriptions',
  gifts: 'Shopping & Subscriptions',
  book: 'Shopping & Subscriptions',
  books: 'Shopping & Subscriptions',
  
  gym: 'Health & Fitness',
  fitness: 'Health & Fitness',
  health: 'Health & Fitness',
  doctor: 'Health & Fitness',
  medicine: 'Health & Fitness',
  pharmacy: 'Health & Fitness',
  protein: 'Health & Fitness',
  hospital: 'Health & Fitness',
  dentist: 'Health & Fitness',
  clinic: 'Health & Fitness',
  consultation: 'Health & Fitness',
  therapy: 'Health & Fitness',
  supplements: 'Health & Fitness',
  
  atm: 'ATM Withdrawal',
  cash: 'ATM Withdrawal',
  withdrawal: 'ATM Withdrawal',
};

const FALLBACK_CATEGORIES = [
  'Groceries',
  'Cafes & Takeaways',
  'Transport',
  'Leisure & Entertainment',
  'Utilities & Bills',
  'Shopping & Subscriptions',
  'Health & Fitness',
  'ATM Withdrawal',
  'Other',
];

export default function QuickCapture({ onTransactionLogged }: QuickCaptureProps) {
  const [amount, setAmount] = useState<string>('0');
  const [note, setNote] = useState<string>('');
  const [categories, setCategories] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('Other');
  const [isAutoSelected, setIsAutoSelected] = useState<boolean>(false);
  const [isManuallySelected, setIsManuallySelected] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [showCategorisationSheet, setShowCategorisationSheet] = useState<boolean>(false);
  const [transactionDate, setTransactionDate] = useState<string | null>(null);
  const [pastTransactions, setPastTransactions] = useState<any[]>([]);
  const [suggestedTxs, setSuggestedTxs] = useState<any[]>([]);
  
  // Split transaction states
  const [isSplitMode, setIsSplitMode] = useState<boolean>(false);
  const [splits, setSplits] = useState<ISplit[]>([]);
  const [splitAmounts, setSplitAmounts] = useState<Record<string, string>>({});

  // Run Natural Language Parsing (NLP) on note text
  const runNLP = () => {
    if (!note.trim()) {
      setTransactionDate(null);
      return;
    }

    const text = note.trim();

    // 1. Amount Extraction (only if amount is currently '0')
    if (parseFloat(amount) === 0) {
      const amountRegex = /(?:^|\s)(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d{1,2})?)(?:\s*(?:rs|rupees|inr|bucks))?(?:\s|$)/i;
      const match = text.match(amountRegex);
      if (match && match[1]) {
        setAmount(match[1]);
      }
    }

    // 2. Date Extraction (check for 'yesterday')
    if (text.toLowerCase().includes('yesterday')) {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      setTransactionDate(d.toISOString());
    } else {
      setTransactionDate(null);
    }
  };

  // Install physical keyboard event listeners
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore keystrokes if typing inside the note input box itself,
      // except for Enter which runs NLP and blurs focus.
      if (document.activeElement?.tagName === 'INPUT') {
        if (e.key === 'Enter') {
          e.preventDefault();
          runNLP();
          (document.activeElement as HTMLInputElement).blur();
        }
        return;
      }

      const key = e.key;

      if (key >= '0' && key <= '9') {
        handleKeyPress(key);
      } else if (key === '.') {
        handleKeyPress('.');
      } else if (key === 'Backspace') {
        handleKeyPress('⌫');
      } else if (key === 'Escape') {
        setAmount('0');
        setShowCategorisationSheet(false);
        setTransactionDate(null);
      } else if (key === 'Enter') {
        e.preventDefault();
        if (parseFloat(amount) > 0) {
          triggerHaptic('tap');
          setShowCategorisationSheet(true);
        }
      } else if (showCategorisationSheet && !isSplitMode) {
        if (key.toLowerCase() === 'u') {
          handleLogTransaction('UPI');
        } else if (key.toLowerCase() === 'c') {
          handleLogTransaction('Cash');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [amount, showCategorisationSheet, isSplitMode, note, selectedCategory, categories]);

  // Fetch active categories from database on load/mount
  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/categories');
      const json = await res.json();
      if (json.success && json.data) {
        const names = json.data.map((c: any) => c.name);
        setCategories(names);
        if (names.length > 0) {
          setSelectedCategory(names.includes('Other') ? 'Other' : names[0]);
        }
      } else {
        setCategories(FALLBACK_CATEGORIES);
      }
    } catch (err) {
      console.error('Error fetching categories in QuickCapture:', err);
      setCategories(FALLBACK_CATEGORIES);
    }
  };

  // Fetch recent transaction logs for suggestive auto-filling
  const fetchPastTransactions = async () => {
    try {
      const res = await fetch('/api/transactions');
      const json = await res.json();
      if (json.success && json.data?.transactions) {
        setPastTransactions(json.data.transactions);
      }
    } catch (err) {
      console.error('Error fetching transaction history in QuickCapture:', err);
    }
  };

  useEffect(() => {
    fetchCategories();
    fetchPastTransactions();
  }, [showCategorisationSheet]);

  // Autocomplete Suggestion Logic based on past records
  useEffect(() => {
    const query = note.toLowerCase().trim();
    if (query.length >= 2) {
      // Find matching transactions in history, grouped by note to find unique entries
      const matches: any[] = [];
      const seenNotes = new Set<string>();

      for (const tx of pastTransactions) {
        if (tx.note && tx.note.toLowerCase().includes(query)) {
          const normNote = tx.note.toLowerCase().trim();
          if (!seenNotes.has(normNote)) {
            seenNotes.add(normNote);
            matches.push(tx);
            if (matches.length >= 3) break;
          }
        }
      }
      setSuggestedTxs(matches);
    } else {
      setSuggestedTxs([]);
    }
  }, [note, pastTransactions]);

  const handleApplySuggestion = (tx: any) => {
    triggerHaptic('success');
    setNote(tx.note || '');
    setAmount((tx.amount ?? 0).toString());
    setSelectedCategory(tx.category);
    setIsManuallySelected(true); // Locks category
    setIsAutoSelected(false);
    setSuggestedTxs([]);
  };

  // Close the sheet if amount is cleared to '0'
  useEffect(() => {
    if (parseFloat(amount) === 0) {
      setShowCategorisationSheet(false);
    }
  }, [amount]);

  // Handle number pad taps with haptics
  const handleKeyPress = (val: string) => {
    triggerHaptic('tap');
    
    if (val === '⌫') {
      if (amount.length <= 1) {
        setAmount('0');
      } else {
        setAmount(amount.slice(0, -1));
      }
      return;
    }

    if (val === '.') {
      if (amount.includes('.')) return;
      setAmount(amount + '.');
      return;
    }

    if (amount === '0') {
      setAmount(val);
    } else {
      if (amount.includes('.')) {
        const parts = amount.split('.');
        if (parts[1] && parts[1].length >= 2) return;
      }
      setAmount(amount + val);
    }
  };

  // Smart autocomplete/predictive categorisation
  useEffect(() => {
    if (!note.trim()) {
      setIsAutoSelected(false);
      setIsManuallySelected(false);
      return;
    }

    // If the user has manually chosen a category, do not overwrite it with note auto-matching
    if (isManuallySelected) {
      return;
    }

    const cleanNote = note.toLowerCase().trim();
    let matchedCategory = '';

    // 1. Check history first for a match on the note
    const historicalMatch = pastTransactions.find(
      (tx) => tx.note && tx.note.toLowerCase().trim() === cleanNote
    ) || pastTransactions.find(
      (tx) => tx.note && (tx.note.toLowerCase().includes(cleanNote) || cleanNote.includes(tx.note.toLowerCase()))
    );

    if (historicalMatch && historicalMatch.category) {
      matchedCategory = historicalMatch.category;
    }

    // 2. If no historical match, check rules in PREDICTIVE_MAP
    if (!matchedCategory) {
      // Sort keys by length descending to match longest phrase first
      const sortedKeys = Object.keys(PREDICTIVE_MAP).sort((a, b) => b.length - a.length);

      // Check if note contains keyword
      for (const key of sortedKeys) {
        if (cleanNote.includes(key)) {
          matchedCategory = PREDICTIVE_MAP[key];
          break;
        }
      }

      // Check if any word in note matches keyword
      if (!matchedCategory) {
        const words = cleanNote.split(/\s+/);
        for (const word of words) {
          const match = sortedKeys.find(
            (key) => key === word || (word.length >= 3 && (key.startsWith(word) || word.startsWith(key)))
          );
          if (match) {
            matchedCategory = PREDICTIVE_MAP[match];
            break;
          }
        }
      }
    }

    if (matchedCategory && (categories.includes(matchedCategory) || FALLBACK_CATEGORIES.includes(matchedCategory))) {
      setSelectedCategory(matchedCategory);
      setIsAutoSelected(true);
    } else {
      setIsAutoSelected(false);
    }
  }, [note, categories, isManuallySelected, pastTransactions]);

  // Initialise split allocations when entering split mode
  const enterSplitMode = () => {
    triggerHaptic('tap');
    setIsSplitMode(true);
    const parsedAmount = parseFloat(amount) || 0;
    
    const initialSplit: Record<string, string> = {};
    const displayCategories = categories.length > 0 ? categories : FALLBACK_CATEGORIES;
    displayCategories.filter(c => c !== 'ATM Withdrawal').forEach((cat, idx) => {
      initialSplit[cat] = idx === 0 ? parsedAmount.toFixed(2) : '0';
    });
    setSplitAmounts(initialSplit);
  };

  const saveSplits = () => {
    triggerHaptic('tap');
    const parsedTotal = parseFloat(amount) || 0;
    
    const activeSplits: ISplit[] = [];
    let sum = 0;

    Object.entries(splitAmounts).forEach(([cat, val]) => {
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

    setSplits(activeSplits);
    setIsSplitMode(false);
  };

  // Log transaction to database
  const handleLogTransaction = async (method: 'UPI' | 'Cash') => {
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) {
      triggerHaptic('error');
      return;
    }

    setIsSubmitting(true);
    triggerHaptic('success');

    try {
      const response = await fetch('/api/transactions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: numAmount,
          category: splits.length > 0 ? 'Split Bill' : selectedCategory,
          paymentMethod: method,
          note: note.trim(),
          splits: splits,
          date: transactionDate || new Date().toISOString(),
        }),
      });

      const result = await response.json();

      if (result.success) {
        setAmount('0');
        setNote('');
        setSelectedCategory(categories.includes('Other') ? 'Other' : categories[0] || 'Other');
        setSplits([]);
        setIsAutoSelected(false);
        setIsManuallySelected(false);
        setShowCategorisationSheet(false);
        setTransactionDate(null);
        onTransactionLogged();
      } else {
        triggerHaptic('error');
        alert('Failed to log transaction: ' + result.error);
      }
    } catch (error) {
      console.warn('Logging transaction failed due to network error. Falling back to offline cache.', error);
      
      try {
        const { saveOfflineTransaction } = await import('@/lib/offlineSync');
        const payload = {
          amount: numAmount,
          category: splits.length > 0 ? 'Split Bill' : selectedCategory,
          paymentMethod: method,
          note: note.trim(),
          splits: splits,
          date: transactionDate || new Date().toISOString(),
        };
        await saveOfflineTransaction(payload);
        
        // Register sync tag in service worker if supported
        if ('serviceWorker' in navigator) {
          try {
            const registration = await navigator.serviceWorker.ready;
            if ('sync' in registration) {
              await (registration as any).sync.register('sync-transactions');
            }
          } catch (syncErr) {
            console.warn('Background sync registration failed:', syncErr);
          }
        }
        
        // Optimistic UI updates
        setAmount('0');
        setNote('');
        setSelectedCategory(categories.includes('Other') ? 'Other' : categories[0] || 'Other');
        setSplits([]);
        setIsAutoSelected(false);
        setIsManuallySelected(false);
        setShowCategorisationSheet(false);
        setTransactionDate(null);
        onTransactionLogged();
        triggerHaptic('success');
      } catch (dbError) {
        triggerHaptic('error');
        console.error('Failed to save transaction to offline IndexedDB store:', dbError);
        alert('Failed to log transaction offline: ' + (dbError as any).message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasAmount = parseFloat(amount) > 0;
  const isSheetOpen = showCategorisationSheet && hasAmount;
  const displayCategories = categories.length > 0 ? categories : FALLBACK_CATEGORIES;

  return (
    <div className="w-full flex flex-col justify-between py-6 relative select-none">
      {/* Top half: The Canvas */}
      <div className="flex-1 flex flex-col justify-center items-center pb-4 min-h-[25vh]">
        <span className="text-zinc-500 uppercase tracking-widest text-[10px] font-medium mb-2 animate-pulse">
          {splits.length > 0 ? 'SPLIT TRANSACTION' : 'INPUT AMOUNT'}
        </span>
        
        {/* Clickable Amount Display to trigger bottom sheet */}
        <div 
          onClick={() => {
            if (hasAmount) {
              triggerHaptic('tap');
              setShowCategorisationSheet(true);
            }
          }}
          className={`flex items-baseline cursor-pointer transition-transform duration-200 active:scale-95 ${
            hasAmount ? 'hover:text-white' : ''
          }`}
        >
          <span className="text-3xl font-light text-zinc-600 mr-2">₹</span>
          <span className="text-7xl font-extrabold tracking-tight text-[#f5f5f7]">
            {parseFloat(amount).toLocaleString('en-IN', {
              minimumFractionDigits: amount.includes('.') ? amount.split('.')[1]?.length : 0,
            })}
          </span>
        </div>

        {/* Minimal Note input */}
        <div className="w-full max-w-xs mt-6 relative">
          <input
            type="text"
            placeholder="Add note (e.g. McDonald's)..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={runNLP}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                runNLP();
                e.currentTarget.blur();
              }
            }}
            className="w-full bg-transparent border-b border-zinc-800 focus:border-zinc-500 text-center py-2 text-sm text-zinc-100 placeholder-zinc-700 focus:outline-none transition-colors duration-205"
          />
          {isAutoSelected && (
            <div className="text-[9px] text-accent text-center mt-1.5 uppercase tracking-wider font-semibold">
              Auto-selected: {selectedCategory}
            </div>
          )}
          {transactionDate && (
            <div className="text-[9px] text-[#c06c53] text-center mt-1.5 uppercase tracking-wider font-semibold">
              Backdated to: {new Date(transactionDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
            </div>
          )}
          {suggestedTxs.length > 0 && (
            <div className="flex flex-wrap justify-center gap-2 mt-3.5 px-4 w-full">
              {suggestedTxs.map((tx) => (
                <button
                  key={tx._id || tx.id}
                  type="button"
                  onClick={() => handleApplySuggestion(tx)}
                  className="py-1.5 px-3 rounded-full bg-zinc-950/70 border border-zinc-900 hover:border-zinc-800 text-[10px] text-zinc-400 hover:text-white transition-all flex items-center gap-1.5 max-w-max cursor-pointer whitespace-nowrap"
                >
                  <span className="font-semibold text-accent truncate max-w-[80px]">{tx.note}</span>
                  <span className="text-zinc-700 font-bold">•</span>
                  <span className="font-mono text-zinc-350">₹{(tx.amount ?? 0).toLocaleString('en-IN')}</span>
                  <span className="text-zinc-700 font-bold">•</span>
                  <span className="text-[9px] uppercase font-bold text-zinc-500">{tx.category}</span>
                  <span className="text-zinc-700 font-bold">•</span>
                  <span className="text-[9px] font-medium text-zinc-600">{getRelativeDate(tx.date)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Editorial Action button to proceed to categorisation */}
        <div className="h-12 mt-4 flex items-center">
          {hasAmount && (
            <button
              onClick={() => {
                runNLP();
                triggerHaptic('tap');
                setShowCategorisationSheet(true);
              }}
              className="py-2.5 px-6 rounded-full border border-zinc-900 bg-zinc-950/40 text-zinc-300 hover:text-white hover:border-zinc-800 active:bg-zinc-900 active:scale-95 text-[9px] tracking-widest font-bold uppercase flex items-center gap-1.5 transition-all duration-200"
            >
              PROCEED TO CATEGORISE
              <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
            </button>
          )}
        </div>
      </div>

      {/* Bottom half: Keypad */}
      <div className="w-full max-w-sm mx-auto grid grid-cols-3 gap-y-3 gap-x-6 pb-4">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].map((key) => (
          <button
            key={key}
            onClick={() => handleKeyPress(key)}
            className="h-14 flex items-center justify-center text-2xl font-light text-zinc-300 active:bg-zinc-900/60 rounded-full transition-colors duration-100 touch-manipulation"
          >
            {key}
          </button>
        ))}
      </div>

      {/* Sleek bottom sheet drawer overlay (glides up when proceed clicked) */}
      <div
        className={`fixed inset-x-0 bottom-0 z-40 bg-zinc-950/90 backdrop-blur-2xl border-t border-zinc-900 rounded-t-[32px] p-6 pb-[calc(env(safe-area-inset-bottom,0px)+96px)] max-h-[80vh] overflow-y-auto transition-transform duration-500 ease-out transform ${
          isSheetOpen && !isSplitMode ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="w-12 h-1 bg-zinc-800 rounded-full mx-auto mb-6" />

        {/* Categories Header */}
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-[10px] font-bold tracking-widest text-zinc-500 uppercase">
              CATEGORIES
            </h3>
            <span className="text-[10px] text-zinc-400 font-bold block mt-0.5">
              AMOUNT: ₹{parseFloat(amount).toLocaleString('en-IN')}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={enterSplitMode}
              className={`p-1.5 rounded-full border border-zinc-800 text-zinc-400 active:bg-zinc-900 transition-colors ${
                splits.length > 0 ? 'border-accent text-accent' : ''
              }`}
            >
              {splits.length > 0 ? (
                <span className="text-[8px] px-1.5 font-bold tracking-wider">SPLIT ✓</span>
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              onClick={() => {
                triggerHaptic('tap');
                setShowCategorisationSheet(false);
              }}
              className="p-1.5 rounded-full border border-zinc-800 text-zinc-500 active:bg-zinc-900 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Splits or List of Category Pills */}
        {splits.length > 0 ? (
          <div className="mb-6 flex flex-wrap gap-2 max-h-24 overflow-y-auto">
            {splits.map((s, idx) => (
              <div
                key={idx}
                className="px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] text-zinc-300 flex items-center gap-1.5"
              >
                <span>{s.category}</span>
                <span className="font-semibold text-zinc-400">₹{s.amount.toFixed(0)}</span>
              </div>
            ))}
            <button
              onClick={() => {
                triggerHaptic('tap');
                setSplits([]);
              }}
              className="text-[9px] text-zinc-500 uppercase font-bold self-center ml-1 underline"
            >
              Clear Split
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 mb-6 max-h-36 overflow-y-auto pr-1">
            {displayCategories.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  triggerHaptic('tap');
                  setSelectedCategory(cat);
                  setIsManuallySelected(true); // User manual override locks categorization
                  setIsAutoSelected(false);
                }}
                className={`py-2 px-3 text-left rounded-xl border text-xs font-semibold transition-all duration-200 ${
                  selectedCategory === cat
                    ? 'border-accent text-accent bg-accent/5'
                    : 'border-zinc-900 text-zinc-400 hover:border-zinc-800'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Action Payment Log Buttons */}
        <div className="grid grid-cols-2 gap-4 mt-2">
          <button
            disabled={isSubmitting}
            onClick={() => handleLogTransaction('UPI')}
            className="py-3.5 rounded-2xl bg-zinc-900 border border-zinc-850 active:border-accent text-zinc-150 flex flex-col items-center justify-center gap-1 transition-all duration-200 group"
          >
            <Landmark className="w-4 h-4 text-zinc-500 group-active:text-accent group-hover:text-accent transition-colors" />
            <span className="text-[10px] uppercase tracking-widest font-bold">UPI</span>
          </button>

          <button
            disabled={isSubmitting}
            onClick={() => handleLogTransaction('Cash')}
            className="py-3.5 rounded-2xl bg-zinc-900 border border-zinc-850 active:border-accent text-zinc-150 flex flex-col items-center justify-center gap-1 transition-all duration-200 group"
          >
            <DollarSign className="w-4 h-4 text-zinc-500 group-active:text-accent group-hover:text-accent transition-colors" />
            <span className="text-[10px] uppercase tracking-widest font-bold">CASH</span>
          </button>
        </div>
      </div>

      {/* Split transaction interface (Bottom sheet overlay) */}
      <div
        className={`fixed inset-x-0 bottom-0 z-40 bg-zinc-950/95 backdrop-blur-2xl border-t border-zinc-900 rounded-t-[32px] p-6 pb-[calc(env(safe-area-inset-bottom,0px)+96px)] max-h-[80vh] overflow-y-auto transition-transform duration-500 ease-out transform ${
          isSplitMode ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="flex justify-between items-center mb-6">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-white">
              SPLIT BILL
            </h3>
            <p className="text-[9px] text-zinc-500 uppercase tracking-widest mt-0.5 font-bold">
              Allocate ₹{parseFloat(amount).toFixed(2)}
            </p>
          </div>
          <button
            onClick={() => {
              triggerHaptic('tap');
              setIsSplitMode(false);
            }}
            className="p-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 active:bg-zinc-850"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-3.5 max-h-[35vh] overflow-y-auto pr-1 mb-6">
          {displayCategories.filter(c => c !== 'ATM Withdrawal').map((cat) => (
            <div key={cat} className="flex justify-between items-center bg-zinc-900/30 p-3 rounded-xl border border-zinc-900/60">
              <span className="text-xs font-bold text-zinc-300">{cat}</span>
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-600">₹</span>
                <input
                  type="number"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={splitAmounts[cat] || ''}
                  onChange={(e) => {
                    setSplitAmounts({
                      ...splitAmounts,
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
          const total = parseFloat(amount) || 0;
          const allocatedSum = Object.values(splitAmounts).reduce(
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
                onClick={saveSplits}
                className={`w-full py-3.5 rounded-2xl flex items-center justify-center gap-1.5 transition-all ${
                  isValid
                    ? 'bg-accent text-black font-bold hover:bg-accent-hover active:scale-95'
                    : 'bg-zinc-900 text-zinc-600 border border-zinc-850 cursor-not-allowed'
                }`}
                disabled={!isValid}
              >
                <Check className="w-4 h-4 font-bold" />
                <span className="text-[10px] uppercase tracking-widest font-extrabold">SAVE SPLIT</span>
              </button>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
