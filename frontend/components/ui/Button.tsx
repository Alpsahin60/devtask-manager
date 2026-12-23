type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-strong',
  secondary: 'border border-edge bg-surface text-ink hover:bg-sunken',
  quiet: 'text-accent hover:bg-sunken',
  danger: 'bg-danger text-on-danger hover:opacity-90',
};

export const buttonClass = (variant: Variant = 'secondary'): string =>
  `inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded px-4 font-semibold aria-disabled:cursor-default aria-disabled:opacity-60 ${VARIANTS[variant]}`;

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  /** Blocks further clicks but keeps the button focusable. */
  isBusy?: boolean;
}

export const Button = ({
  variant,
  isBusy,
  className = '',
  onClick,
  type = 'button',
  ...props
}: ButtonProps) => (
  <button
    {...props}
    type={type}
    aria-disabled={isBusy || undefined}
    onClick={isBusy ? (event) => event.preventDefault() : onClick}
    className={`${buttonClass(variant)} ${className}`}
  />
);

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  ref?: React.Ref<HTMLButtonElement>;
}

export const IconButton = ({ label, className = '', ...props }: IconButtonProps) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={`grid h-9 w-9 shrink-0 place-items-center rounded text-muted hover:bg-sunken hover:text-ink ${className}`}
    {...props}
  />
);
