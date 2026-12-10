"use client";

import { useActionState } from "react";
import { motion } from "framer-motion";
import { updatePasswordAction, type AuthActionState } from "@/lib/actions/auth";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { LockIcon, AlertIcon } from "@/components/ui/icons";

const initialState: AuthActionState = {};

export default function ResetPasswordPage() {
  const [state, formAction, isPending] = useActionState(updatePasswordAction, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <h1 className="page-title mb-2 !text-[36px]">Set a new <span className="serif-or">password.</span></h1>
      <FormField
        label="New password"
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
          className="flex items-center gap-2 rounded-lg border border-danger/20 bg-danger/10 px-4 py-3 text-sm text-danger"
        >
          <AlertIcon size={16} />
          {state.error}
        </motion.p>
      )}
      <Button type="submit" disabled={isPending}>
        {isPending ? "Saving…" : "Save password"}
      </Button>
    </form>
  );
}
