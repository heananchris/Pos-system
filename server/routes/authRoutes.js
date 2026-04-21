import express from 'express';
import { body } from 'express-validator';
import { 
  register, 
  login, 
  pinLogin, 
  getMe, 
  updateProfile, 
  updatePin,
  getAllUsers,
  updateUser,
  deleteUser 
} from '../controllers/authController.js';
import { protect, adminOnly } from '../middleware/auth.js';

const router = express.Router();

router.post('/register', [
  body('name').notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('pin').isLength({ min: 4, max: 6 }).withMessage('PIN must be 4-6 digits')
], register);

router.post('/login', [
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required')
], login);

router.post('/pin-login', [
  body('pin').notEmpty().withMessage('PIN is required')
], pinLogin);

router.get('/me', protect, getMe);

router.put('/profile', protect, [
  body('name').notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required')
], updateProfile);

router.put('/pin', protect, [
  body('pin').isLength({ min: 4, max: 6 }).withMessage('PIN must be 4-6 digits')
], updatePin);

router.get('/users', protect, adminOnly, getAllUsers);

router.put('/users/:id', protect, adminOnly, updateUser);

router.delete('/users/:id', protect, adminOnly, deleteUser);

export default router;
