import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/db';
import Subscription from '@/models/Subscription';
import Transaction from '@/models/Transaction';

// Helper to advance the date based on frequency
const advanceDate = (date: Date, frequency: 'weekly' | 'monthly' | 'yearly'): Date => {
  const newDate = new Date(date);
  if (frequency === 'weekly') {
    newDate.setDate(newDate.getDate() + 7);
  } else if (frequency === 'monthly') {
    newDate.setMonth(newDate.getMonth() + 1);
  } else if (frequency === 'yearly') {
    newDate.setFullYear(newDate.getFullYear() + 1);
  }
  return newDate;
};

export async function GET() {
  try {
    await dbConnect();
    const subscriptions = await Subscription.find({ isActive: true }).sort({ nextDueDate: 1 }).lean();
    return NextResponse.json({ success: true, data: subscriptions });
  } catch (error: any) {
    console.error('Error fetching subscriptions:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await dbConnect();
    const body = await request.json();
    const { name, amount, category, frequency, nextDueDate, paymentMethod } = body;

    if (!name || !amount || !category || !frequency || !nextDueDate) {
      return NextResponse.json({ success: false, error: 'Required fields missing' }, { status: 400 });
    }

    const sub = await Subscription.create({
      name: name.trim(),
      amount: Number(amount),
      category,
      frequency,
      nextDueDate: new Date(nextDueDate),
      paymentMethod: paymentMethod || 'UPI',
      isActive: true,
    });

    return NextResponse.json({ success: true, data: sub });
  } catch (error: any) {
    console.error('Error creating subscription:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    await dbConnect();
    const body = await request.json();
    const { id, name, amount, category, frequency, nextDueDate, paymentMethod, isActive, paid } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Subscription ID is required' }, { status: 400 });
    }

    const sub = await Subscription.findById(id);
    if (!sub) {
      return NextResponse.json({ success: false, error: 'Subscription not found' }, { status: 404 });
    }

    if (paid) {
      // 1. Log a transaction in the ledger
      let transactionType: 'expense' | 'income' | 'transfer' = 'expense';
      if (sub.category === 'ATM Withdrawal') {
        transactionType = 'transfer';
      } else if (sub.category === 'Salary' || sub.category === 'Refund') {
        transactionType = 'income';
      }

      await Transaction.create({
        amount: sub.amount,
        category: sub.category,
        paymentMethod: sub.paymentMethod,
        note: `${sub.name} Subscription`,
        date: new Date(),
        type: transactionType,
        isRecurring: true,
        subscriptionId: sub._id,
      });

      // 2. Advance the next due date
      sub.nextDueDate = advanceDate(sub.nextDueDate, sub.frequency);
      await sub.save();

      return NextResponse.json({ success: true, data: sub });
    }

    // Regular updates
    if (name !== undefined) sub.name = name.trim();
    if (amount !== undefined) sub.amount = Number(amount);
    if (category !== undefined) sub.category = category;
    if (frequency !== undefined) sub.frequency = frequency;
    if (nextDueDate !== undefined) sub.nextDueDate = new Date(nextDueDate);
    if (paymentMethod !== undefined) sub.paymentMethod = paymentMethod;
    if (isActive !== undefined) sub.isActive = isActive;

    await sub.save();
    return NextResponse.json({ success: true, data: sub });
  } catch (error: any) {
    console.error('Error updating subscription:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    await dbConnect();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Subscription ID is required' }, { status: 400 });
    }

    const result = await Subscription.findByIdAndDelete(id);
    if (!result) {
      return NextResponse.json({ success: false, error: 'Subscription not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Subscription deleted successfully' });
  } catch (error: any) {
    console.error('Error deleting subscription:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
