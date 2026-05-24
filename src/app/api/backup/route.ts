import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/db';
import Transaction from '@/models/Transaction';
import Category from '@/models/Category';
import Settings from '@/models/Settings';

/**
 * Backup API endpoint for export and import (British English).
 */

export async function GET() {
  try {
    await dbConnect();

    // Fetch all records from collections
    const transactions = await Transaction.find({}).lean();
    const categories = await Category.find({}).lean();
    const settings = await Settings.find({}).lean();

    return NextResponse.json({
      success: true,
      data: {
        transactions,
        categories,
        settings,
      },
    });
  } catch (error: any) {
    console.error('Failed to export backup data:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await dbConnect();
    const body = await request.json();
    const { transactions, categories, settings } = body;

    if (!transactions || !categories || !settings) {
      return NextResponse.json(
        { success: false, error: 'Malformed backup data payload.' },
        { status: 400 }
      );
    }

    // Overwrite collections sequentially (destructive restore)
    console.log('Restoring backup data: purging active collections...');
    
    await Transaction.deleteMany({});
    await Category.deleteMany({});
    await Settings.deleteMany({});

    if (transactions.length > 0) {
      // Remove mongoose _id before insert if it's new, but keeping the original _id is actually 
      // better for preserving relationships and edits. So we just insert them directly.
      await Transaction.insertMany(transactions);
    }

    if (categories.length > 0) {
      await Category.insertMany(categories);
    }

    if (Array.isArray(settings)) {
      if (settings.length > 0) {
        await Settings.insertMany(settings);
      }
    } else if (settings) {
      await Settings.create(settings);
    }

    console.log('Database restore completed successfully.');

    return NextResponse.json({
      success: true,
      message: 'Database backup restored successfully.',
    });
  } catch (error: any) {
    console.error('Failed to import backup data:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
