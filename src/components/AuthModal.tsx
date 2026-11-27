import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { X, User, ShieldCheck, KeyRound } from 'lucide-react';
import {
  ASSIGNABLE_DEPARTMENTS,
  CITY_WARDS,
} from '../types';
import type {
  AuthConfigStatus,
  AuthUser,
  CityWard,
  MunicipalDepartment,
  UserRole,
} from '../types';
import { fetchAuthConfig, loginAccount, signupAccount } from '../utils/api';

export type AuthMode = 'login' | 'signup';

interface AuthModalProps {
  initialMode?: AuthMode;
  initialRole?: UserRole;
  contextNotice?: string | null;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export function AuthModal({
  initialMode = 'login',
  initialRole = 'citizen',
  contextNotice,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [role, setRole] = useState<UserRole>(initialRole);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ward, setWard] = useState<CityWard>('Maple Ward');
  const [department, setDepartment] = useState<MunicipalDepartment>('Public Works - Paving');
  const [accessCode, setAccessCode] = useState('');

  const [authConfig, setAuthConfig] = useState<AuthConfigStatus | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAuthConfig()
      .then((cfg) => {
        if (active) setAuthConfig(cfg);
      })
      .catch(() => {
        // Non-fatal; server still enforces on submit
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'signup') {
      if (name.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
      if (role === 'employee' && accessCode.trim().length < 4) {
        setError(
          authConfig?.employeeBootstrapRequired
            ? 'Set a Crew Access Code of at least 6 characters.'
            : 'Enter your municipal employee access code.'
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const result =
        mode === 'login'
          ? await loginAccount({
              role,
              email: email.trim(),
              password,
            })
          : await signupAccount({
              role,
              name: name.trim(),
              email: email.trim(),
              password,
              ward: role === 'citizen' ? ward : undefined,
              department: role === 'employee' ? department : undefined,
              accessCode: role === 'employee' ? accessCode.trim() : undefined,
            });
      onAuthenticated(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="auth-modal-title" className="font-display text-xl font-bold text-slate-900">
              {mode === 'login' ? 'Sign In to CivicLedger' : 'Create a CivicLedger Account'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Choose your Citizen or Municipal Employee portal below
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
            aria-label="Close sign in dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {contextNotice && (
            <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs font-medium text-blue-900">
              {contextNotice}
            </div>
          )}

          {/* Mode Toggle: Sign In vs Create Account */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Two Account Role Options: Citizen vs Municipal Employee */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Account Type
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setRole('citizen');
                  setError(null);
                }}
                aria-pressed={role === 'citizen'}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  role === 'citizen'
                    ? 'bg-blue-50/80 border-blue-700 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <User
                    className={`w-4 h-4 ${role === 'citizen' ? 'text-blue-700' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span>Citizen</span>
                </div>
                <p className="mt-1 text-xs text-slate-500 leading-snug">
                  Report street issues, verify hazards, and post field notes.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRole('employee');
                  setError(null);
                }}
                aria-pressed={role === 'employee'}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  role === 'employee'
                    ? 'bg-blue-50/80 border-blue-700 text-slate-900'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <ShieldCheck
                    className={`w-4 h-4 ${role === 'employee' ? 'text-blue-700' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span>Employee</span>
                </div>
                <p className="mt-1 text-xs text-slate-500 leading-snug">
                  Municipal crew &amp; triage desk access to dispatch and resolve.
                </p>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={role === 'employee' ? 'e.g., Marcus Vance' : 'e.g., Elena Rostova'}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
            )}

            {mode === 'signup' && role === 'citizen' && (
              <div>
                <label htmlFor="auth-ward" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Home Neighborhood Ward
                </label>
                <select
                  id="auth-ward"
                  value={ward}
                  onChange={(e) => setWard(e.target.value as CityWard)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  {CITY_WARDS.map((w) => (
                    <option key={w} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {mode === 'signup' && role === 'employee' && (
              <div>
                <label htmlFor="auth-dept" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Municipal Department
                </label>
                <select
                  id="auth-dept"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value as MunicipalDepartment)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  {ASSIGNABLE_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                {role === 'employee' ? 'Municipal Work Email' : 'Email Address'}
              </label>
              <input
                id="auth-email"
                type="email"
                required
                maxLength={120}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={role === 'employee' ? 'crew@cityworks.gov' : 'resident@example.com'}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={mode === 'signup' ? 8 : 1}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter your password'}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            {mode === 'signup' && role === 'employee' && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <label
                  htmlFor="auth-access-code"
                  className="flex items-center gap-1.5 text-xs font-semibold text-slate-800"
                >
                  <KeyRound className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>
                    {authConfig?.employeeBootstrapRequired
                      ? 'First-Run Setup: Create Team Crew Access Code'
                      : 'Municipal Crew Access Code'}
                  </span>
                </label>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {authConfig?.employeeBootstrapRequired
                    ? 'No employee account exists yet. Choose a team access code (6+ characters) to claim the first employee account and protect future staff signups.'
                    : 'Enter the municipal staff verification code issued by your department supervisor.'}
                </p>
                <input
                  id="auth-access-code"
                  type="password"
                  required
                  minLength={authConfig?.employeeBootstrapRequired ? 6 : 1}
                  maxLength={64}
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  placeholder={
                    authConfig?.employeeBootstrapRequired
                      ? 'Choose crew access code (6+ characters)'
                      : 'Enter crew access code'
                  }
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
            )}

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {submitting
                ? mode === 'login'
                  ? 'Signing In...'
                  : 'Creating Account...'
                : mode === 'login'
                ? `Sign In as ${role === 'employee' ? 'Employee' : 'Citizen'}`
                : `Create ${role === 'employee' ? 'Employee' : 'Citizen'} Account`}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
