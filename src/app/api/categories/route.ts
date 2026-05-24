import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/db';
import Category from '@/models/Category';

// Default categories to seed if empty (British English conventions)
const DEFAULT_CATEGORIES = [
  { name: 'Groceries', type: 'expense' as const },
  { name: 'Cafes & Takeaways', type: 'expense' as const },
  { name: 'Family Payments', type: 'expense' as const },
  { name: 'Transport', type: 'expense' as const },
  { name: 'Leisure & Entertainment', type: 'expense' as const },
  { name: 'Utilities & Bills', type: 'expense' as const },
  { name: 'Shopping & Subscriptions', type: 'expense' as const },
  { name: 'Health & Fitness', type: 'expense' as const },
  { name: 'ATM Withdrawal', type: 'transfer' as const },
  { name: 'Salary', type: 'income' as const },
  { name: 'Other', type: 'expense' as const },
];

export async function GET() {
  try {
    await dbConnect();
    
    let categories = await Category.find({ isActive: true }).sort({ name: 1 });

    // Seed defaults if table is empty
    if (categories.length === 0) {
      await Category.insertMany(DEFAULT_CATEGORIES);
      categories = await Category.find({ isActive: true }).sort({ name: 1 });
    }

    return NextResponse.json({ success: true, data: categories });
  } catch (error: any) {
    console.error('Error fetching categories:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await dbConnect();
    const body = await request.json();
    const { name, type } = body;

    if (!name || !type) {
      return NextResponse.json({ success: false, error: 'Name and type are required' }, { status: 400 });
    }

    const existing = await Category.findOne({ name: name.trim() });
    if (existing) {
      // Re-enable if deactivated previously
      if (!existing.isActive) {
        existing.isActive = true;
        existing.type = type;
        await existing.save();
        return NextResponse.json({ success: true, data: existing });
      }
      return NextResponse.json({ success: false, error: 'Category already exists' }, { status: 400 });
    }

    const newCategory = await Category.create({
      name: name.trim(),
      type,
      isActive: true,
    });

    return NextResponse.json({ success: true, data: newCategory });
  } catch (error: any) {
    console.error('Error creating category:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    await dbConnect();
    const body = await request.json();
    const { id, name, type, isActive } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Category ID is required' }, { status: 400 });
    }

    const category = await Category.findById(id);
    if (!category) {
      return NextResponse.json({ success: false, error: 'Category not found' }, { status: 404 });
    }

    if (name !== undefined) category.name = name.trim();
    if (type !== undefined) category.type = type;
    if (isActive !== undefined) category.isActive = isActive;

    await category.save();

    return NextResponse.json({ success: true, data: category });
  } catch (error: any) {
    console.error('Error updating category:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
