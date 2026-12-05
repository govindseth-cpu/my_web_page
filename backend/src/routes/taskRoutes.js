import { Router } from 'express';
import { listTasks, updateTask } from '../controllers/taskController.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authMiddleware);

router.get('/', asyncHandler(listTasks));
router.patch('/:id', asyncHandler(updateTask));

export default router;

