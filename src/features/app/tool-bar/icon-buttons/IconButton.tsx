import React from 'react';

type IconButtonProps = {
  children: React.ReactNode;
  label: string;
  ariaLabel?: string;
  disabled?: boolean;
};

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ children, label, ariaLabel, disabled = false, ...props }, ref) => (
    <button
      ref={ref}
      type="button"
      className="square_button --md"
      aria-label={ariaLabel || label}
      title={label}
      disabled={disabled}
      style={{
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
      }}
      {...props}
    >
      {children}
    </button>
  )
);

IconButton.displayName = 'IconButton';
