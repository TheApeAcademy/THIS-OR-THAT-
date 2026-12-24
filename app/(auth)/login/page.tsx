"use client";

import { Suspense, useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { signInAction, type AuthActionState } from "@/lib/actions/auth";
import { Button } from "@/components/ui/Button";
import { PasskeySignInButton } from "@/components/PasskeySignInButton";
import { FormField } from "@/components/ui/FormField";
import { MailIcon, LockIcon, AlertIcon } from "@/components/ui/icons";

const initialState: AuthActionState = {};

function LoginForm() {
  const [state, formAction, isPending] = useActionState(signInAction, initialState);
  const next = useSearchParams().get("next");
  const signupHref = next ? `/signup?next=${encodeURIComponent(next)}` : "/signup";

  return (
    <form action={formAction} className="flex flex-1 flex-col gap-2.5">
      <div className="mb-3">
        <h1 className="page-title !text-[40px]">
          Welcome <span className="serif-or">back.</span>
        </h1>
        <p className="mt-2 text-[15px] text-text-secondary">Your DNA has been waiting.</p>
      </div>
      {next && <input type="hidden" name="next" value={next} />}
      <FormField
        label="Email"
        icon={<MailIcon size={18} />}
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@example.com"
      />
      <FormField
        label="Password"
        icon={<LockIcon size={18} />}
        name="password"
        type="password"
        required
        autoComplete="current-password"
        placeholder="••••••••"
      />
      {state?.error && (
        <motion.p
          initial={{ x: 0 }}
          animate={{ x: [0, -6, 6, -4, 4, 0] }}
          transition={{ duration: 0.4 }}
          className="flex items-center gap-2 rounded-[14px] bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          <AlertIcon size={16} />
          {state.error}
        </motion.p>
      )}
      <Link href="/forgot-password" className="-mt-1 text-right text-sm text-text-secondary">
        Forgot password?
      </Link>
      <Button type="submit" disabled={isPending}>
        {isPending ? "Signing in…" : "Sign in"}
      </Button>
      <PasskeySignInButton next={next} />
      <p className="mt-auto pt-10 text-center text-sm text-text-secondary">
        New here?{" "}
        <Link href={signupHref} className="font-semibold text-text-primary">
          Create an account
        </Link>
      </p>
    </form>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
