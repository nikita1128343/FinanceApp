import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { jwtSecret } from '../config/jwt.js';

// Расширенный запрос: после проверки токена кладём сюда id пользователя
export interface AuthRequest extends Request {
  userId?: string;
}

// Middleware: пропускает только запросы с валидным JWT-токеном
export const protect = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Нет токена: доступ запрещён' });
    return;
  }

  const token = header.split(' ')[1];

  try {
    const decoded = jwt.verify(token, jwtSecret()) as { id: string };
    req.userId = decoded.id;
    next(); // токен хороший — пропускаем запрос дальше
  } catch {
    res.status(401).json({ message: 'Токен недействителен или истёк' });
  }
};
