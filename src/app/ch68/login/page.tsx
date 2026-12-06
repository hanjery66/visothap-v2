"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient, useSession } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ShieldAlert, AlertCircle, User, Lock, Loader2 } from "lucide-react";
import Link from "next/link";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/ch68";
  const { data: session } = useSession();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Debug logs for login page
  useEffect(() => {
    console.log("Login Page - pathname:", window.location.pathname);
    console.log("Login Page - callbackUrl:", callbackUrl);
    console.log("Login Page - session:", session);
  }, [callbackUrl, session]);

  useEffect(() => {
    if (session) {
      console.log("Login Page - Redirecting to:", callbackUrl);
      router.replace(callbackUrl);
    }
  }, [session, router, callbackUrl]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError("Please enter both Username and Password.");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const { error: signInError } = await authClient.signIn.username({
        username: username.trim(),
        password: password,
      });

      if (signInError) {
        setError(
          signInError.message ||
          "Login failed. Please verify your credentials.",
        );
        setLoading(false);
      } else {
        // Direct navigation to admin / callbackUrl ensures fresh cookies and avoids race conditions
        window.location.href = callbackUrl;
      }
    } catch (err: any) {
      setError(
        err?.message || "A system error occurred. Please try again later.",
      );
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-[420px] bg-white border border-zinc-200/80 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.08)] rounded-[4px] p-8 sm:p-10 relative overflow-hidden">
      {/* Decorative top accent bar */}
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary/60 via-primary to-primary/60" />

      {/* Brand logo & header */}
      <div className="flex flex-col items-center text-center mb-8">
        <div className="w-14 h-14 rounded-[4px] bg-primary/10 border border-primary/20 flex items-center justify-center shadow-xs mb-4">
          <Lock size={26} strokeWidth={2} className="text-primary" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-primary">
          LOGIN TO VISOTHAP
        </h1>

      </div>

      {/* Form content */}
      <form onSubmit={handleLogin} className="flex flex-col gap-5">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-medium rounded-[4px] flex items-center gap-2">
            <AlertCircle size={15} strokeWidth={2} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col gap-1.5 text-left">
          <label
            htmlFor="username"
            className="text-[11px] font-semibold text-zinc-600 uppercase tracking-wider px-0.5"
          >
            Username
          </label>
          <div className="relative group">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-zinc-400 group-focus-within:text-primary transition-colors pointer-events-none">
              <User size={16} strokeWidth={2} />
            </span>
            <Input
              id="username"
              type="text"
              autoComplete="username"
              placeholder="Username..."
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full pl-10 pr-3.5 h-11 rounded-[4px] border-zinc-200 bg-zinc-50/60 text-sm focus-visible:bg-white focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15 transition-all duration-200"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5 text-left">
          <label
            htmlFor="password"
            className="text-[11px] font-semibold text-zinc-600 uppercase tracking-wider px-0.5"
          >
            Password
          </label>
          <div className="relative group">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-zinc-400 group-focus-within:text-primary transition-colors pointer-events-none">
              <Lock size={16} strokeWidth={2} />
            </span>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Password..."
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-10 pr-3.5 h-11 rounded-[4px] border-zinc-200 bg-zinc-50/60 text-sm focus-visible:bg-white focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/15 transition-all duration-200"
            />
          </div>
        </div>

        <div className="flex justify-center pt-1">
          <Link
            href="/"
            className="text-sm text-zinc-500 hover:text-primary font-medium underline underline-offset-4 transition-colors cursor-pointer"
          >
            Back home
          </Link>
        </div>

        <Button
          type="submit"
          disabled={loading}
          className="w-full h-11 rounded-[4px] font-semibold text-sm shadow-sm shadow-primary/25 hover:shadow-md hover:shadow-primary/30 transition-all"
        >
          {loading ? (
            <Loader2 size={20} className="animate-spin -ml-1" />
          ) : (
            "Login"
          )}
        </Button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-gradient-to-br from-zinc-50 via-white to-red-50/40">
      <Suspense
        fallback={
          <div className="w-full max-w-[420px] bg-white border border-zinc-200/80 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.08)] p-8 sm:p-10 rounded-[4px] h-[450px] flex items-center justify-center text-sm text-zinc-400">
            Loading login layout...
          </div>
        }
      >
        <LoginForm />
      </Suspense>
    </div>
  );
}
