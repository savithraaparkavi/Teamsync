import React, { useState } from 'react';
import { api, setToken } from '../lib/api';
import { User, UserRole } from '../types';
import { GraduationCap, LogIn, UserPlus, ShieldAlert } from 'lucide-react';

interface AuthPageProps {
  onAuthSuccess: (user: User) => void;
}

export default function AuthPage({ onAuthSuccess }: AuthPageProps) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('member');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        const response = await api.post<{ user: User; token: string }>('/auth/login', {
          email,
          password,
        });
        setToken(response.token);
        onAuthSuccess(response.user);
      } else {
        const response = await api.post<{ user: User; token: string }>('/auth/signup', {
          email,
          password,
          name,
          role,
        });
        setToken(response.token);
        onAuthSuccess(response.user);
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const fillQuickCredentials = (emailStr: string, passStr: string) => {
    setEmail(emailStr);
    setPassword(passStr);
    setIsLogin(true);
  };

  return (
    <div id="auth-container" className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-slate-950 p-4 transition-colors bg-dot-pattern">
      <div className="absolute inset-0 bg-grid-pattern opacity-30 pointer-events-none"></div>
      
      <div id="auth-card" className="w-full max-w-md bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl shadow-md p-8 relative z-10 transition-colors">
        
        {/* Logo Header */}
        <div className="flex flex-col items-center mb-8">
          <div className="h-12 w-12 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-sm mb-3">
            <GraduationCap size={28} />
          </div>
          <h1 className="text-2xl font-bold font-display text-gray-900 dark:text-white tracking-tight">
            TeamSync <span className="text-indigo-600 font-sans text-sm font-medium">Campus Edition</span>
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-xs text-center mt-1 font-sans">
            Academic group projects and hackathons contribution board
          </p>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-gray-200 dark:border-slate-800 mb-6">
          <button
            id="login-tab-btn"
            type="button"
            className={`flex-1 pb-3 text-sm font-medium border-b-2 text-center transition-colors ${
              isLogin
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700'
            }`}
            onClick={() => {
              setIsLogin(true);
              setError('');
            }}
          >
            Log In
          </button>
          <button
            id="register-tab-btn"
            type="button"
            className={`flex-1 pb-3 text-sm font-medium border-b-2 text-center transition-colors ${
              !isLogin
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700'
            }`}
            onClick={() => {
              setIsLogin(false);
              setError('');
            }}
          >
            Create Account
          </button>
        </div>

        {/* Error Callout */}
        {error && (
          <div className="mb-5 p-3 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 rounded-lg text-xs flex items-start gap-2 animate-fade-in">
            <ShieldAlert size={16} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Credentials Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <>
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-1">
                  Full Name
                </label>
                <input
                  id="signup-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Sarah Jenkins"
                  className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-1">
                  Default Team Role
                </label>
                <select
                  id="signup-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm transition-colors"
                >
                  <option value="member">Team Member</option>
                  <option value="lead">Project Lead</option>
                  <option value="mentor">Faculty Mentor (Read-only)</option>
                </select>
                <p className="text-[10px] text-gray-400 mt-1 pl-1">
                  Mentors have read-only access to help evaluate contributions without modifying boards.
                </p>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-1">
              Campus Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. member@example.com"
              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-1">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-slate-800 bg-white dark:bg-slate-950 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm transition-colors"
            />
          </div>

          <button
            id="auth-submit-btn"
            type="submit"
            disabled={loading}
            className="w-full mt-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <span className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
            ) : isLogin ? (
              <>
                <LogIn size={16} />
                <span>Log In</span>
              </>
            ) : (
              <>
                <UserPlus size={16} />
                <span>Create Account</span>
              </>
            )}
          </button>
        </form>

        {/* Quick Test Logins Header */}
        <div className="mt-8 pt-6 border-t border-gray-200 dark:border-slate-800 text-center">
          <p className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3">
            Campus Seed Demo Logins (Password: <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-1 py-0.5 rounded">password</span>)
          </p>
          <div className="flex flex-col gap-2">
            <button
              id="demo-lead-btn"
              onClick={() => fillQuickCredentials('lead@example.com', 'password')}
              className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/30 hover:bg-indigo-100 dark:hover:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-lg text-xs font-medium text-left flex justify-between items-center transition-all cursor-pointer"
            >
              <span>Alex Chen (Team Lead)</span>
              <span className="text-[10px] text-indigo-500">lead@example.com</span>
            </button>
            <button
              id="demo-member-btn"
              onClick={() => fillQuickCredentials('member@example.com', 'password')}
              className="px-3 py-1.5 bg-sky-50 dark:bg-sky-950/30 hover:bg-sky-100 dark:hover:bg-sky-950/60 text-sky-700 dark:text-sky-300 rounded-lg text-xs font-medium text-left flex justify-between items-center transition-all cursor-pointer"
            >
              <span>Sarah Jenkins (Member)</span>
              <span className="text-[10px] text-sky-500">member@example.com</span>
            </button>
            <button
              id="demo-mentor-btn"
              onClick={() => fillQuickCredentials('mentor@example.com', 'password')}
              className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded-lg text-xs font-medium text-left flex justify-between items-center transition-all cursor-pointer"
            >
              <span>Dr. Miller (Faculty Mentor - Read-Only)</span>
              <span className="text-[10px] text-emerald-500">mentor@example.com</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
