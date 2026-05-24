import mongoose, { Schema, Document, Model } from 'mongoose';

export interface ISettings extends Document {
  baseBankBalance: number;
  baseCashBalance: number;
  monthlyTargetBudget: number;
  createdAt: Date;
  updatedAt: Date;
}

const SettingsSchema = new Schema<ISettings>({
  baseBankBalance: { type: Number, required: true, default: 300000 },
  baseCashBalance: { type: Number, required: true, default: 15000 },
  monthlyTargetBudget: { type: Number, required: true, default: 100000 }
}, {
  timestamps: true
});

const Settings: Model<ISettings> = mongoose.models.Settings || mongoose.model<ISettings>('Settings', SettingsSchema);

export default Settings;
