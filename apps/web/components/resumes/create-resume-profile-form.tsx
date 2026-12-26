"use client";

import type { ResumeSection } from "@repo/types";
import {
  ArrowRight,
  FileCode,
  FileText,
  Loader2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useState } from "react";

import { PageHeader } from "@/components/ui/page-header";

const ALL_SECTIONS: { id: ResumeSection; label: string }[] = [
  { id: "identity", label: "Identity & Contacts" },
  { id: "summary", label: "Professional Summary" },
  { id: "experience", label: "Work Experience" },
  { id: "skills", label: "Technical Skills" },
  { id: "projects", label: "Key Projects" },
  { id: "education", label: "Education" },
  { id: "certifications", label: "Certifications" },
  { id: "achievements", label: "Achievements & Awards" },
  { id: "links", label: "Portfolio & Social Links" },
];

export function CreateResumeProfileForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"standard" | "latex">("standard");
  const [name, setName] = useState("");
  const [roleFocus, setRoleFocus] = useState("");
  const [summaryGuidance, setSummaryGuidance] = useState("");
  const [latexCode, setLatexCode] = useState("");
  const [visibleSections, setVisibleSections] = useState<ResumeSection[]>([
    "identity",
    "summary",
    "experience",
    "skills",
    "projects",
    "education",
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleSection = (id: ResumeSection) => {
    if (visibleSections.includes(id)) {
      if (visibleSections.length <= 1) return; // Keep at least 1 section
      setVisibleSections(visibleSections.filter((s) => s !== id));
    } else {
      setVisibleSections([...visibleSections, id]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter a name for this resume profile.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      if (mode === "latex") {
        if (!latexCode.trim()) {
          throw new Error("Please provide LaTeX source code.");
        }
        const res = await fetch("/api/resume-profiles/import-latex", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: name.trim(), latexCode }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            message?: string;
          };
          throw new Error(body.message ?? "Failed to import LaTeX resume.");
        }
        const data = (await res.json()) as { profile: { id: string } };
        router.push(`/resumes/${data.profile.id}`);
      } else {
        const res = await fetch("/api/resume-profiles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            roleFocus: roleFocus.trim() || undefined,
            summaryGuidance: summaryGuidance.trim() || undefined,
            visibleSections,
            sectionOrder: visibleSections,
          }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as {
            message?: string;
          };
          throw new Error(body.message ?? "Failed to create resume profile.");
        }
        const created = (await res.json()) as { id: string };
        router.push(`/resumes/${created.id}`);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create profile.",
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <PageHeader
        back={{ href: "/resumes", label: "Resume Studio" }}
        title="New resume"
        description="Set up a resume for one direction, such as backend or full-stack. It draws on your career profile."
      />

      <div className="card p-6 sm:p-8 space-y-6">
        {error && (
          <div className="rounded-xl border border-danger-line bg-danger-wash p-3 text-xs text-danger">
            {error}
          </div>
        )}

        {/* Mode Selector */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setMode("standard")}
            className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
              mode === "standard"
                ? "border-mint-line bg-mint-soft/70 text-ink "
                : "border-line bg-canvas text-ink-soft hover:text-ink hover:bg-white"
            }`}
          >
            <div className="flex items-center gap-2 font-bold text-xs text-brand-deep mb-1">
              <FileText className="w-4 h-4" /> Standard Profile
            </div>
            <p className="text-2xs text-muted leading-relaxed">
              Uses the CareerOS layout, filled in from your career profile.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setMode("latex")}
            className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
              mode === "latex"
                ? "border-mint-line bg-mint-soft/70 text-ink "
                : "border-line bg-canvas text-ink-soft hover:text-ink hover:bg-white"
            }`}
          >
            <div className="flex items-center gap-2 font-bold text-xs text-brand-deep mb-1">
              <FileCode className="w-4 h-4" /> Custom LaTeX Code
            </div>
            <p className="text-2xs text-muted leading-relaxed">
              Import an existing LaTeX document (Overleaf, custom preamble) and maintain 100% fidelity.
            </p>
          </button>
        </div>

        {/* Form */}
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="text-ink font-semibold">
              Profile Name <span className="text-danger">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Senior Distributed Systems Engineer"
              className="field"
            />
          </div>

          <div className="space-y-1">
            <label className="text-ink font-semibold">Role Focus / Headline</label>
            <input
              type="text"
              value={roleFocus}
              onChange={(e) => setRoleFocus(e.target.value)}
              placeholder="e.g. Infrastructure, Go, Kubernetes, High-Throughput APIs"
              className="field"
            />
          </div>

          <div className="space-y-1">
            <label className="text-ink font-semibold">
              Summary Guidance (Optional)
            </label>
            <textarea
              value={summaryGuidance}
              onChange={(e) => setSummaryGuidance(e.target.value)}
              placeholder="Guiding themes or narrative priorities for this resume track..."
              className="field h-20 resize-none leading-relaxed"
            />
          </div>

          {mode === "standard" ? (
            <div className="space-y-2 pt-2">
              <label className="text-ink font-semibold block">
                Included Sections
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ALL_SECTIONS.map((sec) => {
                  const isChecked = visibleSections.includes(sec.id);
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => toggleSection(sec.id)}
                      className={`flex items-center gap-2 rounded-lg border p-2.5 text-left transition-all cursor-pointer ${
                        isChecked
                          ? "border-mint-line bg-mint-soft/80 text-brand-deep font-semibold "
                          : "border-line bg-canvas text-ink-soft hover:text-ink hover:bg-white"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        readOnly
                        className="h-3.5 w-3.5 rounded border-line-strong text-brand-deep focus:ring-0 pointer-events-none"
                      />
                      <span className="text-2xs">{sec.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-1 pt-2">
              <label className="text-ink font-semibold">
                Raw LaTeX Source Code
              </label>
              <textarea
                required
                value={latexCode}
                onChange={(e) => setLatexCode(e.target.value)}
                placeholder="\documentclass{article}&#10;\begin{document}&#10;...&#10;\end{document}"
                className="field h-48 resize-none font-mono leading-relaxed"
              />
            </div>
          )}

          <div className="pt-4 border-t border-line flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Creating...
                </>
              ) : (
                <>
                  Create Profile Workspace <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
