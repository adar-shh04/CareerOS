"use client";

import type { EducationEntry, ExperienceEntry, ImportedResume, ProjectEntry } from "@repo/types";
import { Trash2 } from "lucide-react";
import { useId } from "react";

import { alsoKept } from "@/lib/onboarding";

interface ReviewResumeProps {
  resume: ImportedResume;
  onChange: (resume: ImportedResume) => void;
}

/** What was read from the resume, open to correction before it is saved. */
export function ReviewResume({ resume, onChange }: ReviewResumeProps) {
  const jobs = resume.experiences ?? [];
  const studies = resume.education ?? [];
  const projects = resume.projects ?? [];
  const kept = alsoKept(resume);

  const setJob = (id: string, change: Partial<ExperienceEntry>) =>
    onChange({ ...resume, experiences: jobs.map((job) => (job.id === id ? { ...job, ...change } : job)) });
  const setStudy = (id: string, change: Partial<EducationEntry>) =>
    onChange({ ...resume, education: studies.map((one) => (one.id === id ? { ...one, ...change } : one)) });
  const setProject = (id: string, change: Partial<ProjectEntry>) =>
    onChange({ ...resume, projects: projects.map((one) => (one.id === id ? { ...one, ...change } : one)) });

  return (
    <div className="flex flex-col gap-6">
      <Group title="Jobs" empty="No jobs were found. You can add them later in Career Profile.">
        {jobs.map((job) => (
          <Entry
            key={job.id}
            name={job.title || job.company || "this job"}
            onRemove={() => onChange({ ...resume, experiences: jobs.filter((one) => one.id !== job.id) })}
          >
            <Field label="Job title" value={job.title} onChange={(title) => setJob(job.id, { title })} />
            <Field label="Employer" value={job.company} onChange={(company) => setJob(job.id, { company })} />
            <Field
              label="From"
              value={job.startDate ?? ""}
              placeholder="Jun 2021"
              onChange={(startDate) => setJob(job.id, { startDate })}
            />
            <Field
              label="To"
              value={job.current ? "Present" : (job.endDate ?? "")}
              placeholder="Present"
              onChange={(to) => {
                const current = /^(?:present|now|current)$/i.test(to.trim());
                setJob(job.id, { current, endDate: current ? undefined : to });
              }}
            />
            {job.bullets && job.bullets.length > 0 && (
              <details className="text-sm sm:col-span-2">
                <summary className="cursor-pointer font-semibold text-brand-deep">
                  {job.bullets.length === 1 ? "1 point" : `${String(job.bullets.length)} points`} about this job
                </summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-soft">
                  {job.bullets.map((bullet, index) => (
                    <li key={index}>{bullet}</li>
                  ))}
                </ul>
              </details>
            )}
          </Entry>
        ))}
      </Group>

      <Group title="Education" empty="No education was found. You can add it later in Career Profile.">
        {studies.map((study) => (
          <Entry
            key={study.id}
            name={study.degree ?? study.institution}
            onRemove={() => onChange({ ...resume, education: studies.filter((one) => one.id !== study.id) })}
          >
            <Field label="Qualification" value={study.degree ?? ""} onChange={(degree) => setStudy(study.id, { degree })} />
            <Field
              label="School or university"
              value={study.institution}
              onChange={(institution) => setStudy(study.id, { institution })}
            />
            <Field
              label="From"
              value={study.startDate ?? ""}
              placeholder="2016"
              onChange={(startDate) => setStudy(study.id, { startDate })}
            />
            <Field
              label="To"
              value={study.endDate ?? ""}
              placeholder="2020"
              onChange={(endDate) => setStudy(study.id, { endDate })}
            />
          </Entry>
        ))}
      </Group>

      {projects.length > 0 && (
        <Group title="Projects">
          {projects.map((project) => (
            <Entry
              key={project.id}
              name={project.name}
              onRemove={() => onChange({ ...resume, projects: projects.filter((one) => one.id !== project.id) })}
            >
              <div className="sm:col-span-2">
                <Field label="Name" value={project.name} onChange={(name) => setProject(project.id, { name })} />
              </div>
            </Entry>
          ))}
        </Group>
      )}

      {kept && <p className="text-sm text-ink-soft">Also kept: {kept}.</p>}
    </div>
  );
}

function Group({ title, empty, children }: { title: string; empty?: string; children: React.ReactNode[] }) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-bold text-ink">{title}</h3>
      {children.length > 0 ? (
        <ul className="flex flex-col gap-3">{children}</ul>
      ) : (
        <p className="text-sm text-ink-soft">{empty}</p>
      )}
    </section>
  );
}

function Entry({ name, onRemove, children }: { name: string; onRemove: () => void; children: React.ReactNode }) {
  return (
    <li className="flex gap-2 rounded-xl border border-line p-4">
      <div className="grid min-w-0 flex-1 grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${name}`}
        className="h-9 w-9 shrink-0 rounded-lg p-2 text-muted hover:bg-danger-wash hover:text-danger"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </li>
  );
}

interface FieldProps {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}

function Field({ label, value, placeholder, onChange }: FieldProps) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-ink-soft">
        {label}
      </label>
      <input
        id={id}
        type="text"
        value={value}
        placeholder={placeholder}
        maxLength={200}
        onChange={(event) => onChange(event.target.value)}
        className="field"
      />
    </div>
  );
}
