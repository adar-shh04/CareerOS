import { Check } from "lucide-react";
import Link from "next/link";

export interface ProfileChecklistItem {
  id: string;
  label: string;
  completed: boolean;
}

interface NextStepProps {
  title: string;
  description: string;
  ctaText: string;
  ctaHref: string;
  completeness: number;
  items: ProfileChecklistItem[];
}

/** The one thing worth doing next, with profile progress until it is complete. */
export function NextStep({ title, description, ctaText, ctaHref, completeness, items }: NextStepProps) {
  return (
    <section aria-labelledby="next-step-title" className="flex flex-col rounded-2xl bg-ink p-6 text-white">
      <p className="text-sm text-sky">Next step</p>
      <h2 id="next-step-title" className="mt-1 text-xl font-medium tracking-tight">
        {title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-white/80">{description}</p>

      {completeness < 100 && (
        <div className="mt-5">
          <div className="flex justify-between text-sm">
            <span className="text-white/80">Profile complete</span>
            <span className="font-bold">{completeness}%</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-brand" style={{ width: `${String(completeness)}%` }} />
          </div>
          <ul className="mt-4 grid grid-cols-1 gap-2 text-sm min-[400px]:grid-cols-2">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-2">
                <span
                  className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full ${
                    item.completed ? "bg-brand" : "border border-white/40"
                  }`}
                >
                  {item.completed && <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />}
                </span>
                <span className={item.completed ? "" : "text-white/80"}>{item.label}</span>
                <span className="sr-only">{item.completed ? "(done)" : "(to do)"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Link href={ctaHref} className="btn btn-primary mt-6 self-start lg:mt-auto">
        {ctaText}
      </Link>
    </section>
  );
}
