"use client";

import type {
  CreateResumeVersionInput,
  MasterCareerProfile,
  ResumeProfile,
  ResumeProfileInput,
  ResumeVersion,
} from "@repo/types";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Layers,
  Loader2,
  Plus,
  Save,
  Sliders,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/ui/page-header";

import { ResumePreview } from "../resume-intelligence/resume-preview";

interface ResumeProfileWorkspaceProps {
  profileId: string;
}

export function ResumeProfileWorkspace({ profileId }: ResumeProfileWorkspaceProps) {
  const [profile, setProfile] = useState<ResumeProfile | null>(null);
  const [masterProfile, setMasterProfile] = useState<MasterCareerProfile | null>(null);
  const [versions, setVersions] = useState<ResumeVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"preview" | "evidence" | "versions" | "settings">("preview");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Version snapshot creation modal
  const [showSnapshotModal, setShowSnapshotModal] = useState(false);
  const [targetCompany, setTargetCompany] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [creatingSnapshot, setCreatingSnapshot] = useState(false);

  // Editable settings
  const [name, setName] = useState("");
  const [roleFocus, setRoleFocus] = useState("");
  const [summaryGuidance, setSummaryGuidance] = useState("");
  const [latexSource, setLatexSource] = useState("");

  // Priority evidence selections
  const [priorityProjectIds, setPriorityProjectIds] = useState<string[]>([]);
  const [prioritySkillIds, setPrioritySkillIds] = useState<string[]>([]);
  const [priorityExperienceIds, setPriorityExperienceIds] = useState<string[]>([]);

  const loadProfileData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profRes, masterRes, versRes] = await Promise.all([
        fetch(`/api/resume-profiles/${profileId}`, { cache: "no-store" }),
        fetch("/api/career-profile", { cache: "no-store" }),
        fetch(`/api/resume-profiles/${profileId}/versions`, { cache: "no-store" }),
      ]);

      if (!profRes.ok) {
        throw new Error("Resume profile not found.");
      }

      const profData = (await profRes.json()) as ResumeProfile;
      setProfile(profData);
      setName(profData.name);
      setRoleFocus(profData.roleFocus ?? "");
      setSummaryGuidance(profData.summaryGuidance ?? "");
      setLatexSource(profData.latexSource ?? "");
      setPriorityProjectIds(profData.priorityProjectIds);
      setPrioritySkillIds(profData.prioritySkillIds);
      setPriorityExperienceIds(profData.priorityExperienceIds);

      if (masterRes.ok) {
        const masterData = (await masterRes.json()) as MasterCareerProfile;
        setMasterProfile(masterData);
      }

      if (versRes.ok) {
        const versData = (await versRes.json()) as ResumeVersion[];
        setVersions(versData);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load profile.");
    } finally {
      setLoading(false);
    }
  }, [profileId]);

  useEffect(() => {
    void loadProfileData();
  }, [loadProfileData]);

  const handleSaveProfile = async () => {
    if (!profile) return;
    setSaving(true);
    setError(null);
    try {
      const updatedInput: ResumeProfileInput = {
        name,
        roleFocus: roleFocus || undefined,
        summaryGuidance: summaryGuidance || undefined,
        latexSource: latexSource || undefined,
        visibleSections: profile.visibleSections,
        sectionOrder: profile.sectionOrder,
        priorityProjectIds,
        prioritySkillIds,
        priorityExperienceIds,
      };

      const res = await fetch(`/api/resume-profiles/${profile.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedInput),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? "Failed to save profile.");
      }

      const updated = (await res.json()) as ResumeProfile;
      setProfile(updated);
      setActionSuccess("Profile configuration saved.");
      setTimeout(() => setActionSuccess(null), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setCreatingSnapshot(true);
    setError(null);
    try {
      const input: CreateResumeVersionInput = {
        targetCompany: targetCompany.trim().length > 0 ? targetCompany.trim() : undefined,
        targetRole:
          targetRole.trim().length > 0
            ? targetRole.trim()
            : (profile.roleFocus ?? undefined),
        outputFormat: "latex",
      };

      const res = await fetch(`/api/resume-profiles/${profile.id}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(body.message ?? "Failed to create version snapshot.");
      }

      const newVersion = (await res.json()) as ResumeVersion;
      setVersions([newVersion, ...versions]);
      setShowSnapshotModal(false);
      setTargetCompany("");
      setTargetRole("");
      setActionSuccess("New persistent version snapshot created!");
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create snapshot.");
    } finally {
      setCreatingSnapshot(false);
    }
  };

  const togglePrioritySkill = (id: string) => {
    setPrioritySkillIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

  const togglePriorityProject = (id: string) => {
    setPriorityProjectIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

  const togglePriorityExperience = (id: string) => {
    setPriorityExperienceIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id],
    );
  };

  if (loading) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-3 text-muted">
        <Loader2 className="h-6 w-6 animate-spin text-brand-deep" />
        <span className="text-xs font-medium">Loading resume…</span>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="max-w-4xl mx-auto card p-8 text-center space-y-4">
        <h2 className="text-lg font-bold text-ink">Profile Not Found</h2>
        <p className="text-xs text-muted">The requested resume profile does not exist.</p>
        <Link
          href="/resumes"
          className="btn btn-primary"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Resume Studio
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ href: "/resumes", label: "Resume Studio" }}
        title={profile.name}
        description={`${profile.roleFocus ?? "General"}. ${
          versions.length === 1 ? "1 saved version" : `${String(versions.length)} saved versions`
        }.`}
        actions={
          <button
            type="button"
            onClick={() => void handleSaveProfile()}
            disabled={saving}
            className="btn btn-primary"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? "Saving…" : "Save changes"}
          </button>
        }
      />

      {actionSuccess && (
        <div className="p-3.5 rounded-xl bg-good-wash border border-good-line text-good text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-good" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-danger-wash border border-danger-line text-danger text-xs flex items-center gap-2">
          <span>{error}</span>
        </div>
      )}

      {/* Quick Snapshot Trigger Form */}
      <div className="p-5 card">
        <form onSubmit={(e) => void handleCreateSnapshot(e)} className="flex flex-col sm:flex-row items-end gap-3 text-xs">
          <div className="flex-1 w-full space-y-1">
            <label className="text-2xs font-semibold text-muted">
              Save a version for this role
            </label>
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Senior Backend Engineer"
              className="field"
            />
          </div>

          <div className="flex-1 w-full space-y-1">
            <label className="text-2xs font-semibold text-muted">
              Company
            </label>
            <input
              type="text"
              value={targetCompany}
              onChange={(e) => setTargetCompany(e.target.value)}
              placeholder="e.g. Brightpath Health"
              className="field"
            />
          </div>

          <button
            type="submit"
            disabled={creatingSnapshot}
            className="btn btn-secondary shrink-0"
          >
            {creatingSnapshot ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>Save version</span>
          </button>
        </form>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-line text-sm">
        {[
          { id: "preview", label: "Preview", icon: Eye },
          { id: "evidence", label: "What to highlight", icon: Layers },
          { id: "versions", label: `Versions (${String(versions.length)})`, icon: History },
          { id: "settings", label: "Settings", icon: Sliders },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 font-medium transition-colors ${
                isActive
                  ? "border-brand text-brand-deep font-bold bg-mint-soft/50"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? "text-brand-deep" : ""}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB CONTENT: PREVIEW */}
      {activeTab === "preview" && (
        <div className="card p-6">
          <ResumePreview
            masterProfile={masterProfile}
            selectedProfile={profile}
            onUpdateProfileLatex={async (newSource) => {
              setLatexSource(newSource);
              await fetch(`/api/resume-profiles/${profile.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...profile, latexSource: newSource }),
              });
            }}
          />
        </div>
      )}

      {/* TAB CONTENT: EVIDENCE PRIORITIZATION */}
      {activeTab === "evidence" && (
        <div className="card p-6 space-y-6">
          <div>
            <h2 className="text-base font-bold text-ink tracking-tight">What to highlight</h2>
            <p className="text-xs text-muted mt-0.5">
              Choose which parts of your career profile come first on this resume.
            </p>
          </div>

          {/* Priority Skills */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold text-brand-deep">
              Priority Skills ({prioritySkillIds.length} selected)
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {masterProfile?.skills.map((skill) => {
                const isSelected = prioritySkillIds.includes(skill.id);
                return (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() => togglePrioritySkill(skill.id)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                      isSelected
                        ? "border-mint-line bg-mint-soft/80 text-brand-deep font-bold "
                        : "border-line bg-canvas text-ink-soft hover:text-ink hover:bg-white"
                    }`}
                  >
                    {isSelected ? `✓ ${skill.name}` : skill.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Priority Projects */}
          <div className="space-y-2 pt-2 border-t border-line">
            <h3 className="text-xs font-bold text-brand-deep">
              Priority Projects ({priorityProjectIds.length} selected)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {masterProfile?.projects.map((proj) => {
                const isSelected = priorityProjectIds.includes(proj.id);
                return (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => togglePriorityProject(proj.id)}
                    className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      isSelected
                        ? "border-mint-line bg-mint-soft/70 text-ink "
                        : "border-line bg-canvas text-ink-soft hover:text-ink hover:bg-white"
                    }`}
                  >
                    <div className="font-semibold text-ink">{proj.name}</div>
                    {proj.description && (
                      <p className="text-2xs text-muted mt-1 line-clamp-1">{proj.description}</p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Priority Experience */}
          <div className="space-y-2 pt-2 border-t border-line">
            <h3 className="text-xs font-bold text-good">
              Priority Experience Roles ({priorityExperienceIds.length} selected)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {masterProfile?.experiences.map((exp) => {
                const isSelected = priorityExperienceIds.includes(exp.id);
                return (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => togglePriorityExperience(exp.id)}
                    className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      isSelected
                        ? "border-good-line bg-good-wash/70 text-ink "
                        : "border-line bg-canvas text-ink-soft hover:text-ink hover:bg-white"
                    }`}
                  >
                    <div className="font-semibold text-ink">{exp.title}</div>
                    <div className="text-2xs text-muted mt-0.5">{exp.company}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-line flex justify-end">
            <button
              type="button"
              onClick={() => void handleSaveProfile()}
              disabled={saving}
              className="btn btn-primary"
            >
              Save Evidence Selections
            </button>
          </div>
        </div>
      )}

      {/* TAB CONTENT: VERSIONS */}
      {activeTab === "versions" && (
        <div className="card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-ink tracking-tight">Versions</h2>
              <p className="text-xs text-muted">
                Copies saved at a point in time. They never change.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSnapshotModal(true)}
              className="btn btn-primary btn-sm"
            >
              <Plus className="w-3.5 h-3.5" /> Save a version
            </button>
          </div>

          {versions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line p-8 text-center text-xs text-muted space-y-2">
              <p>No snapshots generated for this profile yet.</p>
              <button
                type="button"
                onClick={() => setShowSnapshotModal(true)}
                className="text-brand-deep hover:underline font-semibold cursor-pointer"
              >
                Save your first version
              </button>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {versions.map((v) => (
                <div
                  key={v.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-canvas/70 px-2 rounded-lg transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-ink">
                        {v.targetCompany
                          ? `${v.targetCompany} (${v.targetRole ?? "Targeted"})`
                          : "General Version"}
                      </span>
                      <span className="rounded border border-mint-line/80 bg-mint-soft px-1.5 py-0.5 text-2xs font-bold text-brand-deep">
                        {v.outputFormat}
                      </span>
                    </div>
                    <div className="text-2xs text-muted flex items-center gap-2">
                      <Clock className="w-3 h-3 text-muted" />
                      <span>{new Date(v.createdAt).toLocaleString()}</span>
                      {v.confidence != null && (
                        <span>· Confidence: {Math.round(v.confidence * 100)}%</span>
                      )}
                    </div>
                  </div>

                  <Link
                    href={`/resumes/${profile.id}/versions/${v.id}`}
                    className="btn btn-secondary btn-sm"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View</span>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT: SETTINGS */}
      {activeTab === "settings" && (
        <div className="card p-6 space-y-4 max-w-2xl text-xs">
          <div className="space-y-1">
            <label className="text-ink font-semibold">Profile Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="field"
            />
          </div>

          <div className="space-y-1">
            <label className="text-ink font-semibold">Role Focus / Title</label>
            <input
              type="text"
              value={roleFocus}
              onChange={(e) => setRoleFocus(e.target.value)}
              className="field"
            />
          </div>

          <div className="space-y-1">
            <label className="text-ink font-semibold">Summary Guidance</label>
            <textarea
              value={summaryGuidance}
              onChange={(e) => setSummaryGuidance(e.target.value)}
              className="field h-24 resize-none leading-relaxed"
            />
          </div>

          <div className="pt-3 border-t border-line flex justify-end">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveProfile()}
              className="btn btn-primary"
            >
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </div>
      )}

      {/* Snapshot Modal */}
      {showSnapshotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center animate-fade-in bg-ink/40 p-4">
          <div className="w-full max-w-md card p-6 space-y-4 shadow-float">
            <h3 className="text-base font-bold text-ink">Save a version</h3>
            <p className="text-xs text-muted leading-relaxed">
              This keeps a copy of the resume as it is now, even if your profile changes later.
            </p>

            <form onSubmit={(e) => void handleCreateSnapshot(e)} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="text-ink font-semibold">Target Company (Optional)</label>
                <input
                  type="text"
                  value={targetCompany}
                  onChange={(e) => setTargetCompany(e.target.value)}
                  placeholder="e.g. Stripe / Anthropic / Google"
                  className="field"
                />
              </div>

              <div className="space-y-1">
                <label className="text-ink font-semibold">Target Role Title (Optional)</label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Senior Distributed Systems Engineer"
                  className="field"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSnapshotModal(false)}
                  className="btn btn-secondary btn-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingSnapshot}
                  className="btn btn-primary btn-sm"
                >
                  {creatingSnapshot ? "Saving..." : "Create Snapshot"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
