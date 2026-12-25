import { Send } from "lucide-react";
import Link from "next/link";

import type { TrackedApplication } from "@/lib/api";

/** Position of each stop on the route, in percent of the drawing area. */
const STOPS = [
  { status: "saved", label: "Saved", x: 10, y: 78 },
  { status: "applied", label: "Applied", x: 30, y: 54 },
  { status: "screening", label: "Screening", x: 50, y: 64 },
  { status: "interview", label: "Interview", x: 70, y: 36 },
  { status: "offer", label: "Offer", x: 90, y: 22 },
] as const;

const ROUTE_PATH =
  "M0,84 C4,84 6,80 10,78 S22,54 30,54 S42,66 50,64 S62,38 70,36 S84,26 90,22 S97,14 100,12";

/**
 * The landing page's flight path, drawn from real applications: one stop per
 * stage, with the plane at the furthest stage the user has reached.
 */
export function CareerRoute({ applications }: { applications: TrackedApplication[] }) {
  const stops = STOPS.map((stop) => ({
    ...stop,
    count: applications.filter((app) => app.status === stop.status).length,
  }));
  const furthest = [...stops].reverse().find((stop) => stop.count > 0);
  const summary = furthest
    ? `Your furthest application is at ${furthest.label.toLowerCase()}.`
    : "Track your first application to set off.";

  return (
    <section aria-labelledby="route-title" className="card flex flex-col overflow-hidden">
      <div className="flex items-start justify-between gap-4 p-6 pb-0">
        <div>
          <h2 id="route-title" className="text-xl font-medium tracking-tight text-ink">
            Your route
          </h2>
          <p className="mt-1 text-sm text-ink-soft">{summary}</p>
        </div>
        <Link href="/applications" className="btn btn-secondary btn-sm">
          Open applications
        </Link>
      </div>

      <div className="relative h-36 sm:h-44" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <clipPath id="route-travelled">
            <rect x="0" y="0" width={furthest?.x ?? 0} height="100" />
          </clipPath>
          <path
            d={ROUTE_PATH}
            fill="none"
            stroke="var(--color-line-strong)"
            strokeWidth="2"
            strokeDasharray="6 6"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d={ROUTE_PATH}
            clipPath="url(#route-travelled)"
            fill="none"
            stroke="var(--color-brand)"
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {stops.map((stop) => {
          const isFurthest = stop.status === furthest?.status;
          const passed = furthest !== undefined && stop.x < furthest.x;
          return (
            <span
              key={stop.status}
              style={{ left: `${String(stop.x)}%`, top: `${String(stop.y)}%` }}
              className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full ${
                isFurthest
                  ? "h-11 w-11 bg-coral text-white"
                  : passed
                    ? "h-4 w-4 border-3 border-brand bg-surface"
                    : "h-4 w-4 border-2 border-line-strong bg-surface"
              }`}
            >
              {isFurthest && <Send className="h-5 w-5" />}
            </span>
          );
        })}
      </div>

      <dl className="grid grid-cols-5 border-t border-line bg-mint-soft/60 py-4 text-center">
        {stops.map((stop) => (
          <div key={stop.status} className="flex flex-col-reverse">
            <dt className="text-2xs text-ink-soft sm:text-sm">{stop.label}</dt>
            <dd className="text-2xl font-medium text-ink">{stop.count}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
