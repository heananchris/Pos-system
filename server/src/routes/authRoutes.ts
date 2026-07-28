import { Router } from 'express';
import { register, login, pinLogin, getProfile, getUsers, updateUser, deleteUser } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.post('/register', authenticate, register);
router.post('/login', login);
router.post('/pin-login', pinLogin);
router.get('/me', authenticate, getProfile);
router.get('/profile', authenticate, getProfile);
router.get('/users', authenticate, getUsers);
router.put('/users/:id', authenticate, updateUser);
router.delete('/users/:id', authenticate, deleteUser);

export default router;
