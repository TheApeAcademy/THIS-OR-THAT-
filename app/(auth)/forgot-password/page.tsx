"use client";

import { Suspense, useActionState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { requestPasswordResetAction, type ResetActionState } from "@/lib/actions/auth";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { MailIcon, AlertIcon, CheckIcon } from "@/components/ui/icons";
import { SPRING_BOUNCY } from "@/lib/motion";

const initialState: ResetActionState = {};

function ForgotPasswordForm() {
  const [state, formAction, isPending] = useActionState(requestPasswordResetAction, initialState);

  if (state?.sent) {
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
          If an account exists for that address, we sent a link to reset your password.
        </p>
        <Link href="/login" className="mt-4 font-medium text-accent">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <h1 className="page-title mb-2 !text-[36px]">Reset your <span className="serif-or">password.</span></h1>
      <p className="text-sm text-text-secondary">
        Enter the email on your account and we&rsquo;ll send you a reset link.
      </p>
      <FormField
        label="Email"
        icon={<MailIcon size={18} />}
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="you@example.com"
      />
      {state?.error && (
        <motion.p
          initial={{ x: 0 }}
          animate={{ x: [0, -6, 6, -4, 4, 0] }}
          transition={{ duration: 0.4 }}
          className="flex items-center gap-2 rounded-lg border border-danger/20 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          <AlertIcon size={16} />
          {state.error}
        </motion.p>
      )}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Sending…" : "Send reset link"}
      </Button>
      <p className="text-center text-sm text-text-secondary">
        <Link href="/login" className="font-medium text-accent">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense>
      <ForgotPasswordForm />
    </Suspense>
  );
}
