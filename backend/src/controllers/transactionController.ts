import { Response } from 'express';
import Transaction from '../models/Transaction.js';
import Account from '../models/Account.js';
import { AuthRequest } from '../middleware/auth.js';

// GET /transactions — история операций с подстановкой названий
export const getTransactions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const transactions = await Transaction.find({ userId: req.userId })
      .populate('categoryId', 'name type')
      .populate('accountId', 'name currency')
      .sort({ date: -1 });
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};

// POST /transactions — создать транзакцию (ВИ №2)
export const createTransaction = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { accountId, categoryId, type, amount, date, note } = req.body;

    // Валидация (ТЗ п. 6.3)
    if (!accountId || !categoryId || !type || !amount) {
      res.status(400).json({ message: 'Заполните все обязательные поля' });
      return;
    }
    if (!['income', 'expense'].includes(type)) {
      res.status(400).json({ message: 'Тип должен быть income или expense' });
      return;
    }
    if (amount <= 0) {
      res.status(400).json({ message: 'Сумма должна быть больше нуля' });
      return;
    }

    const transaction = await Transaction.create({
      userId: req.userId,
      accountId,
      categoryId,
      type,
      amount,
      date: date || new Date(),
      note,
    });

    // Обновляем баланс счёта: доход плюсует, расход минусует
    const balanceChange = type === 'income' ? amount : -amount;
    await Account.findByIdAndUpdate(accountId, { $inc: { balance: balanceChange } });

    res.status(201).json(transaction);
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};

// PUT /transactions/:id — редактировать (с пересчётом балансов)
export const updateTransaction = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const transaction = await Transaction.findOne({ _id: req.params.id, userId: req.userId });
    if (!transaction) {
      res.status(404).json({ message: 'Транзакция не найдена' });
      return;
    }

    // Откатываем старое влияние на баланс
    const oldChange = transaction.type === 'income' ? -transaction.amount : transaction.amount;
    await Account.findByIdAndUpdate(transaction.accountId, { $inc: { balance: oldChange } });

    const { accountId, categoryId, type, amount, date, note } = req.body;
    transaction.accountId = accountId || transaction.accountId;
    transaction.categoryId = categoryId || transaction.categoryId;
    transaction.type = type || transaction.type;
    transaction.amount = amount || transaction.amount;
    transaction.date = date ? new Date(date) : transaction.date;
    transaction.note = note !== undefined ? note : transaction.note;
    await transaction.save();

    // Применяем новое влияние на баланс
    const newChange = transaction.type === 'income' ? transaction.amount : -transaction.amount;
    await Account.findByIdAndUpdate(transaction.accountId, { $inc: { balance: newChange } });

    res.json(transaction);
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};

// DELETE /transactions/:id — удалить (с откатом баланса)
export const deleteTransaction = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const transaction = await Transaction.findOne({ _id: req.params.id, userId: req.userId });
    if (!transaction) {
      res.status(404).json({ message: 'Транзакция не найдена' });
      return;
    }

    const balanceChange = transaction.type === 'income' ? -transaction.amount : transaction.amount;
    await Account.findByIdAndUpdate(transaction.accountId, { $inc: { balance: balanceChange } });

    await transaction.deleteOne();
    res.json({ message: 'Транзакция удалена' });
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};