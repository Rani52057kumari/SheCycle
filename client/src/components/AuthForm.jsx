import { useState } from 'react';
import { Eye, EyeOff, Heart } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthForm({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault(); setError('');
    const form = new FormData(event.currentTarget);
    const name = String(form.get('name') || '').trim();
    const email = String(form.get('email') || '').trim();
    const password = String(form.get('password') || '');
    const confirmPassword = String(form.get('confirmPassword') || '');
    if (isRegister && password !== confirmPassword) return setError('Your passwords do not match.');
    setBusy(true);
    try {
      if (isRegister) await register({ name, email, password }); else await login({ email, password });
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (requestError) { setError(requestError.userMessage || 'Unable to continue right now.'); }
    finally { setBusy(false); }
  }
  return <div className="auth-page"><Link className="brand auth-brand" to="/"><span className="brand-mark">S</span> SheCycle</Link><section className="auth-card"><div className="auth-flower"><Heart size={20} /></div><span className="eyebrow">A gentler way to tune in</span><h1>{isRegister ? 'Start your journey' : 'Welcome back'}</h1><p>{isRegister ? 'Create your private SheCycle space.' : 'Your cycle notes and insights are right here.'}</p>
    <form onSubmit={submit} className="auth-form">{isRegister && <label>Full name<input required name="name" autoComplete="name" minLength="2" maxLength="80" placeholder="Your name" /></label>}<label>Email address<input required name="email" type="email" autoComplete="email" maxLength="254" placeholder="you@example.com" /></label><label>Password<div className="password-field"><input required name="password" type={showPassword ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={isRegister ? 10 : 1} placeholder={isRegister ? 'At least 10 characters' : 'Your password'} /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((value) => !value)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>{isRegister && <label>Confirm password<input required name="confirmPassword" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Enter your password again" /></label>}{error && <p className="form-error" role="alert">{error}</p>}<button className="button auth-submit" disabled={busy}>{busy ? 'Please wait…' : isRegister ? 'Create my account' : 'Log in'}</button></form>
    <p className="auth-switch">{isRegister ? 'Already have an account?' : 'New to SheCycle?'} <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Log in' : 'Create an account'}</Link></p><p className="auth-footnote">Your information is private and belongs to you.</p>
  </section></div>;
}
