import { PageTransition } from "@/components/ui/page-transition";

/** Same outline as a console page: header, toolbar, then rows. */
export default function ConsoleLoading() {
  return (
    <PageTransition>
      <div className="flex animate-pulse flex-col gap-6" role="status" aria-label="Loading page">
        <div className="space-y-3">
          <div className="h-8 w-56 rounded-lg bg-mint" />
          <div className="h-4 w-80 max-w-full rounded bg-mint-soft" />
        </div>
        <div className="h-10 w-full max-w-md rounded-full bg-mint-soft" />
        {[1, 2, 3, 4].map((row) => (
          <div key={row} className="card h-24" />
        ))}
      </div>
    </PageTransition>
  );
}
