import styles from "./button.module.css";
import {
  motion,
  Transition,
  Target,
  TargetAndTransition,
  VariantLabels,
} from "motion/react";

import Spinner from "../spinner/Spinner";

import { CSSProperties, forwardRef, ReactNode } from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon?: ReactNode;
  withIcon?: boolean;
  loading?: boolean;
  hashpopup?:
    | boolean
    | "grid"
    | "false"
    | "true"
    | "menu"
    | "listbox"
    | "tree"
    | "dialog"
    | undefined;
  role?: "menu-item";
  expanded?: boolean;
  controls?: string;
  primary?: boolean;
  style?: CSSProperties;
  size: "sm" | "md" | "lg";
  active?: boolean;
  rotate?: "";
}

interface MotionButtonProps extends ButtonProps {
  layout?: boolean | "position" | "size" | "preserve-aspect";
  layoutId?: string;
  initial?: boolean | Target | VariantLabels;
  animate?: boolean | VariantLabels | TargetAndTransition;
  transition?: Transition;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      label,
      icon,
      withIcon,
      type = "button",
      hashpopup,
      expanded,
      loading,
      controls,
      onClick,
      primary,
      style,
      size,
      disabled,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        className={`${styles.button} ${styles[`--${size}`]} ${
          primary ? styles.primary : ""
        } ${withIcon ? styles[`withIcon--${size}`] : ""}`}
        onClick={onClick}
        aria-haspopup={hashpopup}
        aria-expanded={expanded}
        aria-controls={controls}
        disabled={disabled}
        style={style}
        {...props}
      >
        {icon}
        {label}
        {loading && (
          <span className={styles.spinnerWrapper}>
            <Spinner
              size="sm"
              style={{
                border: primary
                  ? "2px solid hsl(180, 3%, 11%)"
                  : "2px solid var(--clr-text-base)",
                borderBottomColor: "transparent",
              }}
            />
          </span>
        )}
      </button>
    );
  }
);

Button.displayName = "Button";

export const ListButton = forwardRef<HTMLButtonElement, ButtonProps>(
  function ListButton(
    {
      label,
      icon,
      hashpopup,
      expanded,
      controls,
      onClick,
      style,
      size,
      disabled,
      ...props
    },
    ref
  ) {
    return (
      <button
        ref={ref}
        className={`${styles.button} ${styles.ListButton} ${
          styles[`--${size}`]
        }`}
        onClick={onClick}
        aria-haspopup={hashpopup}
        aria-expanded={expanded}
        aria-controls={controls}
        disabled={disabled}
        style={style}
        {...props}
      >
        {icon}
        {label}
      </button>
    );
  }
);

export const GhostButton = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      label,
      hashpopup,
      expanded,
      onClick,
      disabled,
      style,
      size,
      active,
      ...rest
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        className={
          active
            ? `${styles.button} ${styles.ghost} ${styles.active} ${
                styles[`--ghost--${size}`]
              }`
            : `${styles.button} ${styles.ghost} ${styles[`--ghost--${size}`]}`
        }
        onClick={onClick}
        aria-label={label}
        aria-haspopup={hashpopup}
        aria-expanded={expanded}
        disabled={disabled}
        style={style}
        {...rest}
      >
        {label}
      </button>
    );
  }
);

export const IconButton = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { label, icon, hashpopup, expanded, onClick, size, disabled, ...rest },
    ref
  ) => {
    return (
      <button
        ref={ref}
        className={`${styles.button} ${styles[`icon--${size}`]}`}
        onClick={onClick}
        aria-haspopup={hashpopup}
        aria-expanded={expanded}
        disabled={disabled}
        {...rest}
      >
        <span className="visually-hidden">{label}</span>
        {icon}
      </button>
    );
  }
);

IconButton.displayName = "IconButton";

export const MotionButton = forwardRef<HTMLButtonElement, MotionButtonProps>(
  (
    {
      label,
      icon,
      withIcon,
      hashpopup,
      expanded,
      disabled,
      onClick,
      layout,
      layoutId,
      initial,
      animate,
      transition,
      style,
      primary,
      size,
    },
    ref
  ) => {
    return (
      <motion.button
        ref={ref}
        className={`${styles.button} ${styles[`--${size}`]} ${
          primary ? styles.primary : ""
        } ${withIcon ? styles[`withIcon--${size}`] : ""}`}
        style={style}
        onClick={onClick}
        initial={initial}
        animate={animate}
        transition={transition}
        layout={layout}
        layoutId={layoutId}
        aria-haspopup={hashpopup}
        aria-expanded={expanded}
        disabled={disabled}
      >
        {icon}
        {label}
      </motion.button>
    );
  }
);

MotionButton.displayName = "MotionButton";

export function MotionIconButton({
  label,
  icon,
  hashpopup,
  expanded,
  disabled,
  onClick,
  layout,
  layoutId,
  initial,
  animate,
  transition,
  style,
  size,
}: MotionButtonProps) {
  return (
    <motion.button
      className={`${styles.button} ${styles[`icon--${size}`]}`}
      onClick={onClick}
      style={style}
      initial={initial}
      animate={animate}
      transition={transition}
      layout={layout}
      layoutId={layoutId}
      aria-haspopup={hashpopup}
      aria-expanded={expanded}
      disabled={disabled}
    >
      <span className="visually-hidden">{label}</span>
      {icon}
    </motion.button>
  );
}
