import { Router } from 'express';
import { register, login, setPin, verifyPin } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

// Открытые маршруты авторизации
router.post('/register', register);
router.post('/login', login);

// Защищённые маршруты PIN-кода
router.post('/user/pin', protect, setPin);
router.post('/user/verify-pin', protect, verifyPin);

export default router;