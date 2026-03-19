"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import { exchangeSupabaseSession, loginUser, registerUser } from "@/lib/api";
import {
  isDirectSupabaseMode,
  isSupabaseAuthEnabled,
  signInWithSupabase,
  signUpWithSupabase
} from "@/lib/supabase";
import { useAuthStore } from "@/store/auth-store";

const registerSchema = z.object({
  name: z.string().min(2, "Name is required"),
  email: z.string().email("Valid email required"),
  password: z.string().min(8, "Password must be at least 8 characters")
});

const loginSchema = registerSchema.omit({ name: true });

type RegisterValues = z.infer<typeof registerSchema>;
type LoginValues = z.infer<typeof loginSchema>;
type AuthValues = {
  name?: string;
  email: string;
  password: string;
};

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const { user, setAuth } = useAuthStore();
  const supabaseEnabled = isSupabaseAuthEnabled();
  const directSupabaseMode = isDirectSupabaseMode();
  const schema = mode === "register" ? registerSchema : loginSchema;
  const form = useForm<AuthValues>({
    resolver: zodResolver(schema) as never,
    defaultValues:
      mode === "register"
        ? { name: "", email: "", password: "" }
        : { email: "", password: "" }
  });

  useEffect(() => {
    if (user) {
      router.replace("/dashboard");
    }
  }, [router, user]);

  async function onSubmit(values: AuthValues) {
    try {
      if (supabaseEnabled) {
        if (mode === "register") {
          const session = await signUpWithSupabase(values as RegisterValues);

          if (!session) {
            toast.success("Account created in Supabase. Confirm your email, then sign in.");
            router.push("/login");
            return;
          }

          const response = await exchangeSupabaseSession(session.access_token);
          setAuth(response);
          toast.success("Account created");
          router.push("/dashboard");
          return;
        }

        const session = await signInWithSupabase(values as LoginValues);
        const response = await exchangeSupabaseSession(session.access_token);
        setAuth(response);
        toast.success("Welcome back");
        router.push("/dashboard");
        return;
      }

      const response =
        mode === "register"
          ? await registerUser(values as RegisterValues)
          : await loginUser(values as LoginValues);

      setAuth(response);
      toast.success(mode === "register" ? "Account created" : "Welcome back");
      router.push("/dashboard");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Authentication failed");
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden px-4 py-8 md:px-8 lg:py-12">
      <div className="ambient-drift ambient-orb left-[-2rem] top-12 h-40 w-40 bg-sky-300/35" />
      <div className="ambient-drift ambient-orb bottom-10 right-[-2rem] h-48 w-48 bg-orange-200/40" />

      <div className="mx-auto grid max-w-6xl gap-6 md:gap-8 lg:grid-cols-[1.08fr,0.92fr]">
        <section
          className="reveal-up relative overflow-hidden rounded-[2.4rem] border border-slate-900/10 bg-slate-950 px-6 py-8 text-white shadow-panel sm:px-8 md:px-10 md:py-12"
          style={{ ["--enter-delay" as string]: "60ms" }}
        >
          <div className="absolute inset-0 soft-grid opacity-20" />
          <div className="absolute -left-20 top-16 h-44 w-44 rounded-full bg-sky-400/20 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-56 w-56 rounded-full bg-orange-400/20 blur-3xl" />
          <div className="relative">
            <span className="badge bg-white/10 text-white/90">SyncDoc Workspace</span>
            <h1 className="mt-6 max-w-2xl font-display text-4xl font-semibold leading-tight md:text-5xl">
              Documents, chat, and AI collaboration that feels like one calm command center.
            </h1>
            <p className="mt-5 max-w-2xl text-sm text-slate-300 md:text-base">
              Write together, control access, share updates instantly, and keep AI assistance beside the work instead of in a separate tab.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {[
                { label: "Presence", value: "Live cursors" },
                { label: "Control", value: "Owner/editor/viewer" },
                { label: "AI", value: "Context-aware responses" }
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-[1.6rem] border border-white/10 bg-white/6 px-4 py-4 backdrop-blur"
                >
                  <p className="text-xs uppercase tracking-[0.22em] text-slate-400">{item.label}</p>
                  <p className="mt-2 text-sm font-medium text-white">{item.value}</p>
                </div>
              ))}
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {[
                "Realtime editing with activity awareness",
                "Room chat and uploads linked to every document",
                "Fast onboarding for solo founders and small teams",
                "A cleaner workflow than juggling docs, chat, and notes separately"
              ].map((item) => (
                <div
                  key={item}
                  className="rounded-[1.5rem] border border-white/10 bg-white/5 px-4 py-4 text-sm text-slate-200"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          className="reveal-scale panel relative overflow-hidden px-5 py-7 sm:px-6 md:px-8 md:py-10"
          style={{ ["--enter-delay" as string]: "140ms" }}
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-400 via-accent to-orange-400" />
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.22em] text-accent">
              {mode === "register" ? "Create account" : "Sign in"}
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold md:text-4xl">
              {mode === "register" ? "Start your workspace" : "Welcome back"}
            </h2>
            <p className="mt-3 max-w-md text-sm text-muted">
              {mode === "register"
                ? "Create your account and move straight into a document dashboard designed for active collaboration."
                : "Sign in to continue editing, sharing, and chatting without losing context."}
            </p>
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {[
              { label: "Docs", value: "Unlimited drafts" },
              { label: "Team", value: "Quick sharing" },
              { label: "Flow", value: "One workspace" }
            ].map((item) => (
              <div key={item.label} className="metric-card">
                <p className="text-xs uppercase tracking-[0.18em] text-muted">{item.label}</p>
                <p className="mt-2 text-sm font-semibold text-ink">{item.value}</p>
              </div>
            ))}
          </div>

          <form className="mt-8 space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            {mode === "register" ? (
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">Name</label>
                <input className="input" {...form.register("name")} placeholder="Enter your Name" />
                <p className="mt-2 text-xs text-rose-600">{form.formState.errors.name?.message}</p>
              </div>
            ) : null}

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Email</label>
              <input className="input" {...form.register("email")} placeholder="you@example.com" />
              <p className="mt-2 text-xs text-rose-600">{form.formState.errors.email?.message}</p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">Password</label>
              <input
                className="input"
                type="password"
                {...form.register("password")}
                placeholder="Minimum 8 characters"
              />
              <p className="mt-2 text-xs text-rose-600">
                {form.formState.errors.password?.message}
              </p>
            </div>

            <button className="button-primary w-full" type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting
                ? "Please wait..."
                : mode === "register"
                  ? "Create account"
                  : "Sign in"}
            </button>
          </form>

          <div className="mt-5 rounded-[1.5rem] border border-line bg-slate-50/80 px-4 py-4 text-sm text-muted">
            {supabaseEnabled ? (
              <>
                Auth is running through <span className="font-semibold text-ink">Supabase</span>
                {directSupabaseMode ? " in direct mode." : "."}
              </>
            ) : (
              <>
                Auth is running through <span className="font-semibold text-ink">SyncDoc</span> (email + password).
              </>
            )}
          </div>

          <p className="mt-6 text-sm text-muted">
            {mode === "register" ? "Already have an account?" : "Need an account?"}{" "}
            <Link className="font-semibold text-accent" href={mode === "register" ? "/login" : "/register"}>
              {mode === "register" ? "Sign in" : "Register"}
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
