import { Router } from 'express';
import {
  getCategories,
  createCategory,
  deleteCategory,
  setBudget,
  getBudget,
} from '../controllers/categoryController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/', getCategories);
router.post('/', createCategory);
router.delete('/:id', deleteCategory);
router.put('/:id/budget', setBudget);
router.get('/:id/budget', getBudget);

export default router;