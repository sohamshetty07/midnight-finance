import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ISplit {
  category: string;
  amount: number;
}

export interface ITransaction extends Document {
  amount: number;
  category: string;
  paymentMethod: 'UPI' | 'Cash';
  note?: string;
  date: Date;
  isRecurring: boolean;
  subscriptionId?: mongoose.Types.ObjectId;
  splits?: ISplit[];
  type: 'expense' | 'income' | 'transfer';
  createdAt: Date;
  updatedAt: Date;
}

const SplitSchema = new Schema<ISplit>({
  category: { type: String, required: true },
  amount: { type: Number, required: true },
}, { _id: false });

const TransactionSchema = new Schema<ITransaction>({
  amount: { type: Number, required: true },
  // The primary category used to categorise this transaction
  category: { type: String, required: true },
  paymentMethod: { type: String, enum: ['UPI', 'Cash'], required: true },
  note: { type: String },
  date: { type: Date, default: Date.now },
  isRecurring: { type: Boolean, default: false },
  subscriptionId: { type: Schema.Types.ObjectId, ref: 'Subscription' },
  splits: [SplitSchema],
  type: { type: String, enum: ['expense', 'income', 'transfer'], default: 'expense', required: true },
}, {
  timestamps: true,
});

// Ensure mongoose checks for the model existence before compiling to prevent duplicate model compiler errors
const Transaction: Model<ITransaction> = mongoose.models.Transaction || mongoose.model<ITransaction>('Transaction', TransactionSchema);

export default Transaction;
