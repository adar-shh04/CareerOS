"use client";

import type { WorkspaceOverview } from "@repo/types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import type { TrackedApplication } from "@/lib/api";
import { localDayKey } from "@/lib/application-reminders";
import { getHomeTasks, type HomeTask } from "@/lib/home-tasks";

const SHOWN = 5;

interface TaskListProps {
  overview: WorkspaceOverview;
  applications: TrackedApplication[];
  /** The server's clock, until the reader's own is known. */
  serverNow: string;
}

/** What to do next. Tasks that can be settled here have a button. */
export function TaskList({ overview, applications, serverNow }: TaskListProps) {
  const router = useRouter();
  const [clock, setClock] = useState({ today: serverNow.slice(0, 10), now: Date.parse(serverNow) });
  const [settled, setSettled] = useState<string[]>([]);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; failed: boolean } | null>(null);
  const [all, setAll] = useState(false);

  useEffect(() => setClock({ today: localDayKey(), now: Date.now() }), []);

  const tasks = getHomeTasks(overview, applications, clock.today, clock.now).filter(
    (task) => !settled.includes(task.id),
  );
  const shown = all ? tasks : tasks.slice(0, SHOWN);

  const settle = async ({ id, action }: HomeTask) => {
    if (!action) return;
    setSaving(id);
    setMessage(null);
    const response = await fetch(action.path, {
      method: action.method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(action.body),
    }).catch(() => null);
    setSaving(null);
    if (!response?.ok) {
      setMessage({ text: "That couldn't be saved. Please try again.", failed: true });
      return;
    }
    setSettled((ids) => [...ids, id]);
    setMessage({ text: action.done, failed: false });
    router.refresh();
  };

  return (
    <section aria-labelledby="tasks-heading" className="card min-w-0 p-5">
      <h2 id="tasks-heading" className="text-xl font-medium tracking-tight text-ink">
        What to do next
      </h2>
      {tasks.length === 0 && (
        <p className="mt-2 text-sm text-ink-soft">
          Nothing needs you right now. Save a job you like and it will be listed here until you apply.
        </p>
      )}
      <ul className="mt-2 divide-y divide-line">
        {shown.map((task) => (
          <li key={task.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
            <div className="min-w-0 flex-1 basis-48">
              <Link href={task.href} className="text-sm font-bold break-words text-ink hover:text-brand-deep hover:underline">
                {task.title}
              </Link>
              <p className={`mt-0.5 text-xs break-words ${task.urgent ? "font-semibold text-coral-deep" : "text-muted"}`}>
                {task.detail}
              </p>
            </div>
            {task.action && (
              <button
                type="button"
                disabled={saving !== null}
                onClick={() => void settle(task)}
                aria-label={`${task.action.label}: ${task.title}`}
                className="btn btn-secondary btn-sm min-h-10 sm:min-h-0"
              >
                {task.action.label}
              </button>
            )}
          </li>
        ))}
      </ul>
      {tasks.length > SHOWN && (
        <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="btn btn-quiet btn-sm min-h-10 sm:min-h-0">
          {all ? "Show fewer" : `Show ${String(tasks.length - SHOWN)} more`}
        </button>
      )}
      <p role={message?.failed ? "alert" : "status"} className={`text-sm ${message ? "mt-2" : ""} ${message?.failed ? "text-danger" : "text-good"}`}>
        {message?.text}
      </p>
    </section>
  );
}
