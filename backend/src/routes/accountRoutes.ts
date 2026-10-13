import { Router } from 'express';
import { getAccounts, createAccount, deleteAccount, transfer } from '../controllers/accountController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect); // всё ниже — только с JWT-токеном

router.get('/', getAccounts);
router.post('/', createAccount);
router.post('/transfer', transfer);
router.delete('/:id', deleteAccount);

export default router;