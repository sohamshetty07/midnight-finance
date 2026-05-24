const mongoose = require('mongoose');

// Define connection parameters (using local URI)
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/midnight-finance';

// Define transaction schema inline for simple script execution
const transactionSchema = new mongoose.Schema({
  amount: { type: Number, required: true },
  category: { type: String, required: true },
  paymentMethod: { type: String, enum: ['UPI', 'Cash'], required: true },
  note: { type: String },
  date: { type: Date, default: Date.now },
  isRecurring: { type: Boolean, default: false },
  splits: [{ category: String, amount: Number }],
  type: { type: String, enum: ['expense', 'income', 'transfer'], default: 'expense', required: true }
});

const Transaction = mongoose.models.Transaction || mongoose.model('Transaction', transactionSchema);

const INITIAL_BANK_BALANCE = 300000;
const INITIAL_CASH_BALANCE = 15000;

function calculateBalances(transactions) {
  let bank = INITIAL_BANK_BALANCE;
  let cash = INITIAL_CASH_BALANCE;

  transactions.forEach((tx) => {
    const amt = tx.amount;
    if (tx.category === 'ATM Withdrawal' || tx.type === 'transfer') {
      bank -= amt;
      cash += amt;
    } else if (tx.type === 'income') {
      if (tx.paymentMethod === 'UPI') bank += amt;
      else cash += amt;
    } else {
      if (tx.paymentMethod === 'UPI') bank -= amt;
      else cash -= amt;
    }
  });

  return { bank, cash };
}

async function runTests() {
  console.log('Connecting to database...');
  await mongoose.connect(MONGODB_URI);
  console.log('Connected.');

  console.log('Cleaning test database...');
  await Transaction.deleteMany({});

  // 1. Stress Test - CREATE
  console.log('1. Inserting transaction logs...');
  
  const t1 = await Transaction.create({
    amount: 320000,
    category: 'Salary',
    paymentMethod: 'UPI',
    note: 'Income log',
    type: 'income'
  });

  const t2 = await Transaction.create({
    amount: 15000,
    category: 'Leisure & Entertainment',
    paymentMethod: 'UPI',
    note: 'Staycation log',
    type: 'expense'
  });

  const t3 = await Transaction.create({
    amount: 10000,
    category: 'ATM Withdrawal',
    paymentMethod: 'UPI',
    note: 'ATM log',
    type: 'transfer'
  });

  let txList = await Transaction.find({});
  let balances = calculateBalances(txList);
  console.log(`Calculated balances: UPI = ${balances.bank}, Cash = ${balances.cash}`);
  
  // Assertions
  // UPI = 300,000 + 320,000 - 15,000 - 10,000 = 595,000
  // Cash = 15,000 + 10,000 = 25,000
  if (balances.bank !== 595000 || balances.cash !== 25000) {
    throw new Error('CREATE assertions failed!');
  }
  console.log('✓ CREATE assertions passed.');

  // 2. Stress Test - UPDATE (PUT)
  console.log('2. Updating transaction log...');
  
  // Increase staycation amount to 20,000
  await Transaction.findByIdAndUpdate(t2._id, { amount: 20000 });
  
  txList = await Transaction.find({});
  balances = calculateBalances(txList);
  console.log(`Updated balances: UPI = ${balances.bank}, Cash = ${balances.cash}`);
  
  // UPI = 300,000 + 320,000 - 20,000 - 10,000 = 590,000
  // Cash = 25,000
  if (balances.bank !== 590000 || balances.cash !== 25000) {
    throw new Error('UPDATE assertions failed!');
  }
  console.log('✓ UPDATE assertions passed.');

  // 3. Stress Test - DELETE
  console.log('3. Deleting transaction log...');
  
  // Delete the ATM Withdrawal transfer
  await Transaction.findByIdAndDelete(t3._id);
  
  txList = await Transaction.find({});
  balances = calculateBalances(txList);
  console.log(`Balances after deletion: UPI = ${balances.bank}, Cash = ${balances.cash}`);
  
  // UPI = 300,000 + 320,000 - 20,000 = 600,000
  // Cash = 15,000 (withdrawal deleted)
  if (balances.bank !== 600000 || balances.cash !== 15000) {
    throw new Error('DELETE assertions failed!');
  }
  console.log('✓ DELETE assertions passed.');

  console.log('All backend calculation tests passed successfully.');
}

runTests()
  .then(() => {
    mongoose.disconnect();
    process.exit(0);
  })
  .catch((err) => {
    console.error('Test execution failed:', err);
    mongoose.disconnect();
    process.exit(1);
  });
