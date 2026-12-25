import type { WorkspaceOverview } from "@repo/types";

import type { ProfileChecklistItem } from "@/components/dashboard/next-step";

export function getProfileChecklist(profile: WorkspaceOverview["profile"]): {
  items: ProfileChecklistItem[];
  completeness: number;
} {
  const parts = [
    { id: "personal", label: "Personal details", completed: profile?.hasIdentity ?? false, weight: 25 },
    { id: "experience", label: "Experience", completed: (profile?.roles ?? 0) > 0, weight: 25 },
    { id: "skills", label: "Skills", completed: (profile?.skills ?? 0) > 0, weight: 15 },
    { id: "education", label: "Education", completed: (profile?.education ?? 0) > 0, weight: 25 },
    { id: "certifications", label: "Certifications", completed: (profile?.certifications ?? 0) > 0, weight: 10 },
  ];
  return {
    items: parts,
    completeness: parts.reduce((sum, part) => sum + (part.completed ? part.weight : 0), 0),
  };
}

interface Step {
  title: string;
  description: string;
  ctaText: string;
  ctaHref: string;
}

const PROFILE_STEPS: Record<string, Step> = {
  personal: {
    title: "Add your name and headline",
    description: "They appear on every resume and help match you to the right level of role.",
    ctaText: "Edit details",
    ctaHref: "/career",
  },
  experience: {
    title: "Add your experience",
    description: "Job matches are scored against it, so this is what makes your matches useful.",
    ctaText: "Add experience",
    ctaHref: "/career",
  },
  skills: {
    title: "Add your skills",
    description: "Skills count the most when CareerOS works out how well a job fits.",
    ctaText: "Add skills",
    ctaHref: "/career",
  },
  education: {
    title: "Add your education",
    description: "Many roles ask for a degree or equivalent. Add yours so it shows on your resumes.",
    ctaText: "Add education",
    ctaHref: "/career",
  },
  certifications: {
    title: "Add your certifications",
    description: "If you have any, they help back up the skills on your profile.",
    ctaText: "Add certifications",
    ctaHref: "/career",
  },
};

/** The one thing worth doing next, in the order the product needs them. */
export function getNextStep(overview: WorkspaceOverview, items: ProfileChecklistItem[]): Step {
  const missing = items.find((item) => !item.completed);
  const profileStep = missing && PROFILE_STEPS[missing.id];
  if (profileStep) return profileStep;

  if (overview.jobs.total === 0) {
    return {
      title: "Add your first job",
      description: "Your profile is ready. Paste a job you like and see how well it fits.",
      ctaText: "Open Job Radar",
      ctaHref: "/jobs",
    };
  }
  if (Object.values(overview.applications.byStatus).every((n) => n === 0)) {
    return {
      title: "Start tracking a job",
      description: "Pick one of your best matches and follow it from saved to offer.",
      ctaText: "Review matches",
      ctaHref: "/jobs",
    };
  }
  return {
    title: "Keep your applications moving",
    description: "Update their stages and set follow-up dates so nothing slips.",
    ctaText: "Open applications",
    ctaHref: "/applications",
  };
}
