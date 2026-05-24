import { NextRequest } from 'next/server';
import { dbConnect } from '@/lib/db';
import Transaction from '@/models/Transaction';

export async function GET(request: NextRequest) {
  try {
    await dbConnect();
    
    const { searchParams } = new URL(request.url);
    const range = searchParams.get('range') || '1M';
    
    const now = new Date();
    let startDate = new Date(0); // Default to epoch (all time)

    if (range === '1W') {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 7);
    } else if (range === '1M') {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 30);
    } else if (range === '3M') {
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 90);
    } else if (range === 'YTD') {
      startDate = new Date(now.getFullYear(), 0, 1); // January 1st of current year
    }

    // Query transactions matching date criteria
    const transactions = await Transaction.find({
      date: { $gte: startDate }
    }).sort({ date: -1 });

    // CSV Headers
    let csvContent = 'Timestamp,Amount,Type,Method,Category,Notes\n';

    // Helper to format values securely for CSV escaping
    const escapeCsvValue = (val: any) => {
      if (val === null || val === undefined) return '';
      const stringified = String(val).trim();
      if (stringified.includes(',') || stringified.includes('"') || stringified.includes('\n')) {
        return `"${stringified.replace(/"/g, '""')}"`;
      }
      return stringified;
    };

    transactions.forEach((tx) => {
      const timestamp = tx.date ? new Date(tx.date).toISOString() : '';
      const amount = tx.amount;
      const type = tx.type;
      const method = tx.paymentMethod;
      const category = tx.category;
      const notes = tx.note || '';

      csvContent += `${escapeCsvValue(timestamp)},${escapeCsvValue(amount)},${escapeCsvValue(type)},${escapeCsvValue(method)},${escapeCsvValue(category)},${escapeCsvValue(notes)}\n`;
    });

    const filename = `finances_export_${range.toLowerCase()}_${now.toISOString().split('T')[0]}.csv`;

    return new Response(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    });
  } catch (error: any) {
    console.error('Error exporting transactions:', error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
