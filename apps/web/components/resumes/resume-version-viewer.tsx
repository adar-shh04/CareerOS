"use client";

import type { ResumeProfile, ResumeVersion } from "@repo/types";
import {
  ArrowLeft,
  Loader2,
  Printer,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useState } from "react";

import { generateLatexFromProfile } from "@/lib/latex-engine";

import { ResumePreview } from "../resume-intelligence/resume-preview";
import { VersionSelectionReview } from "./version-selection-review";

const RECONSTRUCTED_NOTICE =
  "This version predates document snapshots. It is shown reconstructed from its frozen profile data and may differ from the document you saw when it was created.";

/**
 * The document of a version, from version-owned data only. The current Resume
 * Profile is never consulted: a version is an immutable snapshot.
 */
function resolveVersionDocument(version: ResumeVersion): {
  latexSource: string;
  badge: string;
  notice?: string;
} {
  if (version.document) {
    return {
      latexSource: version.document.latexSource,
      badge:
        version.document.kind === "custom_preserved"
          ? "Your custom LaTeX (preserved)"
          : "Generated document",
    };
  }
  const sel = version.selectedRecordIds;
  return {
    latexSource: generateLatexFromProfile(version.masterProfileSnapshot, {
      priorityExperienceIds: sel.experienceIds,
      priorityProjectIds: sel.projectIds,
      prioritySkillIds: sel.skillIds,
      priorityCertificationIds: sel.certificationIds,
    }),
    badge: "Reconstructed",
    notice: RECONSTRUCTED_NOTICE,
  };
}

interface ResumeVersionViewerProps {
  profileId: string;
  versionId: string;
}

export function ResumeVersionViewer({
  profileId,
  versionId,
}: ResumeVersionViewerProps) {
  const [version, setVersion] = useState<ResumeVersion | null>(null);
  const [profile, setProfile] = useState<ResumeProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadVersionData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [vRes, pRes] = await Promise.all([
        fetch(`/api/resume-profiles/${profileId}/versions/${versionId}`, {
          cache: "no-store",
        }),
        fetch(`/api/resume-profiles/${profileId}`, { cache: "no-store" }),
      ]);

      if (!vRes.ok) {
        throw new Error("Resume version snapshot not found.");
      }

      const vData = (await vRes.json()) as ResumeVersion;
      setVersion(vData);

      if (pRes.ok) {
        const pData = (await pRes.json()) as ResumeProfile;
        setProfile(pData);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load version.");
    } finally {
      setLoading(false);
    }
  }, [profileId, versionId]);

  useEffect(() => {
    void loadVersionData();
  }, [loadVersionData]);

  const versionDocument = useMemo(
    () => (version ? resolveVersionDocument(version) : null),
    [version],
  );

  if (loading) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-3 text-muted">
        <Loader2 className="h-6 w-6 animate-spin text-brand-deep" />
        <span className="text-xs font-medium">Loading version…</span>
      </div>
    );
  }

  if (!version) {
    return (
      <div className="max-w-4xl mx-auto card p-8 text-center space-y-4">
        <h2 className="text-lg font-bold text-ink">Version Not Found</h2>
        <p className="text-xs text-muted">
          {error ?? "The requested resume version snapshot could not be retrieved."}
        </p>
        <Link
          href={`/resumes/${profileId}`}
          className="btn btn-primary"
        >
          <ArrowLeft className="w-4 h-4" /> Back to resume
        </Link>
      </div>
    );
  }

  const snapshot = version.masterProfileSnapshot;

  return (
    <div className="space-y-6">
      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href={`/resumes/${profileId}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to {profile?.name ?? "Profile Workspace"}</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="btn btn-secondary btn-sm"
          >
            <Printer className="w-3.5 h-3.5 text-muted" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Hero Header */}
      <div className="card p-6 sm:p-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-mint-line bg-mint-soft px-2.5 py-0.5 text-2xs font-bold text-brand-deep">
                Saved version
              </span>
              <span className="text-xs text-muted">
                Created {new Date(version.createdAt).toLocaleString()}
              </span>
            </div>

            <h1 className="text-3xl font-medium tracking-tight text-ink">
              {version.targetCompany
                ? `${version.targetRole ?? "Resume"} at ${version.targetCompany}`
                : (profile?.name ?? "Resume")}
            </h1>

            <p className="text-xs text-muted">
              From career profile version {snapshot.version}
            </p>
          </div>

          {version.confidence != null && (
            <div className="rounded-xl border border-good-line bg-good-wash p-3 text-right">
              <div className="text-2xs text-good font-semibold">Confidence</div>
              <div className="text-lg font-bold text-good">
                {Math.round(version.confidence * 100)}%
              </div>
            </div>
          )}
        </div>

        {/* Targeting explanation if job-targeted */}
        {version.explanation && (
          <div className="rounded-xl border border-mint-line bg-mint-soft p-3.5 text-xs text-ink leading-relaxed">
            <span className="font-bold text-brand-deep">Why it fits:</span>{" "}
            {version.explanation}
          </div>
        )}
      </div>

      {/* Resume Live Preview */}
      <div className="card p-6">
        {versionDocument && (
          <ResumePreview
            masterProfile={snapshot}
            selectedVersion={version}
            fixedLatexSource={versionDocument.latexSource}
            documentBadge={versionDocument.badge}
            notice={versionDocument.notice}
          />
        )}
      </div>

      <VersionSelectionReview
        key={version.id}
        profileId={profileId}
        versionId={version.id}
      />
    </div>
  );
}
