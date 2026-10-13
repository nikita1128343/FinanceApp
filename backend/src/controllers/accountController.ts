import { Response } from 'express';
import Account from '../models/Account.js';
import { AuthRequest } from '../middleware/auth.js';

// GET /accounts — все счета пользователя
export const getAccounts = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const accounts = await Account.find({ userId: req.userId }).sort({ createdAt: -1 });
    res.json(accounts);
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};

// POST /accounts — создать счёт (ВИ №7)
export const createAccount = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, currency, balance } = req.body;

    if (!name) {
      res.status(400).json({ message: 'Название счёта обязательно' });
      return;
    }

    const account = await Account.create({
      userId: req.userId,
      name,
      currency: currency || 'RUB',
      balance: balance || 0,
    });

    res.status(201).json(account);
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};

// DELETE /accounts/:id — удалить счёт
export const deleteAccount = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const account = await Account.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!account) {
      res.status(404).json({ message: 'Счёт не найден' });
      return;
    }
    res.json({ message: 'Счёт удалён' });
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};

// POST /accounts/transfer — перевод между счетами (ВИ №8)
export const transfer = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { fromAccountId, toAccountId, amount } = req.body;

    if (!fromAccountId || !toAccountId || !amount || amount <= 0) {
      res.status(400).json({ message: 'Укажите корректные данные для перевода' });
      return;
    }
    if (fromAccountId === toAccountId) {
      res.status(400).json({ message: 'Нельзя перевести на тот же счёт' });
      return;
    }

    const fromAccount = await Account.findOne({ _id: fromAccountId, userId: req.userId });
    const toAccount = await Account.findOne({ _id: toAccountId, userId: req.userId });

    if (!fromAccount || !toAccount) {
      res.status(404).json({ message: 'Один из счетов не найден' });
      return;
    }

    // ВИ №8, альтернативный сценарий: недостаточно средств
    if (fromAccount.balance < amount) {
      res.status(400).json({ message: 'Недостаточно средств на счёте' });
      return;
    }

    fromAccount.balance -= amount;
    toAccount.balance += amount;
    await fromAccount.save();
    await toAccount.save();

    res.json({ message: 'Перевод выполнен', fromAccount, toAccount });
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};