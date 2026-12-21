import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import accountRoutes from './routes/accountRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';
import receiptRoutes from './routes/receiptRoutes.js';

dotenv.config();

const app = express();

// Промежуточное ПО (middleware)
app.use(cors());
app.use(express.json());

// Проверочный маршрут (health check)
app.get('/', (req, res) => {
  res.json({ message: 'Finance App API is running 🚀' });
});

// Открытые маршруты авторизации
app.use('/', authRoutes);

// Защищённые маршруты (ТЗ п. 4.5, 6.3)
app.use('/accounts', accountRoutes);
app.use('/categories', categoryRoutes);
app.use('/transactions', transactionRoutes);
app.use('/receipts', receiptRoutes);

// Запуск
const PORT = Number(process.env.PORT || 5000);
const HOST = process.env.FINANCE_HOST || '0.0.0.0';

const start = async () => {
  await connectDB();
  app.listen(PORT, HOST, () => {
    console.log(`🚀 Server started on http://${HOST}:${PORT}`);
  });
};

start();
