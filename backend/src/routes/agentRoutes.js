import { Router } from 'express';
import {
  plan,
  approve,
  execute,
  replan,
  getGoalLogs,
} from '../controllers/agentController.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authMiddleware);

router.post('/plan', asyncHandler(plan));
router.post('/approve', asyncHandler(approve));
router.post('/execute', asyncHandler(execute));
router.post('/replan', asyncHandler(replan));
router.get('/logs/:goalId', asyncHandler(getGoalLogs));

export default router;

