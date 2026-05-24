import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/db';
import Transaction from '@/models/Transaction';

export async function GET() {
  try {
    await dbConnect();

    // Clear existing transactions if requested, or only seed if empty
    // For convenience of resetting/seeding, we will clear existing transactions
    await Transaction.deleteMany({});

    const now = new Date();
    const daysAgo = (num: number) => {
      const d = new Date(now);
      d.setDate(now.getDate() - num);
      return d;
    };

    const initialTransactions = [
      {
        amount: 320000,
        category: 'Salary',
        paymentMethod: 'UPI',
        note: 'Monthly salary credit from employer',
        date: daysAgo(15),
        type: 'income',
        isRecurring: true,
      },
      {
        amount: 15000,
        category: 'Leisure & Entertainment',
        paymentMethod: 'UPI',
        note: 'Weekend staycation booking',
        date: daysAgo(10),
        type: 'expense',
      },
      {
        amount: 10000,
        category: 'ATM Withdrawal',
        paymentMethod: 'UPI',
        note: 'ATM cash withdrawal at HDFC Bank',
        date: daysAgo(8),
        type: 'transfer',
      },
      {
        amount: 1200,
        category: 'Food & Dining',
        paymentMethod: 'Cash',
        note: "McDonald's family dinner",
        date: daysAgo(6),
        type: 'expense',
      },
      {
        amount: 850,
        category: 'Transport',
        paymentMethod: 'Cash',
        note: 'Uber commute to office',
        date: daysAgo(5),
        type: 'expense',
      },
      {
        amount: 2500,
        category: 'Food & Dining',
        paymentMethod: 'UPI',
        note: 'Weekly grocery shopping',
        date: daysAgo(3),
        type: 'expense',
      },
      {
        amount: 470,
        category: 'Utilities & Bills',
        paymentMethod: 'UPI',
        note: 'Phone Bill (Airtel)',
        date: daysAgo(2),
        type: 'expense',
        isRecurring: true,
      },
      {
        amount: 4000,
        category: 'Split Bill',
        paymentMethod: 'UPI',
        note: 'Group dinner split with friends',
        date: daysAgo(1),
        type: 'expense',
        splits: [
          { category: 'Food & Dining', amount: 2500 },
          { category: 'Leisure & Entertainment', amount: 1500 },
        ],
      },
    ];

    const seeded = await Transaction.insertMany(initialTransactions);

    return NextResponse.json({
      success: true,
      message: 'Database seeded successfully',
      count: seeded.length,
      data: seeded,
    });
  } catch (error: any) {
    console.error('Error seeding database:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
