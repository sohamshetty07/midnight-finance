import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/db';
import Transaction from '@/models/Transaction';
import Settings from '@/models/Settings';
import Subscription from '@/models/Subscription';

// Helper to revert the nextDueDate based on frequency
const revertDate = (date: Date, frequency: 'weekly' | 'monthly' | 'yearly'): Date => {
  const newDate = new Date(date);
  if (frequency === 'weekly') {
    newDate.setDate(newDate.getDate() - 7);
  } else if (frequency === 'monthly') {
    newDate.setMonth(newDate.getMonth() - 1);
  } else if (frequency === 'yearly') {
    newDate.setFullYear(newDate.getFullYear() - 1);
  }
  return newDate;
};

export async function GET() {
  try {
    await dbConnect();

    // 1. Fetch user settings (with British English conventions)
    let settings = await Settings.findOne();
    if (!settings) {
      settings = await Settings.create({
        baseBankBalance: 300000,
        baseCashBalance: 15000,
        monthlyTargetBudget: 100000,
      });
    }

    const baseBank = settings.baseBankBalance;
    const baseCash = settings.baseCashBalance;
    const monthlyTarget = settings.monthlyTargetBudget;

    // Fetch all transactions, sorted newest first
    const transactions = await Transaction.find({}).sort({ date: -1 }).lean();

    // 2. Calculate current live balances dynamically starting from user base values
    let bankBalance = baseBank;
    let cashBalance = baseCash;

    transactions.forEach((tx: any) => {
      const amt = tx.amount;
      if (tx.category === 'ATM Withdrawal' || tx.type === 'transfer') {
        bankBalance -= amt;
        cashBalance += amt;
      } else if (tx.type === 'income') {
        if (tx.paymentMethod === 'UPI') {
          bankBalance += amt;
        } else {
          cashBalance += amt;
        }
      } else {
        // Default to expense
        if (tx.paymentMethod === 'UPI') {
          bankBalance -= amt;
        } else {
          cashBalance -= amt;
        }
      }
    });

    // 3. Calculate goals progress (dynamic calculations based on live bank balance)
    const motorcycleTarget = 250000;
    const farmhouseTarget = 1500000;

    const motorcycleProgress = Math.min(Math.max((bankBalance / motorcycleTarget) * 100, 0), 100);
    const farmhouseProgress = Math.min(Math.max((bankBalance / farmhouseTarget) * 100, 0), 100);

    // 4. Calculate 3-month trailing average daily expenditure (last 90 days)
    const now = new Date();
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(now.getDate() - 90);

    const ninetyDayExpenses = transactions.filter((tx: any) => {
      const txDate = new Date(tx.date);
      return (
        txDate >= ninetyDaysAgo &&
        txDate <= now &&
        tx.type === 'expense' &&
        tx.category !== 'ATM Withdrawal'
      );
    });

    const totalNinetyDaySpent = ninetyDayExpenses.reduce((sum: number, tx: any) => sum + tx.amount, 0);
    const dailyAverage3M = totalNinetyDaySpent / 90;

    // 5. Calculate daily cumulative spending for the current month (Burn Rate Tracker)
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    const currentMonthExpenses = transactions.filter((tx: any) => {
      const txDate = new Date(tx.date);
      return (
        txDate.getFullYear() === currentYear &&
        txDate.getMonth() === currentMonth &&
        tx.type === 'expense' &&
        tx.category !== 'ATM Withdrawal'
      );
    });

    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const dailySpendArray = [];
    let cumulative = 0;
    const todayDate = now.getDate();

    for (let day = 1; day <= daysInMonth; day++) {
      const dayExpenses = currentMonthExpenses.filter((tx: any) => {
        return new Date(tx.date).getDate() === day;
      });

      const dayTotal = dayExpenses.reduce((sum: number, tx: any) => sum + tx.amount, 0);

      if (day <= todayDate) {
        cumulative += dayTotal;
        dailySpendArray.push({ day, spent: cumulative });
      } else {
        dailySpendArray.push({ day, spent: null });
      }
    }

    // 6. Calculate MoM spending (current calendar month vs previous calendar month)
    const lastMonth = currentMonth === 0 ? 11 : currentMonth - 1;
    const lastMonthYear = currentMonth === 0 ? currentYear - 1 : currentYear;

    const lastMonthExpenses = transactions.filter((tx: any) => {
      const txDate = new Date(tx.date);
      return (
        txDate.getFullYear() === lastMonthYear &&
        txDate.getMonth() === lastMonth &&
        tx.type === 'expense' &&
        tx.category !== 'ATM Withdrawal'
      );
    });

    const totalLastMonthSpent = lastMonthExpenses.reduce((sum: number, tx: any) => sum + tx.amount, 0);

    return NextResponse.json({
      success: true,
      data: {
        transactions,
        settings: {
          baseBankBalance: baseBank,
          baseCashBalance: baseCash,
          monthlyTargetBudget: monthlyTarget,
        },
        balances: {
          bank: bankBalance,
          cash: cashBalance,
        },
        goals: {
          motorcycle: {
            target: motorcycleTarget,
            progress: motorcycleProgress,
          },
          farmhouse: {
            target: farmhouseTarget,
            progress: farmhouseProgress,
          },
        },
        burnRate: {
          monthlyTarget: monthlyTarget,
          dailyCumulative: dailySpendArray,
          currentCumulative: cumulative,
          dailyAverage3M: dailyAverage3M,
          lastMonthCumulative: totalLastMonthSpent,
        },
      },
    });
  } catch (error: any) {
    console.error('Error fetching transactions:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await dbConnect();
    const body = await request.json();
    const { amount, category, paymentMethod, note, date, splits, type } = body;

    if (!amount || isNaN(amount)) {
      return NextResponse.json({ success: false, error: 'Amount is required' }, { status: 400 });
    }

    let transactionType: 'expense' | 'income' | 'transfer' = type || 'expense';
    let finalPaymentMethod = paymentMethod || 'UPI';
    let finalCategory = category || 'Other';

    if (finalCategory === 'ATM Withdrawal') {
      transactionType = 'transfer';
      finalPaymentMethod = 'UPI';
    } else if (finalCategory === 'Salary' || finalCategory === 'Refund') {
      transactionType = 'income';
    }

    const newTransaction = await Transaction.create({
      amount: Number(amount),
      category: finalCategory,
      paymentMethod: finalPaymentMethod,
      note: note || '',
      date: date ? new Date(date) : new Date(),
      splits: splits || [],
      type: transactionType,
    });

    return NextResponse.json({ success: true, data: newTransaction });
  } catch (error: any) {
    console.error('Error creating transaction:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    await dbConnect();
    const body = await request.json();
    const { id, amount, category, paymentMethod, note, date, splits } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Transaction ID is required' }, { status: 400 });
    }

    if (!amount || isNaN(amount)) {
      return NextResponse.json({ success: false, error: 'Valid amount is required' }, { status: 400 });
    }

    const transaction = await Transaction.findById(id);
    if (!transaction) {
      return NextResponse.json({ success: false, error: 'Transaction not found' }, { status: 404 });
    }

    let transactionType: 'expense' | 'income' | 'transfer' = 'expense';
    let finalCategory = category || 'Other';
    let finalPaymentMethod = paymentMethod || 'UPI';

    if (finalCategory === 'ATM Withdrawal') {
      transactionType = 'transfer';
      finalPaymentMethod = 'UPI';
    } else if (finalCategory === 'Salary' || finalCategory === 'Refund') {
      transactionType = 'income';
    }

    transaction.amount = Number(amount);
    transaction.category = finalCategory;
    transaction.paymentMethod = finalPaymentMethod;
    transaction.note = note || '';
    transaction.date = date ? new Date(date) : transaction.date;
    transaction.splits = splits || [];
    transaction.type = transactionType;

    await transaction.save();

    return NextResponse.json({ success: true, data: transaction });
  } catch (error: any) {
    console.error('Error updating transaction:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    await dbConnect();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Transaction ID is required' }, { status: 400 });
    }

    const transaction = await Transaction.findById(id);
    if (!transaction) {
      return NextResponse.json({ success: false, error: 'Transaction not found' }, { status: 404 });
    }

    // Roll back subscription due date if this was a recurring/subscription transaction
    let subToRevert: any = null;

    if (transaction.subscriptionId) {
      subToRevert = await Subscription.findById(transaction.subscriptionId);
    } else if (transaction.note) {
      const noteLower = transaction.note.toLowerCase();
      // Try fallback matching if note ends with 'subscription' (case-insensitive)
      if (noteLower.endsWith(' subscription')) {
        const subName = transaction.note.replace(/\s+Subscription$/i, '').trim();
        // 1. Exact case-insensitive match on name
        subToRevert = await Subscription.findOne({
          name: { $regex: new RegExp(`^${subName}$`, 'i') },
          isActive: true
        });

        // 2. Substring matching fallback (if exact match not found)
        if (!subToRevert) {
          const activeSubs = await Subscription.find({ isActive: true });
          const cleanedNote = noteLower.replace(/\s+subscription$/, '').trim();
          subToRevert = activeSubs.find(sub => {
            const subNameLower = sub.name.toLowerCase();
            return noteLower.includes(subNameLower) || subNameLower.includes(cleanedNote);
          });
        }
      }
    }

    if (subToRevert) {
      subToRevert.nextDueDate = revertDate(subToRevert.nextDueDate, subToRevert.frequency);
      await subToRevert.save();
    }

    await Transaction.findByIdAndDelete(id);

    return NextResponse.json({ success: true, message: 'Transaction deleted successfully' });
  } catch (error: any) {
    console.error('Error deleting transaction:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
