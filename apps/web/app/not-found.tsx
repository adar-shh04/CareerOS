import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-linear-to-br from-sky to-canvas px-6 text-center">
      <h1 className="text-4xl font-medium tracking-tight text-ink">There&apos;s nothing at this address</h1>
      <p className="max-w-md text-base text-ink-soft">The link may be old, or the page may have moved.</p>
      <Link href="/" className="btn btn-primary">
        Go to CareerOS
      </Link>
    </main>
  );
}
