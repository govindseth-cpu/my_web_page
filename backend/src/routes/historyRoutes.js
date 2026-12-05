import { Router } from 'express';
import { getHistory } from '../controllers/historyController.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authMiddleware);

router.get('/', asyncHandler(getHistory));

export default router;

