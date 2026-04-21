import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { login, pinLogin, clearError } from '../../store/authSlice';
import toast from 'react-hot-toast';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [showPinLogin, setShowPinLogin] = useState(false);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isLoading, error } = useSelector((state) => state.auth);

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error('Please enter email and password');
      return;
    }
    try {
      const result = await dispatch(login({ email, password }));
      if (login.fulfilled.match(result)) {
        toast.success('Login successful');
        navigate('/');
      }
    } catch (err) {
      toast.error(err.message || 'Login failed');
    }
  };

  const handlePinLogin = async () => {
    if (!pin || pin.length < 4) {
      toast.error('Please enter a valid PIN (4-6 digits)');
      return;
    }
    try {
      const result = await dispatch(pinLogin(pin));
      if (pinLogin.fulfilled.match(result)) {
        toast.success('Login successful');
        navigate('/');
      }
    } catch (err) {
      toast.error(err.message || 'PIN login failed');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="bg-primary-600 p-8 text-center">
          <h1 className="text-3xl font-bold text-white">SmartPOS</h1>
          <p className="text-primary-100 mt-2">Point of Sale System</p>
        </div>

        <div className="p-8">
          {!showPinLogin ? (
            <>
              <h2 className="text-2xl font-semibold text-slate-800 mb-6">Welcome Back</h2>
              <form onSubmit={handleEmailLogin}>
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
                <div className="mb-6">
                  <label className="block text-slate-600 mb-2">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input-field"
                    placeholder="Enter your password"
                  />
                </div>
                {error && <p className="text-red-500 mb-4">{error}</p>}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-primary w-full py-3"
                >
                  {isLoading ? 'Logging in...' : 'Login'}
                </button>
              </form>
              <button
                onClick={() => setShowPinLogin(true)}
                className="w-full mt-4 text-primary-600 hover:text-primary-700 font-medium"
              >
                Use PIN Login
              </button>
            </>
          ) : (
            <>
              <h2 className="text-2xl font-semibold text-slate-800 mb-6">PIN Login</h2>
              <div className="mb-6">
                <label className="block text-slate-600 mb-2">Enter your PIN</label>
                <input
                  type="password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="input-field text-center text-2xl tracking-widest font-mono"
                  placeholder="••••"
                  maxLength={6}
                  autoFocus
                />
              </div>
              {error && <p className="text-red-500 mb-4">{error}</p>}
              <button
                onClick={handlePinLogin}
                disabled={isLoading || pin.length < 4}
                className="btn-primary w-full py-3"
              >
                {isLoading ? 'Logging in...' : 'Login with PIN'}
              </button>
              <button
                onClick={() => {
                  setShowPinLogin(false);
                  setPin('');
                  dispatch(clearError());
                }}
                className="w-full mt-4 text-primary-600 hover:text-primary-700 font-medium"
              >
                Use Email Login
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
