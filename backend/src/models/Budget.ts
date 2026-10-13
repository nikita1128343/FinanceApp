import mongoose, { Schema, Document } from 'mongoose';

export interface IBudget extends Document {
  userId: mongoose.Types.ObjectId;
  categoryId: mongoose.Types.ObjectId;
  limit: number;
  month: Date;
}

const BudgetSchema = new Schema<IBudget>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    limit: {
      type: Number,
      required: [true, 'Лимит обязателен'],
      min: [0, 'Лимит не может быть отрицательным'],
    },
    month: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Один бюджет на категорию за месяц
BudgetSchema.index({ userId: 1, categoryId: 1, month: 1 }, { unique: true });

export default mongoose.model<IBudget>('Budget', BudgetSchema);