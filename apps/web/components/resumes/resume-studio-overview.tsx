"use client";

import type { ResumeProfile, ResumeVersion } from "@repo/types";
import {
  ArrowRight,
  Clock,
  Eye,
  FileCode,
  Plus,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useState } from "react";

import { PageHeader } from "@/components/ui/page-header";

export function ResumeStudioOverview() {
  const [profiles, setProfiles] = useState<ResumeProfile[]>([]);
  const [recentVersions, setRecentVersions] = useState<
    { profile: ResumeProfile; version: ResumeVersion }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/resume-profiles", {
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) {
        throw new Error("Failed to load resume profiles.");
      }
      const profs = (await res.json()) as ResumeProfile[];
      setProfiles(profs);

      // Fetch versions for all profiles to compile version inventory
      const allVersions: { profile: ResumeProfile; version: ResumeVersion }[] =
        [];
      await Promise.all(
        profs.map(async (p) => {
          try {
            const vRes = await fetch(`/api/resume-profiles/${p.id}/versions`, {
              cache: "no-store",
              signal: AbortSignal.timeout(8000),
            });
            if (vRes.ok) {
              const vers = (await vRes.json()) as ResumeVersion[];
              vers.forEach((v) => allVersions.push({ profile: p, version: v }));
            }
          } catch {
            /* ignore single profile failure */
          }
        }),
      );

      // Sort newest versions first
      allVersions.sort(
        (a, b) =>
          new Date(b.version.createdAt).getTime() -
          new Date(a.version.createdAt).getTime(),
      );
      setRecentVersions(allVersions);
    } catch (err) {
      if (err instanceof DOMException && err.name === "TimeoutError") {
        setError("Request timed out: backend took too long to respond.");
      } else {
        setError(err instanceof Error ? err.message : "Unable to load resumes.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="card p-6 animate-pulse space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-line" />
            <div className="h-5 w-44 bg-line rounded-md" />
          </div>
          <div className="h-3.5 w-full max-w-lg bg-sunken rounded-md" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 card p-5 animate-pulse space-y-3">
              <div className="h-4 w-36 bg-line rounded-md" />
              <div className="h-3.5 w-48 bg-sunken rounded-md" />
              <div className="h-8 w-full bg-canvas rounded-lg mt-4" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error && profiles.length === 0) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-danger-line bg-white p-8 text-center space-y-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-danger-wash text-danger mx-auto">
            <RefreshCw className="h-6 w-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base font-bold text-ink">
              Unable to Load Resume Studio
            </h3>
            <p className="text-xs text-muted leading-relaxed">
              {error}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void loadData()}
              className="btn btn-primary"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
            <Link
              href="/resumes/new"
              className="btn btn-secondary"
            >
              <Plus className="h-3.5 w-3.5 text-muted" />
              <span>Create Profile Directly</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resume Studio"
        description="Keep one resume per direction, then create a version for each job. Earlier versions are never changed."
        actions={
          <>
            <button type="button" onClick={() => void loadData()} className="btn btn-secondary">
              <RefreshCw className="h-4 w-4 text-muted" />
              Refresh
            </button>
            <Link href="/resumes/new" className="btn btn-primary">
              <Plus className="h-4 w-4" />
              New resume
            </Link>
          </>
        }
      />

      {error && (
        <div className="rounded-xl border border-danger-line bg-danger-wash p-4 text-xs text-danger">
          {error}
        </div>
      )}

      {/* Profiles Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-muted">
            Your resumes ({profiles.length})
          </h2>
          <span className="text-xs text-muted">
            One per direction
          </span>
        </div>

        {profiles.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-line bg-white p-8 text-center gap-3">
            <FileCode className="w-8 h-8 text-brand-deep" />
            <div className="text-sm font-bold text-ink">
              No Resume Profiles Yet
            </div>
            <p className="text-xs text-muted max-w-sm text-center">
              Create one to choose what comes first, or import your own LaTeX template.
            </p>
            <Link
              href="/resumes/new"
              className="btn btn-primary"
            >
              <Plus className="w-4 h-4" /> Create Profile Now
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {profiles.map((p) => {
              const versionCount = recentVersions.filter(
                (v) => v.profile.id === p.id,
              ).length;
              return (
                <div
                  key={p.id}
                  className="card p-5 space-y-3 flex flex-col justify-between hover:border-line-strong transition-colors group"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-ink group-hover:text-brand-deep transition-colors text-sm">
                        {p.name}
                      </h3>
                      <span className="rounded-full border border-line bg-canvas px-2 py-0.5 text-2xs text-ink-soft font-medium shrink-0 whitespace-nowrap">
                        {versionCount} {versionCount === 1 ? "version" : "versions"}
                      </span>
                    </div>

                    <p className="text-xs text-brand-deep font-semibold">
                      {p.roleFocus ?? "General Professional Focus"}
                    </p>

                    {p.summaryGuidance && (
                      <p className="text-2xs text-muted line-clamp-2 leading-relaxed">
                        {p.summaryGuidance}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-line flex items-center justify-between text-xs">
                    <span className="text-2xs text-muted">
                      Updated {new Date(p.updatedAt).toLocaleDateString()}
                    </span>
                    <Link
                      href={`/resumes/${p.id}`}
                      className="inline-flex items-center gap-1 text-brand-deep hover:text-ink font-semibold text-xs transition-colors"
                    >
                      Open <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Persistent Versions Inventory */}
      <div className="space-y-3 pt-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-muted">
            Saved versions ({recentVersions.length})
          </h2>
          <span className="text-xs text-muted">
            Saved copies for specific jobs
          </span>
        </div>

        {recentVersions.length === 0 ? (
          <div className="card p-6 text-center text-xs text-muted">
            No versions yet. Open a job and choose &quot;Create a resume for this job&quot; to make one.
          </div>
        ) : (
          <div className="card divide-y divide-line overflow-hidden">
            {recentVersions.slice(0, 10).map(({ profile, version }) => (
              <div
                key={version.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-canvas/70 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ink text-xs">
                      {version.targetCompany
                        ? `${version.targetRole ?? "Resume"} at ${version.targetCompany}`
                        : profile.name}
                    </span>
                    <span className="rounded border border-mint-line/80 bg-mint-soft px-1.5 py-0.5 text-2xs font-bold text-brand-deep">
                      {version.outputFormat}
                    </span>
                  </div>
                  <div className="text-2xs text-muted flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>Profile: {profile.name}</span>
                    <span className="hidden sm:inline">·</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-muted" />
                      {new Date(version.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                    {version.confidence != null && (
                      <>
                        <span>·</span>
                        <span className="text-good font-semibold">
                          Confidence: {Math.round(version.confidence * 100)}%
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    href={`/resumes/${profile.id}/versions/${version.id}`}
                    className="btn btn-secondary btn-sm"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
