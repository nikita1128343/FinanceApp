import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { AuthRequest } from '../middleware/auth.js';

// Генерация JWT-токена на 7 дней
const generateToken = (userId: string): string => {
  const secret = process.env.JWT_SECRET || 'finance_app_secret_key_2026';
  return jwt.sign({ id: userId }, secret, { expiresIn: '7d' });
};

// Публичная версия пользователя (без пароля и PIN-хеша)
const publicUser = (user: any) => ({
  id: user._id,
  email: user.email,
  name: user.name,
  hasPin: Boolean(user.pin),
});

// POST /register — ВИ №1
export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, name, password } = req.body;

    if (!email || !name || !password) {
      res.status(400).json({ message: 'Заполните все поля: email, имя и пароль' });
      return;
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      res.status(409).json({ message: 'Этот email уже зарегистрирован. Попробуйте войти.' });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({ email, name, password: hashedPassword });
    const token = generateToken(user._id.toString());

    res.status(201).json({ token, user: publicUser(user) });
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};

// POST /login — ФТ.01
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ message: 'Введите email и пароль' });
      return;
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      res.status(401).json({ message: 'Неверный email или пароль' });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      res.status(401).json({ message: 'Неверный email или пароль' });
      return;
    }

    const token = generateToken(user._id.toString());
    res.json({ token, user: publicUser(user) });
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};

// POST /user/pin — установить/изменить PIN (ФТ.01), PIN хранится как bcrypt-хеш
export const setPin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { pin } = req.body;

    if (!pin || !/^\d{4}$/.test(pin)) {
      res.status(400).json({ message: 'PIN должен состоять из 4 цифр' });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash(pin, salt);
    await User.findByIdAndUpdate(req.userId, { pin: hashed });

    res.json({ message: 'PIN установлен' });
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};

// POST /user/verify-pin — проверка PIN при входе в приложение
export const verifyPin = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { pin } = req.body;
    const user = await User.findById(req.userId);

    if (!user || !user.pin) {
      res.status(404).json({ message: 'PIN не установлен' });
      return;
    }

    const ok = await bcrypt.compare(pin || '', user.pin);
    if (!ok) {
      res.status(401).json({ message: 'Неверный PIN' });
      return;
    }

    res.json({ valid: true });
  } catch (error) {
    res.status(500).json({ message: 'Ошибка сервера', error });
  }
};