"use client";

import { Suspense, useActionState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { signUpAction, type AuthActionState } from "@/lib/actions/auth";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { UsernameField } from "@/components/UsernameField";
import { MailIcon, LockIcon, AlertIcon, CheckIcon } from "@/components/ui/icons";
import { SPRING_BOUNCY } from "@/lib/motion";

const initialState: AuthActionState = {};

function SignupForm() {
  const [state, formAction, isPending] = useActionState(signUpAction, initialState);
  const next = useSearchParams().get("next");
  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : "/login";

  if (state?.needsConfirmation) {
    return (
      <div className="glass flex flex-col items-center gap-2 rounded-xl px-6 py-8 text-center">
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={SPRING_BOUNCY}
          className="mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success"
        >
          <CheckIcon size={28} />
        </motion.div>
        <p className="text-xl font-semibold text-text-primary">Check your email</p>
        <p className="text-text-secondary">
          We sent you a confirmation link. Open it to activate your account, then come back and
          sign in.
        </p>
        <Link href={loginHref} className="mt-4 font-medium text-accent">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-1 flex-col gap-2.5">
      <div className="mb-3">
        <h1 className="page-title !text-[40px]">
          Let&rsquo;s figure <span className="serif-or">you out.</span>
        </h1>
        <p className="mt-2 text-[15px] text-text-secondary">Make an account to keep your votes and start your Preference DNA.</p>
      </div>
      {next && <input type="hidden" name="next" value={next} />}
      <UsernameField />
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
        minLength={6}
        autoComplete="new-password"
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
      <Button type="submit" disabled={isPending} className="mt-1.5">
        {isPending ? "Creating account…" : "Create account"}
      </Button>
      <p className="text-xs leading-relaxed text-text-muted">
        By signing up you agree to our{" "}
        <Link href="/terms" className="text-text-secondary underline-offset-2 hover:underline">Terms</Link>,{" "}
        <Link href="/privacy" className="text-text-secondary underline-offset-2 hover:underline">Privacy Policy</Link> and{" "}
        <Link href="/guidelines" className="text-text-secondary underline-offset-2 hover:underline">Guidelines</Link>. You must be 13 or older.
      </p>
      <p className="mt-auto pt-10 text-center text-sm text-text-secondary">
        Already have an account?{" "}
        <Link href={loginHref} className="font-semibold text-text-primary">
          Sign in
        </Link>
      </p>
    </form>
  );
}

export default function SignupPage() {
  return (
    <Suspense>
      <SignupForm />
    </Suspense>
  );
}
