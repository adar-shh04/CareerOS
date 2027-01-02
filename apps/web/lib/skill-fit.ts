import type { JobLead } from "@repo/types";

const NAMED = 3;

/** "You have 3 of the 4 skills it asks for. Missing: React." */
export function describeSkillFit({
  requiredSkills,
  missingSkills,
}: Pick<JobLead, "requiredSkills" | "missingSkills">): string | null {
  const total = requiredSkills.length;
  if (total === 0 || !missingSkills) return null;
  // Matching lower-cases skills; show them the way the job spells them.
  const keys = new Set(missingSkills.map((skill) => skill.toLowerCase()));
  const missing = requiredSkills.filter((skill) => keys.has(skill.toLowerCase()));
  if (missing.length === 0) {
    return total === 1 ? "You have the skill it asks for." : `You have all ${String(total)} skills it asks for.`;
  }
  const more = missing.length - NAMED;
  const named = missing.slice(0, NAMED).join(", ") + (more > 0 ? ` and ${String(more)} more` : "");
  const have = total - missing.length;
  return have === 0
    ? `It asks for ${named}, which your profile doesn't list.`
    : `You have ${String(have)} of the ${String(total)} skills it asks for. Missing: ${named}.`;
}
