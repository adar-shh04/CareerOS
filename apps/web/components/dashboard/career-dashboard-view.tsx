"use client";

import type {
  CareerHandbookResponse,
  JobOpportunity,
  MasterCareerProfile,
} from "@repo/types";
import React, { useEffect, useMemo, useState } from "react";

import { PageHeader } from "@/components/ui/page-header";
import type { TrackedApplication } from "@/lib/api";

import { ApplicationActivity } from "./application-activity";
import {
  CareerInsightsCard,
  type HandbookHighlight,
  type MarketSkillDemand,
} from "./career-insights-card";
import { CareerRoute } from "./career-route";
import { FollowUpReminders } from "./follow-up-reminders";
import { JobRadarPreview } from "./job-radar-preview";
import { NextStep } from "./next-step";

export interface CareerDashboardProps {
  initialProfile?: MasterCareerProfile | null;
  initialJobs?: JobOpportunity[];
  initialApplications?: TrackedApplication[];
  initialHandbook?: CareerHandbookResponse | null;
  userName?: string;
}

export function CareerDashboardView({
  initialProfile = null,
  initialJobs = [],
  initialApplications = [],
  initialHandbook = null,
  userName = "Member",
}: CareerDashboardProps) {
  const [profile, setProfile] = useState<MasterCareerProfile | null>(
    initialProfile,
  );
  const [jobs, setJobs] = useState<JobOpportunity[]>(initialJobs);
  const [applications, setApplications] = useState<TrackedApplication[]>(
    initialApplications,
  );
  const [handbookHighlights, setHandbookHighlights] = useState<
    HandbookHighlight[]
  >(
    initialHandbook
      ? initialHandbook.careerPaths.slice(0, 3).map((p) => ({
          title: p.title,
          category: "Career Pathway",
          href: `/insights#${p.fieldId}`,
        }))
      : [],
  );
  const [loading, setLoading] = useState(
    !initialProfile && initialJobs.length === 0 && !initialHandbook,
  );

  // Client data fetch if not provided via initial server props
  useEffect(() => {
    let isMounted = true;

    async function loadDashboardData() {
      try {
        const promises: Promise<unknown>[] = [];

        if (!initialHandbook) {
          promises.push(
            fetch("/api/insights/handbook")
              .then((r) =>
                r.ok ? (r.json() as Promise<CareerHandbookResponse>) : null,
              )
              .then((data) => {
                if (isMounted && data) {
                  setHandbookHighlights(
                    data.careerPaths.slice(0, 3).map((p) => ({
                      title: p.title,
                      category: "Career Pathway",
                      href: `/insights#${p.fieldId}`,
                    })),
                  );
                }
              }),
          );
        }

        if (!initialProfile && initialJobs.length === 0) {
          promises.push(
            fetch("/api/career-profile")
              .then((r) => (r.ok ? r.json() : null))
              .then((data) => {
                if (isMounted && data) {
                  setProfile(data as MasterCareerProfile);
                }
              }),
            fetch("/api/jobs?limit=6")
              .then((r) => (r.ok ? r.json() : []))
              .then((data) => {
                if (isMounted && Array.isArray(data)) {
                  setJobs(data as JobOpportunity[]);
                }
              }),
            fetch("/api/applications")
              .then((r) => (r.ok ? r.json() : []))
              .then((data) => {
                if (isMounted && Array.isArray(data)) {
                  setApplications(data as TrackedApplication[]);
                }
              }),
          );
        }

        if (promises.length > 0) {
          await Promise.allSettled(promises);
        }
      } catch (err) {
        console.error("Failed to load dashboard data:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    void loadDashboardData();

    return () => {
      isMounted = false;
    };
  }, [initialHandbook, initialProfile, initialJobs.length]);

  // Deterministic Career Readiness Calculation
  const { profileReadiness, checklistItems } = useMemo(() => {
    if (!profile) {
      return {
        profileReadiness: 0,
        checklistItems: [
          { id: "personal", label: "Personal details", completed: false },
          { id: "education", label: "Education", completed: false },
          { id: "skills", label: "Skills & experience", completed: false },
          { id: "certifications", label: "Certifications", completed: false },
        ],
      };
    }

    const hasIdentity =
      profile.identity.fullName.trim().length > 0 &&
      (profile.identity.headline?.trim().length ?? 0) > 0;
    const hasEducation = profile.education.length > 0;
    const hasExperience = profile.experiences.length > 0;
    const hasSkills = profile.skills.length > 0;
    const hasCertifications = profile.certifications.length > 0;

    let score = 0;
    if (hasIdentity) score += 25;
    if (hasEducation) score += 25;
    if (hasExperience) score += 25;
    if (hasSkills) score += 15;
    if (hasCertifications) score += 10;

    return {
      profileReadiness: score,
      checklistItems: [
        { id: "personal", label: "Personal details", completed: hasIdentity },
        { id: "education", label: "Education", completed: hasEducation },
        {
          id: "skills",
          label: "Skills & experience",
          completed: hasSkills && hasExperience,
        },
        {
          id: "certifications",
          label: "Certifications",
          completed: hasCertifications,
        },
      ],
    };
  }, [profile]);

  // Deterministic Next Best Action Prioritization
  const nextBestAction = useMemo(() => {
    if (!profile || profileReadiness < 100) {
      const missing = checklistItems.find((item) => !item.completed);
      if (missing?.id === "personal") {
        return {
          title: "Add your name and headline",
          description:
            "They appear on every resume and help match you to the right level of role.",
          ctaText: "Edit details",
          ctaHref: "/career",
        };
      }
      if (missing?.id === "education") {
        return {
          title: "Add your education",
          description:
            "Many roles ask for a degree or equivalent. Add yours so it shows on your resumes.",
          ctaText: "Add education",
          ctaHref: "/career",
        };
      }
      if (missing?.id === "skills") {
        return {
          title: "Add your skills and experience",
          description:
            "Job matches are scored against these, so this is what makes your matches useful.",
          ctaText: "Add experience",
          ctaHref: "/career",
        };
      }
      return {
        title: "Add your certifications",
        description:
          "If you have any, they help back up the skills on your profile.",
        ctaText: "Add certifications",
        ctaHref: "/career",
      };
    }

    if (jobs.length > 0 && applications.length === 0) {
      return {
        title: "Review your best matches",
        description: "There are jobs on your radar you haven't tracked yet. Pick one and start your first application.",
        ctaText: "Review matches",
        ctaHref: "/jobs",
      };
    }

    if (applications.length > 0) {
      return {
        title: "Keep your applications moving",
        description: `You are tracking ${String(applications.length)} ${applications.length === 1 ? "application" : "applications"}. Update their stages and set follow-up dates.`,
        ctaText: "Open applications",
        ctaHref: "/applications",
      };
    }

    return {
      title: "Add your first job",
      description:
        "Your profile is ready. Paste a job you like and see how well it fits.",
      ctaText: "Open Job Radar",
      ctaHref: "/jobs",
    };
  }, [profile, profileReadiness, checklistItems, jobs.length, applications.length]);

  // Deterministic Live Market Skill Demand from real active jobs
  const marketSkills: MarketSkillDemand[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const job of jobs) {
      for (const skill of job.requiredSkills) {
        const trimmed = skill.trim();
        if (trimmed) {
          counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1);
        }
      }
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [jobs]);

  // Time-of-day greeting (hydration-safe)
  const [greeting, setGreeting] = useState("Welcome back");

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Good morning");
    else if (hour < 18) setGreeting("Good afternoon");
    else setGreeting("Good evening");
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting}, ${userName.split(" ")[0] ?? userName}`}
        description="Here's where your search stands and what to do next."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <CareerRoute applications={applications} />
        </div>
        <div className="grid lg:col-span-4">
          <NextStep
            title={nextBestAction.title}
            description={nextBestAction.description}
            ctaText={nextBestAction.ctaText}
            ctaHref={nextBestAction.ctaHref}
            completeness={profileReadiness}
            items={checklistItems}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          <JobRadarPreview loading={loading} jobs={jobs} />
          <CareerInsightsCard
            loading={loading}
            marketSkills={marketSkills}
            handbookHighlights={handbookHighlights}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <FollowUpReminders applications={applications} />
          <ApplicationActivity loading={loading} applications={applications} />
        </div>
      </div>
    </div>
  );
}
