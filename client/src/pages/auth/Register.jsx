import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { register } from '../../store/authSlice';
import toast from 'react-hot-toast';

export default function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [role, setRole] = useState('cashier');
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isLoading, error } = useSelector((state) => state.auth);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!name || !email || !password || !pin) {
      toast.error('Please fill in all fields');
      return;
    }

    if (pin.length < 4 || pin.length > 6) {
      toast.error('PIN must be 4-6 digits');
      return;
    }

    try {
      const result = await dispatch(register({ name, email, password, pin, role }));
      if (register.fulfilled.match(result)) {
        toast.success('Registration successful');
        navigate('/');
      }
    } catch (err) {
      toast.error(err.message || 'Registration failed');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="bg-primary-600 p-8 text-center">
          <h1 className="text-3xl font-bold text-white">SmartPOS</h1>
          <p className="text-primary-100 mt-2">Register New Account</p>
        </div>

        <div className="p-8">
          <h2 className="text-2xl font-semibold text-slate-800 mb-6">Create Account</h2>
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label className="block text-slate-600 mb-2">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-field"
                placeholder="Enter your name"
              />
            </div>
            <div className="mb-4">
              <label className="block text-slate-600 mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="Enter your email"
              />
            </div>
            <div className="mb-4">
              <label className="block text-slate-600 mb-2">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
                placeholder="Enter password (min 6 chars)"
              />
            </div>
            <div className="mb-4">
              <label className="block text-slate-600 mb-2">PIN (4-6 digits)</label>
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="input-field font-mono"
                placeholder="Enter PIN"
                maxLength={6}
              />
            </div>
<div className="mb-6">
              <label className="block text-slate-600 mb-2">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="input-field"
              >
                <option value="cashier">Cashier</option>
                <option value="sale">Sale</option>
                <option value="warehouse">Warehouse</option>
                <option value="purchase">Purchase</option>
                <option value="accounting">Accounting</option>
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            {error && <p className="text-red-500 mb-4">{error}</p>}
            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full py-3"
            >
              {isLoading ? 'Registering...' : 'Register'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
