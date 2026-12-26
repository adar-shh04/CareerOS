/** Tells demo visitors what they are looking at. */
export function DemoBanner() {
  return (
    <p className="mb-8 rounded-xl border border-mint-line bg-mint px-4 py-2.5 text-center text-sm text-ink">
      This is a demo with made-up data. Your copy is private and is deleted after 24 hours.{" "}
      <a
        href="https://github.com/adar-shh04/CareerOS"
        target="_blank"
        rel="noopener noreferrer"
        className="font-semibold text-brand-deep underline underline-offset-2"
      >
        Run your own
      </a>
    </p>
  );
}
