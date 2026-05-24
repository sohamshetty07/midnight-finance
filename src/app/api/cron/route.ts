import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/db';
import Transaction from '@/models/Transaction';

// Recurring payments specifications (British English variable naming)
const RECURRING_EXPENSES = [
  {
    name: 'Train Pass (First Class Chembur - Curry Road)',
    amount: 475.30,
    category: 'Utilities & Bills', // Standard category
    paymentMethod: 'UPI' as const,
    dueDay: 1,
    isYearly: false,
  },
  {
    name: 'iCloud (15GB)',
    amount: 75.00,
    category: 'Utilities & Bills',
    paymentMethod: 'UPI' as const,
    dueDay: 5,
    isYearly: false,
  },
  {
    name: 'Phone Bill (Airtel)',
    amount: 470.00,
    category: 'Utilities & Bills',
    paymentMethod: 'UPI' as const,
    dueDay: 12,
    isYearly: false,
  },
  {
    name: 'Policy Bazaar (Yearly)',
    amount: 4535.92,
    category: 'Utilities & Bills',
    paymentMethod: 'UPI' as const,
    dueDay: 23,
    dueMonth: 4, // May is 4 (0-indexed)
    isYearly: true,
  },
];

export async function GET(request: Request) {
  try {
    // Vercel cron endpoints can verify the CRON signature header, but for simplicity
    // we allow execution. We also allow forcing it for testing purposes.
    const { searchParams } = new URL(request.url);
    const force = searchParams.get('force') === 'true';

    await dbConnect();

    const now = new Date();
    const currentDay = now.getDate();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    const injectedTransactions = [];

    for (const expense of RECURRING_EXPENSES) {
      let isDue = false;

      if (force) {
        isDue = true;
      } else {
        if (expense.isYearly) {
          isDue = currentDay === expense.dueDay && currentMonth === expense.dueMonth;
        } else {
          isDue = currentDay === expense.dueDay;
        }
      }

      if (isDue) {
        // Prevent duplicate injection for the same day (except in forced test mode where we can bypass if requested,
        // but let's do a smart check to see if this transaction was already logged today).
        const startOfDay = new Date(currentYear, currentMonth, currentDay);
        const endOfDay = new Date(currentYear, currentMonth, currentDay, 23, 59, 59);

        const existing = await Transaction.findOne({
          note: expense.name,
          date: { $gte: startOfDay, $lte: endOfDay },
        });

        if (!existing) {
          const newTx = await Transaction.create({
            amount: expense.amount,
            category: expense.category,
            paymentMethod: expense.paymentMethod,
            note: expense.name,
            date: now,
            isRecurring: true,
            type: 'expense',
          });
          injectedTransactions.push(newTx);
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: `Cron executed. Injected ${injectedTransactions.length} recurring transaction(s).`,
      data: injectedTransactions,
    });
  } catch (error: any) {
    console.error('Cron job error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
