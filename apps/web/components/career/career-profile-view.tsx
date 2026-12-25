"use client";

import type {
  MasterCareerProfile,
  MasterCareerProfileInput,
} from "@repo/types";
import {
  Briefcase,
  Code2,
  FolderGit2,
  GraduationCap,
  Loader2,
  RefreshCw,
  Upload,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/ui/page-header";

import { MasterProfileEditor } from "../resume-intelligence/master-profile-editor";
import { ResumeImportDialog } from "../resume-intelligence/resume-import-dialog";

export function CareerProfileView() {
  const [profile, setProfile] = useState<MasterCareerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/career-profile", {
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (response.ok) {
        const data = (await response.json()) as MasterCareerProfile;
        setProfile(data);
      } else {
        const body = (await response.json().catch(() => ({}))) as {
          message?: string;
        };
        setError(body.message ?? "Failed to load master career profile.");
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "TimeoutError") {
        setError("Request timed out: backend took too long to respond.");
      } else {
        setError("Network error: unable to load career profile.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  const handleSaveProfile = async (updatedInput: MasterCareerProfileInput) => {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/career-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedInput),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as {
          message?: string;
        };
        throw new Error(body.message ?? "Failed to save profile.");
      }

      const saved = (await response.json()) as MasterCareerProfile;
      setProfile(saved);
    } finally {
      setSaving(false);
    }
  };

  const handleImportComplete = async (
    importedData: MasterCareerProfileInput,
  ) => {
    await handleSaveProfile(importedData);
    setShowImportDialog(false);
    void fetchProfile();
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="card p-6 animate-pulse space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-line" />
            <div className="h-5 w-48 bg-line rounded-md" />
          </div>
          <div className="h-3.5 w-full max-w-lg bg-sunken rounded-md" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 card p-4 animate-pulse space-y-2">
              <div className="h-3 w-16 bg-line rounded-md" />
              <div className="h-5 w-10 bg-line rounded-md" />
            </div>
          ))}
        </div>
        <div className="h-96 card p-6 animate-pulse flex flex-col items-center justify-center gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-brand-deep" />
          <span className="text-xs text-muted font-medium">Loading career profile…</span>
        </div>
      </div>
    );
  }

  if (error && !profile) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-danger-line bg-white p-8 text-center space-y-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-danger-wash text-danger mx-auto">
            <RefreshCw className="h-6 w-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base font-bold text-ink">
              Unable to Load Career Profile
            </h3>
            <p className="text-xs text-muted leading-relaxed">
              {error}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void fetchProfile()}
              className="btn btn-primary"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={() => setShowImportDialog(true)}
              className="btn btn-secondary"
            >
              <Upload className="h-3.5 w-3.5 text-muted" />
              <span>Import Resume Instead</span>
            </button>
          </div>
        </div>

        {showImportDialog && (
          <ResumeImportDialog
            onClose={() => setShowImportDialog(false)}
            onImportComplete={handleImportComplete}
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Career Profile"
        description="Your experience, skills and projects. Matches and resumes only ever use what's written here."
        actions={
          <>
            <button type="button" onClick={() => void fetchProfile()} className="btn btn-secondary">
              <RefreshCw className="h-4 w-4 text-muted" />
              Refresh
            </button>
            <button type="button" onClick={() => setShowImportDialog(true)} className="btn btn-secondary">
              <Upload className="h-4 w-4" />
              Import a resume
            </button>
          </>
        }
      />

      {/* Stats Summary Bar */}
      {profile && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="card p-4 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-mint-soft text-brand-deep">
              <Briefcase className="h-4 w-4" />
            </div>
            <div>
              <div className="text-lg font-bold text-ink">
                {profile.experiences.length}
              </div>
              <div className="text-2xs text-muted font-medium">Roles</div>
            </div>
          </div>

          <div className="card p-4 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-mint-soft text-brand-deep">
              <Code2 className="h-4 w-4" />
            </div>
            <div>
              <div className="text-lg font-bold text-ink">
                {profile.skills.length}
              </div>
              <div className="text-2xs text-muted font-medium">Skills</div>
            </div>
          </div>

          <div className="card p-4 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-mint-soft text-brand-deep">
              <FolderGit2 className="h-4 w-4" />
            </div>
            <div>
              <div className="text-lg font-bold text-ink">
                {profile.projects.length}
              </div>
              <div className="text-2xs text-muted font-medium">Projects</div>
            </div>
          </div>

          <div className="card p-4 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-good-wash text-good">
              <GraduationCap className="h-4 w-4" />
            </div>
            <div>
              <div className="text-lg font-bold text-ink">
                {profile.education.length}
              </div>
              <div className="text-2xs text-muted font-medium">Education</div>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-danger-line bg-danger-wash p-4 text-xs text-danger">
          {error}
        </div>
      )}

      {/* Master Profile Editor */}
      <div className="card p-5 sm:p-6">
        <MasterProfileEditor
          profile={profile}
          onSave={handleSaveProfile}
          saving={saving}
        />
      </div>

      {/* Import Dialog */}
      {showImportDialog && (
        <ResumeImportDialog
          onClose={() => setShowImportDialog(false)}
          onImportComplete={handleImportComplete}
        />
      )}
    </div>
  );
}
