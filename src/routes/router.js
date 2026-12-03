
import { Router } from 'express';
import ejsRoutes from './ejs-routes.js';
import apiRoutes from './api-routes.js';
import authRouter from './auth.js';
import adminRouter from './admin.js';

const router = Router();

// Website routes
router.use('/', ejsRoutes);

// API routes
router.use('/api', apiRoutes);

// Authentication routes
router.use('/', authRouter);

// Admin routes
router.use('/admin', adminRouter);

export default router;
