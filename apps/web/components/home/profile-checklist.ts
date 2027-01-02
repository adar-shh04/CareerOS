import type { WorkspaceOverview } from "@repo/types";

export function getProfileChecklist(profile: WorkspaceOverview["profile"]): {
  items: { id: string; label: string; completed: boolean }[];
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
