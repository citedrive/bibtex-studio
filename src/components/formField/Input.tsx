import {
  CSSProperties,
  ChangeEvent,
  KeyboardEvent,
  FocusEvent,
  InputHTMLAttributes,
  forwardRef,
} from "react";
import styles from "./formField.module.css";

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  id: string;
  name?: string;
  type: "text" | "email" | "password";
  value?: string;
  defaultValue?: string;
  placeholder?: string;
  autoFocus?: boolean;
  autoComplete?: string;
  disabled?: boolean;
  size: "sm" | "md" | "lg";
  utilityClass?: string;
  style?: CSSProperties;
  onChange?: (e: ChangeEvent<HTMLInputElement>) => void;
  onBlur?: (e: FocusEvent<HTMLInputElement>) => void;
  onKeyDown?: (e: KeyboardEvent<HTMLInputElement>) => void;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      id,
      name,
      type,
      value,
      defaultValue,
      placeholder,
      autoFocus = false,
      autoComplete,
      disabled,
      size,
      utilityClass,
      style,
      onChange,
      onBlur,
      ...props
    },
    ref
  ) => (
    <input
      ref={ref}
      id={id}
      type={type}
      name={name}
      defaultValue={defaultValue}
      value={value}
      placeholder={placeholder}
      autoFocus={autoFocus}
      autoComplete={autoComplete}
      disabled={disabled}
      onChange={onChange}
      onBlur={onBlur}
      className={`${styles.Input} ${styles[`--${size}`]}${
        utilityClass ? ` ${utilityClass}` : ""
      }`}
      style={style}
      {...props}
    />
  )
);
