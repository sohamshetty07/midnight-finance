import { NextResponse } from 'next/server';
import { dbConnect } from '@/lib/db';
import Settings from '@/models/Settings';

export async function GET() {
  try {
    await dbConnect();
    
    // Find the single settings document (using findOne since there is only one user configuration)
    let settings = await Settings.findOne();

    if (!settings) {
      settings = await Settings.create({
        baseBankBalance: 300000,
        baseCashBalance: 15000,
        monthlyTargetBudget: 100000,
      });
    }

    return NextResponse.json({ success: true, data: settings });
  } catch (error: any) {
    console.error('Error fetching settings:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    await dbConnect();
    const body = await request.json();
    const { baseBankBalance, baseCashBalance, monthlyTargetBudget } = body;

    let settings = await Settings.findOne();

    if (!settings) {
      settings = new Settings({});
    }

    if (baseBankBalance !== undefined) settings.baseBankBalance = Number(baseBankBalance);
    if (baseCashBalance !== undefined) settings.baseCashBalance = Number(baseCashBalance);
    if (monthlyTargetBudget !== undefined) settings.monthlyTargetBudget = Number(monthlyTargetBudget);

    await settings.save();

    return NextResponse.json({ success: true, data: settings });
  } catch (error: any) {
    console.error('Error updating settings:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
