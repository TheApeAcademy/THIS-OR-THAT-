import type { InputHTMLAttributes, ReactNode } from "react";

interface FormFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** Kept for call-site compatibility; the redesign's fields are icon-free. */
  icon?: ReactNode;
  /** Small mono hint under the field. */
  hint?: string;
}

// Auth.dc.html: tall, placeholder-led fields on a dark surface with a
// hairline border that turns accent on focus. The label stays in the DOM
// for screen readers and as the placeholder.
export function FormField({ label, hint, id, name, placeholder, ...rest }: FormFieldProps) {
  const inputId = id ?? name;
  const props = { ...rest };
  delete props.icon;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="sr-only">
        {label}
      </label>
      <input
        id={inputId}
        name={name}
        placeholder={props.type === "date" ? placeholder : label}
        title={placeholder && placeholder !== label ? placeholder : undefined}
        className="h-[52px] w-full rounded-[14px] border border-border bg-surface px-4 text-[15px] text-text-primary outline-none transition-colors placeholder:text-text-muted focus:border-accent"
        {...props}
      />
      {hint && <p className="px-1 text-xs text-text-muted">{hint}</p>}
    </div>
  );
}
