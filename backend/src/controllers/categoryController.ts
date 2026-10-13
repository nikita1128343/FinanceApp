import { Response } from 'express';
import Category from '../models/Category.js';
import Budget from '../models/Budget.js';
import { AuthRequest } from '../middleware/auth.js';

// GET /categories — все категории пользователя
export const getCategories = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const categories = await Category.find({ userId: req.userId }).sort({ name: 1 });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};

// POST /categories — создать категорию
export const createCategory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, type, icon } = req.body;

    if (!name || !type) {
      res.status(400).json({ message: 'Название и тип категории обязательны' });
      return;
    }
    if (!['income', 'expense'].includes(type)) {
      res.status(400).json({ message: 'Тип должен быть income или expense' });
      return;
    }

    const category = await Category.create({
      userId: req.userId,
      name,
      type,
      icon: icon || 'category',
    });

    res.status(201).json(category);
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};

// DELETE /categories/:id — удалить категорию
export const deleteCategory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const category = await Category.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!category) {
      res.status(404).json({ message: 'Категория не найдена' });
      return;
    }
    res.json({ message: 'Категория удалена' });
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};

// PUT /categories/:id/budget — установить бюджет на месяц (ВИ №3)
export const setBudget = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { limit, month } = req.body;

    if (limit === undefined || limit < 0) {
      res.status(400).json({ message: 'Лимит должен быть больше или равен нулю' });
      return;
    }

    const category = await Category.findOne({ _id: req.params.id, userId: req.userId });
    if (!category) {
      res.status(404).json({ message: 'Категория не найдена' });
      return;
    }

    const budgetDate = month ? new Date(month) : new Date();
    budgetDate.setDate(1);
    budgetDate.setHours(0, 0, 0, 0);

    const budget = await Budget.findOneAndUpdate(
      { userId: req.userId, categoryId: req.params.id, month: budgetDate },
      { limit },
      { upsert: true, new: true }
    );

    res.json(budget);
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};

// GET /categories/:id/budget — получить бюджет категории
export const getBudget = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const budget = await Budget.findOne({ userId: req.userId, categoryId: req.params.id }).sort({ month: -1 });
    res.json(budget || { limit: 0 });
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};