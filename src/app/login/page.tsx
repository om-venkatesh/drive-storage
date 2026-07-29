"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { HardDrive } from "lucide-react";

export default function LoginPage() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);
  const supabase = createClient();
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (isSignUp) {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }

      if (!data.session) {
        setLoading(false);
        setCheckEmail(true);
        return;
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }
    }

    router.push("/");
  }

  return (
    <div className="flex items-center justify-center h-screen bg-zinc-50">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center">
            <HardDrive className="w-5 h-5 text-white" />
          </div>
          <span className="text-lg font-semibold text-zinc-900">
            Drive Clone
          </span>
        </div>

        <div className="bg-white p-8 rounded-xl shadow-sm border border-zinc-200">
          {checkEmail ? (
            <div className="text-center py-4">
              <p className="text-sm text-zinc-900 font-medium mb-1">
                Check your email
              </p>
              <p className="text-sm text-zinc-500">
                We sent a confirmation link to{" "}
                <span className="font-medium">{email}</span>. Click it to
                activate your account, then sign in.
              </p>
              <button
                onClick={() => {
                  setCheckEmail(false);
                  setIsSignUp(false);
                }}
                className="text-sm text-indigo-600 hover:underline mt-4"
              >
                Back to sign in
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <h1 className="text-xl font-semibold text-zinc-900">
                  {isSignUp ? "Create an account" : "Welcome back"}
                </h1>
                <p className="text-sm text-zinc-500 mt-1">
                  {isSignUp
                    ? "Sign up to start storing your files"
                    : "Sign in to access your files"}
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-zinc-600">
                  Email
                </label>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="border border-zinc-200 rounded-lg px-3 py-2 text-sm text-zinc-900 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
                  required
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-zinc-600">
                  Password
                </label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="border border-zinc-200 rounded-lg px-3 py-2 text-sm text-zinc-900 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
                  required
                />
              </div>

              {error && (
                <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="bg-indigo-600 text-white rounded-lg py-2.5 text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50 mt-2"
              >
                {loading
                  ? "Please wait..."
                  : isSignUp
                    ? "Create account"
                    : "Sign in"}
              </button>

              <p
                className="text-sm text-zinc-500 text-center cursor-pointer hover:text-zinc-700 transition-colors"
                onClick={() => setIsSignUp(!isSignUp)}
              >
                {isSignUp
                  ? "Already have an account? Sign in"
                  : "New here? Create an account"}
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}