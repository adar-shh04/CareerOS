"use client";

import type {
  CareerHandbookResponse,
  HandbookCareerPath,
  MarketIntelligenceResponse,
  MasterCareerProfile,
} from "@repo/types";
import {
  Activity,
  BookOpen,
  CheckCircle2,
  Compass,
  ExternalLink,
  Globe2,
  Key,
  Layers,
  Loader2,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useState } from "react";

import { PageHeader } from "@/components/ui/page-header";

export interface MarketInsightsViewProps {
  masterProfile?: MasterCareerProfile | null;
}

/** Plain-language notices; the raw provider message is never shown. */
const DEFAULT_NOTICE = "The AI summary isn't available right now.";
const NOTICE_BY_REASON: Partial<Record<string, string>> = {
  no_data: "Add some jobs to see what employers ask for.",
};

export function MarketInsightsView({ masterProfile: initialProfile }: MarketInsightsViewProps = {}) {
  const [activeTab, setActiveTab] = useState<"market" | "handbook">("market");
  const [loading, setLoading] = useState(true);
  const [masterProfile, setMasterProfile] = useState<MasterCareerProfile | null>(
    initialProfile ?? null,
  );
  const [marketData, setMarketData] = useState<MarketIntelligenceResponse | null>(null);
  const [handbookData, setHandbookData] = useState<CareerHandbookResponse | null>(null);
  const [selectedPathIndex, setSelectedPathIndex] = useState(0);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [profRes, marketRes, handRes] = await Promise.all([
        initialProfile ? Promise.resolve(null) : fetch("/api/career-profile", { cache: "no-store" }),
        fetch("/api/insights/market", { cache: "no-store" }),
        fetch("/api/insights/handbook", { cache: "no-store" }),
      ]);

      if (initialProfile) {
        setMasterProfile(initialProfile);
      } else if (profRes?.ok) {
        const data = (await profRes.json()) as MasterCareerProfile;
        setMasterProfile(data);
      }

      if (marketRes.ok) {
        const data = (await marketRes.json()) as MarketIntelligenceResponse;
        setMarketData(data);
      }

      if (handRes.ok) {
        const data = (await handRes.json()) as CareerHandbookResponse;
        setHandbookData(data);
      }
    } catch {
      // Graceful fallback
    } finally {
      setLoading(false);
    }
  }, [initialProfile]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const userSkillsSet = useMemo(() => {
    return new Set(
      masterProfile?.skills.map((s) => s.name.toLowerCase().trim()) ?? [],
    );
  }, [masterProfile]);

  // Skill demand comes only from real ingested listings (counts per listing in
  // the analyzed sample). With no ingested data there is nothing to show — no
  // placeholder benchmarks or growth figures are invented.
  const sampleSize = marketData?.sampleSize ?? 0;
  const skillsList = useMemo(() => {
    const demand =
      marketData?.skillDemand ??
      (marketData?.topRequiredSkills ?? []).map((skill) => ({ skill, jobCount: undefined }));
    return demand.map(({ skill, jobCount }) => ({
      name: skill,
      demand:
        jobCount !== undefined && sampleSize > 0
          ? `${String(jobCount)} of ${String(sampleSize)} listings`
          : "—",
      hasSkill: userSkillsSet.has(skill.toLowerCase().trim()),
    }));
  }, [marketData, sampleSize, userSkillsSet]);

  const matchedSkillsCount = useMemo(() => {
    return skillsList.filter((s) => s.hasSkill).length;
  }, [skillsList]);

  const activeHandbookPath: HandbookCareerPath | null =
    handbookData?.careerPaths[selectedPathIndex] ?? null;

  if (loading) {
    return (
      <div className="py-24 text-center text-muted flex items-center justify-center gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-brand-deep" />
        <span className="text-xs font-medium">Loading insights…</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Header */}
      <div className="flex justify-between items-center flex-wrap gap-4">
        <PageHeader
          title="Insights"
          description="What employers on your radar ask for, and how your profile compares."
        />

        {/* Tab Switcher */}
        <div className="flex rounded-full border border-line bg-surface p-1 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab("market")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
              activeTab === "market"
                ? "bg-mint text-ink"
                : "text-muted hover:text-ink"
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-brand-deep" />
            Skills in demand
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("handbook")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold transition-colors ${
              activeTab === "handbook"
                ? "bg-mint text-ink"
                : "text-muted hover:text-ink"
            }`}
          >
            <Compass className="w-3.5 h-3.5 text-brand-deep" />
            Career handbook
          </button>
        </div>
      </div>

      {activeTab === "market" ? (
        <>
          {/* AI / BYOK Status Notice if applicable */}
          {marketData && !marketData.available && (
            <div className="p-4 rounded-xl bg-coral-wash/80 border border-coral-line flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-2.5">
                <Key className="w-4 h-4 text-coral-deep shrink-0" />
                <div className="text-xs text-coral-deep">
                  <strong className="font-semibold">{NOTICE_BY_REASON[marketData.failureReason ?? ""] ?? DEFAULT_NOTICE}</strong>{" "}
                  {skillsList.length > 0
                    ? "The numbers below are counted directly from your jobs."
                    : null}
                </div>
              </div>
              <Link
                href={marketData.failureReason === "no_data" ? "/jobs" : "/settings"}
                className="text-xs font-semibold text-coral-deep hover:text-coral-deep underline"
              >
                {marketData.failureReason === "no_data"
                  ? "Open Job Radar"
                  : "Check AI settings"}
              </Link>
            </div>
          )}

          {/* Banner */}
          <div className="p-6 card">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-brand-deep" />
              <h2 className="text-lg font-bold text-ink tracking-tight">
                How you compare
              </h2>
            </div>
            <p className="text-xs text-muted leading-relaxed max-w-3xl">
              {marketData?.insightsSummary ??
                "The skills in your profile, compared with what the jobs on your radar require."}
            </p>

            <div className="flex gap-2.5 mt-4 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-mint-soft border border-mint-line/80 text-brand-deep text-xs font-semibold">
                <Activity className="w-3.5 h-3.5" />
                {marketData?.jobDataCount
                  ? `${String(sampleSize)} of ${String(marketData.jobDataCount)} jobs analyzed`
                  : "No jobs yet"}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-good-wash border border-good-line text-good text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {matchedSkillsCount} of {skillsList.length} top skills in your profile
              </span>
            </div>
          </div>

          {/* Summary Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-5 card">
              <div className="text-2xs text-muted font-semibold">
                Skill overlap
              </div>
              <div className="text-2xl font-bold text-brand-deep mt-1">
                {skillsList.length > 0
                  ? `${String(Math.round((matchedSkillsCount / skillsList.length) * 100))}%`
                  : "0%"}
              </div>
              <div className="text-xs text-muted mt-1">
                {matchedSkillsCount} of the top {skillsList.length} skills
              </div>
            </div>

            <div className="p-5 card">
              <div className="text-2xs text-muted font-semibold">
                Your profile
              </div>
              <div className="text-2xl font-bold text-good mt-1">
                {masterProfile?.skills.length ?? 0} skills
              </div>
              <div className="text-xs text-muted mt-1">
                {masterProfile?.experiences.length ?? 0} roles &amp; {masterProfile?.projects.length ?? 0} projects
              </div>
            </div>

            <div className="p-5 card">
              <div className="text-2xs text-muted font-semibold">
                Remote role on your radar
              </div>
              <div className="text-base font-bold text-ink mt-1">
                {marketData?.topRemoteRoles?.[0] ?? "No remote listings yet"}
              </div>
              <div className="text-xs text-muted mt-1">
                First remote role in the analyzed listings
              </div>
            </div>
          </div>

          {/* Skill Demand Comparison Table */}
          <div className="card overflow-hidden">
            <div className="p-4 px-5 border-b border-line flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-ink">
                  Skills employers ask for
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Counted from the jobs on your radar.
                </p>
              </div>
              <Link
                href="/career"
                className="text-xs font-semibold text-brand-deep hover:text-ink transition-colors"
              >
                Update profile
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line/80 bg-canvas text-muted text-2xs">
                    <th className="py-3 px-4 font-semibold">Skill</th>
                    <th className="py-3 px-4 font-semibold">Asked for in</th>
                    <th className="py-3 px-4 font-semibold">Your profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {skillsList.length === 0 && (
                    <tr>
                      <td colSpan={3} className="py-6 px-4 text-center text-muted">
                        No jobs yet. Add some in Job Radar to see which skills employers ask for.
                      </td>
                    </tr>
                  )}
                  {skillsList.map((s, idx) => (
                    <tr key={s.name || idx} className="hover:bg-canvas/70 transition-colors">
                      <td className="py-3 px-4 font-semibold text-ink">
                        {s.name}
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-ink-soft font-semibold">{s.demand}</span>
                      </td>
                      <td className="py-3 px-4">
                        {s.hasSkill ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-good-wash border border-good-line text-good text-2xs font-semibold">
                            <CheckCircle2 className="w-3 h-3" />
                            In your profile
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sunken border border-line text-ink-soft text-2xs font-medium">
                            Not in your profile
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Career Handbook View */
        <div className="flex flex-col gap-6">
          {/* Path Selector Tabs */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {handbookData?.careerPaths.map((p, idx) => {
              const isSelected = idx === selectedPathIndex;
              return (
                <button
                  key={p.fieldId || idx}
                  type="button"
                  onClick={() => setSelectedPathIndex(idx)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all ${
                    isSelected
                      ? "bg-white border-2 border-brand text-brand-deep font-bold"
                      : "bg-white border border-line text-ink-soft hover:text-ink hover:border-line-strong"
                  }`}
                >
                  {p.title}
                </button>
              );
            })}
          </div>

          {activeHandbookPath ? (
            <div className="flex flex-col gap-5">
              {/* Path Overview Card */}
              <div className="p-6 card">
                <div className="flex items-center gap-2 mb-2">
                  <BookOpen className="w-5 h-5 text-brand-deep" />
                  <h2 className="text-lg font-bold text-ink tracking-tight">
                    {activeHandbookPath.title}
                  </h2>
                </div>
                <p className="text-xs text-muted leading-relaxed max-w-3xl">
                  {activeHandbookPath.description}
                </p>

                {/* Common Roles */}
                <div className="mt-4">
                  <div className="text-2xs text-muted font-semibold">
                    Target Roles
                  </div>
                  <div className="flex gap-1.5 flex-wrap mt-1.5">
                    {activeHandbookPath.commonRoles.map((role) => (
                      <span
                        key={role}
                        className="text-xs px-2.5 py-1 rounded-md bg-canvas border border-line/70 text-ink font-medium"
                      >
                        {role}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Core Skills & Tech */}
                <div className="mt-4">
                  <div className="text-2xs text-muted font-semibold">
                    Core Technologies &amp; Competencies
                  </div>
                  <div className="flex gap-1.5 flex-wrap mt-1.5">
                    {activeHandbookPath.technologies.concat(activeHandbookPath.coreSkills).map((tech) => (
                      <span
                        key={tech}
                        className="text-xs px-2.5 py-1 rounded-md bg-mint-soft border border-mint-line/80 text-brand-deep font-semibold"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Learning Path & Study Resources Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Learning Milestones */}
                <div className="p-5 card">
                  <div className="flex items-center gap-2 mb-4">
                    <Layers className="w-4 h-4 text-brand-deep" />
                    <h3 className="text-sm font-bold text-ink">
                      Curated Roadmap Milestones
                    </h3>
                  </div>

                  <div className="flex flex-col gap-3">
                    {activeHandbookPath.learningPath.map((step, idx) => (
                      <div
                        key={step || idx}
                        className="flex items-start gap-3 p-3 rounded-lg bg-canvas/80 border border-line/70"
                      >
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-mint text-brand-deep text-xs font-bold shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span className="text-xs text-ink leading-relaxed">
                          {step}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Study Resources */}
                <div className="p-5 card">
                  <div className="flex items-center gap-2 mb-4">
                    <Globe2 className="w-4 h-4 text-brand-deep" />
                    <h3 className="text-sm font-bold text-ink">
                      Recommended Study Resources
                    </h3>
                  </div>

                  <div className="flex flex-col gap-3">
                    {activeHandbookPath.studyResources.map((res, idx) => (
                      <a
                        key={res.url || idx}
                        href={res.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block p-3.5 rounded-lg bg-canvas/80 border border-line/70 hover:border-mint-line hover:bg-mint-soft transition-all group"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-brand-deep group-hover:text-ink transition-colors">
                            {res.title}
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 text-muted" />
                        </div>
                        <p className="text-xs text-muted mt-1 m-0">
                          {res.description}
                        </p>
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-muted text-xs">
              No handbook path selected.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
