import { useId, type AnchorHTMLAttributes, type ButtonHTMLAttributes, type ComponentPropsWithRef, type ReactNode, type SelectHTMLAttributes } from 'react';

type ActionVariant = 'primary' | 'secondary' | 'tertiary';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ActionVariant;
  loading?: boolean;
  loadingLabel?: string;
};

export function Button({ variant = 'primary', loading = false, loadingLabel = 'Working…', disabled, children, className = '', type = 'button', ...props }: ButtonProps) {
  return <button {...props} type={type} className={`action action--${variant} ${className}`}
    disabled={disabled || loading} aria-busy={loading || undefined}>
    {loading && <span className="action-spinner" aria-hidden="true" />}
    {loading ? loadingLabel : children}
  </button>;
}

export function ActionLink({ variant = 'tertiary', className = '', ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: ActionVariant }) {
  return <a {...props} className={`action action--${variant} ${className}`} />;
}

type FieldState = 'valid' | 'invalid';
type InputFieldProps = ComponentPropsWithRef<'input'> & { label: string; state?: FieldState; message?: string };

export function InputField({ label, state, message, ...props }: InputFieldProps) {
  const id = useId();
  const describedBy = [props['aria-describedby'], message && id].filter(Boolean).join(' ');
  return <label className="control" data-state={state}>
    <span id={`${id}-label`}>{label}</span>
    <span className="control-input">
      <input {...props} aria-labelledby={props['aria-labelledby'] ?? `${id}-label`} aria-invalid={state === 'invalid' || props['aria-invalid']} aria-describedby={describedBy || undefined} />
      {state && <span className="control-mark" aria-hidden="true">{state === 'valid' ? '✓' : '!'}</span>}
    </span>
    {message && <span id={id} className="control-message" aria-live="polite">{message}</span>}
  </label>;
}

export function SelectField({ label, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  return <label className="control"><span>{label}</span><select {...props}>{children}</select></label>;
}

export type StatusTone = 'success' | 'warning' | 'error' | 'info' | 'inactive';
export type StatusVariant = 'badge' | 'subtle' | 'plain';

export function Status({ tone, variant = 'badge', children }: { tone: StatusTone; variant?: StatusVariant; children: ReactNode }) {
  return <span className="status" data-tone={tone} data-variant={variant}><span aria-hidden="true" />{children}</span>;
}

export function PageLoading() {
  return <section className="workspace-section" role="status">
    <p>Loading workspace…</p>
    <div className="loading-placeholder" aria-hidden="true">
      <span /><span /><span />
    </div>
  </section>;
}
