import { Compass } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-linear-to-br from-sky to-canvas px-5 py-10 text-ink">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 inline-flex items-center gap-2.5 text-xl font-bold">
          <span className="flex rounded-xl bg-brand p-1.5 text-white">
            <Compass className="h-5 w-5" aria-hidden="true" />
          </span>
          CareerOS
        </Link>
        <section className="card rounded-3xl p-6 shadow-float sm:p-8" aria-labelledby="auth-title">
          <h1 id="auth-title" className="text-3xl font-medium tracking-tight">
            {title}
          </h1>
          <p className="mt-2 mb-6 text-sm leading-relaxed text-ink-soft">{subtitle}</p>
          {children}
        </section>
        <div className="mt-6 text-center text-sm text-ink-soft">{footer}</div>
      </div>
    </main>
  );
}

interface AuthFieldProps {
  label: string;
  id: string;
  type?: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
  autoComplete?: string;
}

export function AuthField({ label, id, type = "text", value, placeholder, onChange, autoComplete }: AuthFieldProps) {
  return (
    <label htmlFor={id} className="mb-4 flex flex-col gap-1.5 text-sm font-semibold">
      {label}
      <input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        autoComplete={autoComplete}
        onChange={(event) => onChange(event.target.value)}
        className="field font-normal"
      />
    </label>
  );
}

export function AuthButton({
  children,
  loading,
  type = "submit",
}: {
  children: ReactNode;
  loading?: boolean;
  type?: "submit" | "button";
}) {
  return (
    <button type={type} disabled={loading} className="btn btn-primary mt-2 w-full py-3">
      {loading ? "One moment…" : children}
    </button>
  );
}

export function AuthLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-semibold text-brand-deep hover:text-ink">
      {children}
    </Link>
  );
}
