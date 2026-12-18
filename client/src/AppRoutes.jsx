import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, Link } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import AppShell from './components/AppShell.jsx';
import LandingPage from './pages/LandingPage.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import AddPeriod from './pages/AddPeriod.jsx';
import CalendarPage from './pages/CalendarPage.jsx';
import Notifications from './pages/Notifications.jsx';
import Chatbot from './pages/Chatbot.jsx';
import Settings from './pages/Settings.jsx';

const Analytics = lazy(() => import('./pages/Analytics.jsx'));

function AuthEntry({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="screen-state">Getting your private space ready…</div>;
  return user ? <Navigate to="/dashboard" replace /> : children;
}

function NotFound() {
  return <main className="not-found"><span className="brand-mark">S</span><h1>We couldn't find that page.</h1><p>Let's take you somewhere familiar.</p><Link className="button" to="/">Go to SheCycle</Link></main>;
}

function RouteMap() {
  return <Suspense fallback={<div className="screen-state">Opening your cycle insights…</div>}><Routes><Route path="/" element={<LandingPage />} /><Route path="/login" element={<AuthEntry><Login /></AuthEntry>} /><Route path="/register" element={<AuthEntry><Register /></AuthEntry>} /><Route element={<ProtectedRoute />}><Route element={<AppShell />}><Route path="/dashboard" element={<Dashboard />} /><Route path="/periods" element={<AddPeriod />} /><Route path="/calendar" element={<CalendarPage />} /><Route path="/analytics" element={<Analytics />} /><Route path="/notifications" element={<Notifications />} /><Route path="/chatbot" element={<Chatbot />} /><Route path="/settings" element={<Settings />} /></Route></Route><Route path="*" element={<NotFound />} /></Routes></Suspense>;
}

export default function AppRoutes() {
  return <AuthProvider><LanguageProvider><RouteMap /></LanguageProvider></AuthProvider>;
}
