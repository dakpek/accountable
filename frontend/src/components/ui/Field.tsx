import type { InputHTMLAttributes, ReactNode, Ref, TextareaHTMLAttributes } from "react";
import s from "./ui.module.css";

interface FieldProps {
  label: string;
  htmlFor: string;
  required?: boolean;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
}

/** A label above its control, with the error under it in plain words. */
export function Field({ label, htmlFor, required, error, hint, children }: FieldProps) {
  return (
    <div className={s.field}>
      <label className={s.label} htmlFor={htmlFor}>
        {label}
        {required && (
          <span className={s.required} aria-label="required">
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <span className={s.error} role="alert" id={`${htmlFor}-error`}>
          {error}
        </span>
      ) : hint ? (
        <span className={s.hint}>{hint}</span>
      ) : null}
    </div>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  mono?: boolean;
  ref?: Ref<HTMLInputElement>;
}

export function Input({ invalid, mono, className, ...rest }: InputProps) {
  return (
    <input
      className={`${s.input} ${mono ? s.mono : ""} ${className ?? ""}`}
      aria-invalid={invalid || undefined}
      aria-errormessage={invalid && rest.id ? `${rest.id}-error` : undefined}
      {...rest}
    />
  );
}

interface AffixInputProps extends InputProps {
  prefix?: string;
  suffix?: string;
}

/** An input with "$" before it or "USD" or "%" after it. */
export function AffixInput({ prefix, suffix, invalid, ...rest }: AffixInputProps) {
  return (
    <div className={s.affix} data-invalid={invalid || undefined}>
      {prefix && <span className={s.affixText}>{prefix}</span>}
      <Input invalid={invalid} mono {...rest} />
      {suffix && <span className={s.affixText}>{suffix}</span>}
    </div>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
}

export function Textarea({ invalid, className, ...rest }: TextareaProps) {
  return (
    <textarea
      className={`${s.input} ${className ?? ""}`}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
}

export function Warning({ children }: { children: ReactNode }) {
  return (
    <div className={s.warning} role="status">
      {children}
    </div>
  );
}

export const formStyles = s;
