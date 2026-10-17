import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { Navigate } from 'react-router-dom';
import { Button } from '../../components/ui/button';
import { LogIn, AlertCircle, AlertTriangle, Building2, Scale, Lock, Sun, Moon } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { LoadingScreen } from '../../components/common/LoadingScreen';
import { LegalLinks } from '../../components/common/LegalLinks';

export default function Login() {
  const { user, login, authNotice } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // If user is authenticated AND has a role
  if (user && user.role) {
    return <Navigate to={`/${user.role.toLowerCase()}`} replace />;
  }

  if (isLoggingIn) {
    return <LoadingScreen message="Authenticating credentials..." />;
  }

  const handleLogin = async () => {
    try {
      setError(null);
      setIsLoggingIn(true);
      await login();
      setIsLoggingIn(false);
    } catch (err: any) {
      console.error("Caught login error in component:", err);
      if (err?.code === 'auth/invalid-api-key') {
        setError("Firebase configuration error: Invalid API key. Please check your environment variables.");
      } else if (err?.code === 'auth/unauthorized-domain') {
        setError("Firebase configuration error: Unauthorized domain. Please add this preview URL to your Firebase Console under Authentication > Settings > Authorized domains.");
      } else if (err?.code === 'auth/popup-closed-by-user') {
        setError("Sign-in popup was closed before completing the login.");
      } else {
        setError(err?.message || "Failed to sign in with Google.");
      }
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-[#181818] text-slate-900 dark:text-[#f5f5f5] transition-colors animate-page-enter">
      {/* Header */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 dark:border-[#333333] bg-white dark:bg-[#181818] px-6 lg:px-8">
        <div className="flex items-center gap-2 font-medium text-slate-900 dark:text-[#f5f5f5]">
          <Building2 className="h-5 w-5 text-slate-900 dark:text-[#f47b32]" />
          <span>RNS First Grade College (Autonomous)</span>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle visual theme"
          className="inline-flex items-center justify-center p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#282828] border border-slate-200 dark:border-[#333333] transition-colors"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex flex-1 flex-col items-center justify-center p-6 lg:p-8 animate-slide-up">
        <div className="grid w-full max-w-5xl gap-12 lg:grid-cols-2 lg:gap-24 items-center">
          
          {/* Institutional Context */}
          <div className="flex flex-col space-y-6 animate-slide-up-delay-1">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-slate-900 dark:bg-[#262626] text-white border border-transparent dark:border-[#383838]">
              <Scale className="h-6 w-6 text-white dark:text-[#f47b32]" />
            </div>
            <div className="space-y-4">
              <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-[#ffffff] sm:text-4xl lg:text-5xl">
                Discipline Monitoring System
              </h1>
              <p className="text-lg text-slate-600 dark:text-[#CDCDCD] leading-relaxed max-w-lg">
                The centralized portal for managing, reviewing, and responding to academic and behavioral cases. 
                Access is strictly restricted to authorized students, faculty, and committee members.
              </p>
            </div>
            
            <ul className="space-y-3 text-sm mt-4">
              <li className="flex items-center gap-2 text-slate-600 dark:text-[#CDCDCD]">
                <Lock className="h-4 w-4 text-slate-400 dark:text-[#f47b32]" />
                Single Sign-On (SSO) via institutional Google accounts
              </li>
              <li className="flex items-center gap-2 text-slate-600 dark:text-[#CDCDCD]">
                <Lock className="h-4 w-4 text-slate-400 dark:text-[#f47b32]" />
                Role-based access control and encrypted auditing
              </li>
            </ul>
          </div>

          {/* Login Card */}
          <div className="flex flex-col">
            <div className="rounded-xl border border-slate-200 dark:border-[#333333] bg-white dark:bg-[#1e1e1e] p-6 sm:p-8 shadow-sm">
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900 dark:text-[#ffffff]">Sign In</h2>
                  <p className="mt-1 text-sm text-slate-500 dark:text-[#CDCDCD]">Authenticate using your college credentials.</p>
                </div>

                {authNotice && (
                  <div
                    role="alert"
                    className={`rounded-md p-4 border ${
                      authNotice.kind === 'warning'
                        ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/50'
                        : 'bg-red-50 dark:bg-red-950/30 border-red-100 dark:border-red-900/50'
                    }`}
                  >
                    <div className="flex">
                      {authNotice.kind === 'warning' ? (
                        <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
                      )}
                      <div className="ml-3">
                        <h3
                          className={`text-sm font-medium ${
                            authNotice.kind === 'warning'
                              ? 'text-amber-800 dark:text-amber-300'
                              : 'text-red-800 dark:text-red-300'
                          }`}
                        >
                          {authNotice.title}
                        </h3>
                        <div
                          className={`mt-1 text-sm ${
                            authNotice.kind === 'warning'
                              ? 'text-amber-700 dark:text-amber-200'
                              : 'text-red-700 dark:text-red-200'
                          }`}
                        >
                          <p>{authNotice.message}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {error && (
                  <div className="rounded-md bg-red-50 dark:bg-red-950/30 p-4 border border-red-100 dark:border-red-900/50">
                    <div className="flex">
                      <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0" aria-hidden="true" />
                      <div className="ml-3">
                        <h3 className="text-sm font-medium text-red-800 dark:text-red-300">Authentication Failed</h3>
                        <div className="mt-1 text-sm text-red-700 dark:text-red-200">
                          <p>{error}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                
                <Button 
                  className="w-full py-6 text-base font-medium shadow-sm transition-all dark:bg-[#ffffff] dark:text-[#2A2A2A] dark:hover:bg-gray-100 font-semibold" 
                  onClick={handleLogin}
                  disabled={isLoggingIn}
                >
                  <LogIn className="mr-2 h-5 w-5" />
                  {isLoggingIn ? 'Authenticating...' : 'Continue with Google'}
                </Button>
                
                <div className="text-center">
                  <p className="text-xs text-slate-400 dark:text-[#CDCDCD] leading-relaxed">
                    By signing in, you acknowledge that all activities on this system are monitored and audited for compliance purposes.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-[#333333] bg-white dark:bg-[#181818] py-8">
        <div className="mx-auto max-w-7xl px-6 lg:px-8">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="flex flex-col items-center gap-1 sm:items-start">
              <p className="text-sm font-medium text-slate-900 dark:text-[#ffffff]">RNS First Grade College (Autonomous)</p>
              <p className="text-xs text-slate-500 dark:text-[#CDCDCD]">Dr. Vishnuvardhan Road, Channasandra, R R Nagar, Bengaluru</p>
            </div>
            <LegalLinks />
          </div>
          <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-slate-100 dark:border-[#333333] pt-6 sm:flex-row">
            <p className="text-xs text-slate-400 dark:text-[#CDCDCD]">
              &copy; {new Date().getFullYear()} RNS First Grade College. All rights reserved.
            </p>
            <p className="text-xs text-slate-400 dark:text-[#CDCDCD]">
              Discipline Monitoring System v1.0.0
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
