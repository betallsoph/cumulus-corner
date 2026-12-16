import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  block?: boolean;
  children: ReactNode;
}

/** Standard kiosk button: real button element, min height 64px (except lang). */
export function Button({
  variant = "primary",
  block = false,
  className = "",
  type = "button",
  children,
  ...rest
}: ButtonProps) {
  const classes = [
    "pos-btn",
    variant === "primary" ? "roomio-button bg-blue-200" : "",
    variant === "secondary" ? "roomio-button-white pos-btn--secondary" : "",
    variant === "ghost" ? "roomio-button-white pos-btn--ghost" : "",
    block ? "pos-btn--block" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}