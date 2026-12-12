import { clsx } from "clsx";
import type { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}

const variantClasses = {
  primary: "bg-accent-fill text-accent-contrast",
  secondary: "border border-border-strong bg-transparent text-text-primary",
  ghost: "bg-transparent text-text-primary",
  danger: "bg-danger-fill text-white",
};

const sizeClasses = {
  sm: "h-9 px-4 text-sm rounded-full",
  md: "h-12 px-5 text-[15px] rounded-full",
  lg: "h-14 px-7 text-base rounded-full",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      className={clsx(
        "tap-scale inline-flex items-center justify-center gap-2 font-semibold transition-opacity disabled:opacity-40",
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    />
  );
}
