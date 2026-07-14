'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import { Mail, Lock, Loader2, ShieldAlert, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function SignUpPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    // If user is already logged in, redirect to home
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        router.push('/');
      }
    });
  }, [router]);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match');
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });
      if (error) throw error;
      
      if (data?.session) {
        triggerToast('Account created successfully!');
        setTimeout(() => router.push('/'), 1500);
      } else {
        triggerToast('Account created successfully! You can now sign in.');
        setTimeout(() => router.push('/signin'), 1500);
      }
      setEmail('');
      setPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to sign up');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-zinc-50 font-sans">
      {/* Toast Alert */}
      {showToast && (
        <div className="fixed top-5 right-5 bg-zinc-900 text-white text-[10px] font-bold uppercase tracking-wider py-3 px-4 rounded-xl shadow-lg border border-zinc-800 z-50 animate-slide-in-right">
          {toastMessage}
        </div>
      )}

      {/* Back button */}
      <div className="p-6">
        <Link
          href="/"
          className="inline-flex items-center space-x-1.5 text-zinc-500 hover:text-zinc-900 text-xs font-semibold transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </Link>
      </div>

      <main className="flex-grow flex items-center justify-center p-6">
        <div className="w-full max-w-[420px] bg-white border border-zinc-200/80 rounded-2xl shadow-xl p-8 space-y-6">
          
          {/* Logo / Title */}
          <div className="text-center space-y-2">
            <div className="inline-flex w-10 h-10 rounded-xl bg-zinc-900 items-center justify-center shadow-md mb-2">
              <span className="text-white font-bold text-sm tracking-tight">FC</span>
            </div>
            <h1 className="text-xl font-bold text-zinc-900">Create your Account</h1>
            <p className="text-xs text-zinc-400 font-semibold">Join Fishcrawl V1 to start mapping user journeys</p>
          </div>

          <form onSubmit={handleSignUp} className="space-y-4">
            
            {/* Email Field */}
            <div>
              <label className="block text-[9px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">Email Address</label>
              <div className="relative">
                <input
                  type="email"
                  required
                  placeholder="name@example.com"
                  className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-100 focus:outline-none rounded-xl py-2.5 pl-10 pr-4 text-xs placeholder-zinc-400 text-zinc-900 transition-colors shadow-sm"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Mail className="w-4 h-4 text-zinc-400 absolute left-3 top-3.5" />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label className="block text-[9px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">Password</label>
              <div className="relative">
                <input
                  type="password"
                  required
                  placeholder="Create password"
                  className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-100 focus:outline-none rounded-xl py-2.5 pl-10 pr-4 text-xs placeholder-zinc-400 text-zinc-900 transition-colors shadow-sm"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-3.5" />
              </div>
            </div>

            {/* Confirm Password Field */}
            <div>
              <label className="block text-[9px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">Confirm Password</label>
              <div className="relative">
                <input
                  type="password"
                  required
                  placeholder="Re-enter password"
                  className="w-full bg-zinc-50 border border-zinc-200 focus:border-zinc-300 focus:ring-1 focus:ring-zinc-100 focus:outline-none rounded-xl py-2.5 pl-10 pr-4 text-xs placeholder-zinc-400 text-zinc-900 transition-colors shadow-sm"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-3.5" />
              </div>
            </div>

            {/* Error Message */}
            {errorMsg && (
              <div className="bg-red-50 border border-red-100 rounded-xl p-3 text-red-600 text-xs font-semibold flex items-center space-x-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-400 text-white font-bold text-[10px] uppercase tracking-wider py-3.5 rounded-xl flex items-center justify-center space-x-2 transition-all active:scale-95 shadow-md cursor-pointer"
            >
              {loading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /><span>Creating Account...</span></>
              ) : (
                <span>Sign Up</span>
              )}
            </button>

          </form>

          <div className="text-center pt-2">
            <p className="text-xs text-zinc-400 font-semibold">
              Already have an account?{' '}
              <Link href="/signin" className="text-zinc-900 hover:underline font-bold transition-all">
                Sign In
              </Link>
            </p>
          </div>

        </div>
      </main>
    </div>
  );
}
