"use client";

import type { ResumeProfile, ResumeProfileInput } from "@repo/types";
import { Check, FileText, Layers, Plus, X } from "lucide-react";
import React, { useState } from "react";

interface Props {
  profiles: ResumeProfile[];
  selectedProfileId: string | null;
  onSelectProfile: (id: string) => void;
  onCreateProfile: (input: ResumeProfileInput) => Promise<void>;
  loading: boolean;
}

export function ResumeProfilesManager({
  profiles,
  selectedProfileId,
  onSelectProfile,
  onCreateProfile,
  loading,
}: Props) {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState("");
  const [roleFocus, setRoleFocus] = useState("");
  const [summaryGuidance, setSummaryGuidance] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;

    setSubmitting(true);
    try {
      await onCreateProfile({
        name,
        roleFocus,
        summaryGuidance,
        visibleSections: [
          "identity",
          "summary",
          "experience",
          "skills",
          "education",
          "projects",
        ],
        sectionOrder: [
          "identity",
          "summary",
          "experience",
          "skills",
          "education",
          "projects",
        ],
      });
      setName("");
      setRoleFocus("");
      setSummaryGuidance("");
      setShowModal(false);
    } catch {
      /* handled in parent */
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-5 card gap-4">
        <div>
          <h3 className="text-base font-bold text-ink tracking-tight">
            Targeted Resume Profiles
          </h3>
          <p className="text-xs text-muted mt-0.5">
            Tailor section ordering, highlight emphasis, and summary messaging for specific target roles.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="btn btn-primary"
        >
          <Plus className="w-4 h-4" />
          Create Resume Profile
        </button>
      </div>

      {/* Profiles Grid */}
      {loading ? (
        <div className="p-12 text-center text-muted text-xs">
          Loading profiles...
        </div>
      ) : profiles.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-dashed border-line bg-white flex flex-col items-center gap-3">
          <FileText className="w-9 h-9 text-brand-deep" />
          <div>
            <h4 className="text-sm font-bold text-ink">No Resume Profiles Yet</h4>
            <p className="text-xs text-muted mt-1 max-w-sm">
              Create your first named resume profile to generate tailored resume versions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="btn btn-primary"
          >
            + Create First Profile
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {profiles.map((prof) => {
            const isSelected = selectedProfileId === prof.id;
            return (
              <div
                key={prof.id}
                onClick={() => onSelectProfile(prof.id)}
                className={`p-5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                  isSelected
                    ? "border-mint-line bg-mint-soft/50"
                    : "border-line/80 bg-white hover:border-line-strong"
                }`}
              >
                <div>
                  <div className="flex justify-between items-start mb-1.5">
                    <h4 className="text-sm font-bold text-ink">
                      {prof.name}
                    </h4>
                    {isSelected && (
                      <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-2xs font-bold bg-good-wash text-good border border-good-line">
                        <Check className="w-3 h-3 text-good" /> Selected
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-brand-deep font-semibold mb-1.5">
                    Focus: {prof.roleFocus ?? "General Software Engineering"}
                  </div>
                  {prof.summaryGuidance && (
                    <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                      &quot;{prof.summaryGuidance}&quot;
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-line text-xs text-muted">
                  <span className="flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5 text-muted" />
                    {prof.visibleSections.length} Active Sections
                  </span>
                  <span>
                    Updated {new Date(prof.updatedAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Profile Modal */}
      {showModal && (
        <div className="fixed inset-0 animate-fade-in bg-ink/40 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-xl bg-white border border-line p-6 space-y-4 shadow-float">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-ink">Create Named Resume Profile</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-muted hover:text-ink-soft cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreate(e)} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-ink font-semibold block">Profile Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Staff AI Systems Engineer"
                  className="field"
                />
              </div>

              <div className="space-y-1">
                <label className="text-ink font-semibold block">Role Focus / Target Keywords</label>
                <input
                  type="text"
                  value={roleFocus}
                  onChange={(e) => setRoleFocus(e.target.value)}
                  placeholder="e.g. LLM Infrastructure, Distributed Systems, Node.js"
                  className="field"
                />
              </div>

              <div className="space-y-1">
                <label className="text-ink font-semibold block">Summary Guidance</label>
                <textarea
                  value={summaryGuidance}
                  onChange={(e) => setSummaryGuidance(e.target.value)}
                  placeholder="Emphasize distributed consensus, high-throughput pipelines, and AI platform architecture..."
                  rows={3}
                  className="field resize-none leading-relaxed"
                />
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
                  {submitting ? "Creating..." : "Save Profile"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
