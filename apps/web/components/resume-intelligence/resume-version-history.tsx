"use client";

import type {
  CreateResumeVersionInput,
  ResumeOutputFormat,
  ResumeProfile,
  ResumeVersion,
} from "@repo/types";
import {
  Clock,
  Code,
  FileCode,
  FileDown,
  FileText,
  History,
  Sparkles,
  X,
} from "lucide-react";
import React, { useState } from "react";

interface Props {
  selectedProfile: ResumeProfile | null;
  versions: ResumeVersion[];
  onCreateVersion: (input: CreateResumeVersionInput) => Promise<void>;
  loading: boolean;
}

export function ResumeVersionHistory({
  selectedProfile,
  versions,
  onCreateVersion,
  loading,
}: Props) {
  const [showModal, setShowModal] = useState(false);
  const [targetCompany, setTargetCompany] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [outputFormat, setOutputFormat] = useState<ResumeOutputFormat>("html");
  const [submitting, setSubmitting] = useState(false);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProfile) return;

    setSubmitting(true);
    try {
      await onCreateVersion({
        targetCompany,
        targetRole,
        outputFormat,
        templateVersion: "v1.0.0",
        confidence: 0.92,
        explanation: `Tailored snapshot generated from Master Career Profile for ${targetCompany || "general applications"}.`,
      });
      setTargetCompany("");
      setTargetRole("");
      setShowModal(false);
    } catch {
      /* handled in parent */
    } finally {
      setSubmitting(false);
    }
  }

  if (!selectedProfile) {
    return (
      <div className="p-12 text-center rounded-xl border border-dashed border-line bg-white">
        <History className="w-9 h-9 text-brand-deep mx-auto mb-3" />
        <h4 className="text-sm font-bold text-ink">Select a Resume Profile</h4>
        <p className="text-xs text-muted mt-1 max-w-sm mx-auto">
          Please select a profile from the &quot;Resume Profiles&quot; tab to view or create version snapshots.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-5 card gap-4">
        <div>
          <h3 className="text-base font-bold text-ink tracking-tight">
            Immutable Resume Versions
          </h3>
          <p className="text-xs text-muted mt-0.5">
            Active Profile: <strong className="text-brand-deep">{selectedProfile.name}</strong> • Provenance snapshots for job applications.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="btn btn-primary"
        >
          <Sparkles className="w-4 h-4" />
          Generate New Version Snapshot
        </button>
      </div>

      {/* Version List */}
      {loading ? (
        <div className="p-12 text-center text-muted text-xs">
          Loading version history...
        </div>
      ) : versions.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-dashed border-line bg-white flex flex-col items-center gap-3">
          <History className="w-9 h-9 text-brand-deep" />
          <div>
            <h4 className="text-sm font-bold text-ink">No Version Snapshots Created</h4>
            <p className="text-xs text-muted mt-1 max-w-sm">
              Save a copy of this resume for a specific application.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="btn btn-primary"
          >
            + Generate First Snapshot
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {versions.map((ver) => (
            <div
              key={ver.id}
              className="p-4 sm:p-5 card flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 hover:border-line-strong transition-colors"
            >
              <div className="flex items-center gap-3.5">
                <FormatBadge format={ver.outputFormat} />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-bold text-ink">
                      {ver.targetCompany ? `${ver.targetCompany} — ` : ""}{ver.targetRole ?? "General Application"}
                    </h4>
                    {ver.confidence && (
                      <span className="text-2xs font-bold text-good bg-good-wash border border-good-line px-2 py-0.5 rounded-full">
                        {Math.round(ver.confidence * 100)}% Fit Score
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted mt-0.5">
                    {ver.explanation ?? `Generated snapshot template ${ver.templateVersion ?? "v1.0"}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 self-end sm:self-auto">
                <div className="text-right text-xs text-muted">
                  <div className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-muted" />
                    {new Date(ver.createdAt).toLocaleString()}
                  </div>
                  <div className="text-2xs text-muted">ID: {ver.id.slice(0, 8)}...</div>
                </div>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Export {ver.outputFormat.toUpperCase()}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Generate Version Modal */}
      {showModal && (
        <div className="fixed inset-0 animate-fade-in bg-ink/40 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white border border-line p-6 space-y-4 shadow-float">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-ink">Save a version</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-muted hover:text-ink-soft cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleGenerate(e)} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-ink font-semibold block">Target Company</label>
                <input
                  type="text"
                  value={targetCompany}
                  onChange={(e) => setTargetCompany(e.target.value)}
                  placeholder="e.g. Anthropic, Scale AI, Vercel"
                  className="field"
                />
              </div>

              <div className="space-y-1">
                <label className="text-ink font-semibold block">Target Role</label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Staff AI Platform Lead"
                  className="field"
                />
              </div>

              <div className="space-y-1">
                <label className="text-ink font-semibold block">Output Format</label>
                <select
                  value={outputFormat}
                  onChange={(e) => setOutputFormat(e.target.value as ResumeOutputFormat)}
                  className="field"
                >
                  <option value="html">Interactive Web (HTML)</option>
                  <option value="latex">LaTeX Source Document (.tex)</option>
                  <option value="pdf">Compiled PDF Document (.pdf)</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn btn-secondary btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-primary btn-sm"
                >
                  {submitting ? "Generating..." : "Create Snapshot"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function FormatBadge({ format }: { format: ResumeOutputFormat }) {
  const icon =
    format === "latex" ? (
      <FileCode className="w-4 h-4 text-brand-deep" />
    ) : format === "pdf" ? (
      <FileText className="w-4 h-4 text-danger" />
    ) : (
      <Code className="w-4 h-4 text-brand-deep" />
    );

  return (
    <div className="w-9 h-9 rounded-lg bg-canvas border border-line flex items-center justify-center shrink-0">
      {icon}
    </div>
  );
}
