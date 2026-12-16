import type { ButtonHTMLAttributes, Ref } from "react";
import s from "./ui.module.css";

type Variant = "primary" | "quiet" | "plain" | "danger";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "normal" | "small";
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant = "primary",
  size = "normal",
  className,
  type = "button",
  ...rest
}: ButtonProps) {
  const classes = [s.button, s[variant], size === "small" ? s.small : "", className ?? ""].join(
    " ",
  );
  return <button type={type} className={classes} {...rest} />;
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  ref?: Ref<HTMLButtonElement>;
}

export function IconButton({ label, className, type = "button", ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`${s.iconButton} ${className ?? ""}`}
      {...rest}
    />
  );
}
