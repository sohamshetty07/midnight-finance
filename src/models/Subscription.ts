import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ISubscription extends Document {
  name: string;
  amount: number;
  category: string;
  frequency: 'weekly' | 'monthly' | 'yearly';
  nextDueDate: Date;
  paymentMethod: 'UPI' | 'Cash';
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SubscriptionSchema = new Schema<ISubscription>({
  name: { type: String, required: true },
  amount: { type: Number, required: true },
  category: { type: String, required: true },
  frequency: { type: String, enum: ['weekly', 'monthly', 'yearly'], default: 'monthly', required: true },
  nextDueDate: { type: Date, required: true },
  paymentMethod: { type: String, enum: ['UPI', 'Cash'], default: 'UPI', required: true },
  isActive: { type: Boolean, default: true },
}, {
  timestamps: true,
});

const Subscription: Model<ISubscription> = mongoose.models.Subscription || mongoose.model<ISubscription>('Subscription', SubscriptionSchema);

export default Subscription;
