import type { EmailEventRecord, WorkspaceOverview } from "@repo/types";
import { FileText, MessageCircle, Radar, Route, TrendingUp, UserRound } from "lucide-react";

import { PageHeader } from "@/components/ui/page-header";
import type { TrackedApplication } from "@/lib/api";
import { ACTIVE_STAGES, STAGE_LABELS } from "@/lib/application-board";
import { nextAppointment } from "@/lib/email-details";

import { AreaCard } from "./area-card";
import { HomeEmails } from "./home-emails";
import { JobLeads } from "./job-leads";
import { getProfileChecklist } from "./profile-checklist";
import { TaskList } from "./task-list";

const count = (n: number, one: string, many = `${one}s`) => `${String(n)} ${n === 1 ? one : many}`;

interface HomeViewProps {
  firstName: string;
  overview: WorkspaceOverview;
  applications: TrackedApplication[];
  emails: EmailEventRecord[];
  serverNow: string;
}

/** The console home: what needs the person, jobs to decide on, then every area. */
export function HomeView({ firstName, overview, applications, emails, serverNow }: HomeViewProps) {
  const { profile, jobs, resumes, coach, insights } = overview;
  const { byStatus, last: lastStage } = overview.applications;
  const { items, completeness } = getProfileChecklist(profile);
  const active = ACTIVE_STAGES.reduce((sum, stage) => sum + byStatus[stage], 0);
  const missing = items.filter((item) => !item.completed);
  const upcoming = nextAppointment(applications);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="What to do next, and where everything stands."
      />

      <HomeEmails emails={emails} applications={applications} />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[2fr_3fr]">
        <TaskList overview={overview} applications={applications} serverNow={serverNow} />
        <JobLeads jobs={overview.jobs} />
      </div>

      <h2 className="-mb-4 text-xl font-medium tracking-tight text-ink">Where everything stands</h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <AreaCard
          href="/career"
          name="Career Profile"
          icon={UserRound}
          headline={completeness === 100 ? "Your profile is complete" : `${String(completeness)}% complete`}
          detail={
            missing[0]
              ? `Still to add: ${missing.map((item) => item.label.toLowerCase()).join(", ")}`
              : `${count(profile?.roles ?? 0, "role")}, ${count(profile?.skills ?? 0, "skill")}, ${count(profile?.projects ?? 0, "project")}`
          }
          last={profile && { text: "Profile updated", at: profile.updatedAt }}
        >
          <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
            <span className="block h-full rounded-full bg-brand" style={{ width: `${String(completeness)}%` }} />
          </span>
        </AreaCard>

        <AreaCard
          href="/jobs"
          name="Job Radar"
          icon={Radar}
          headline={
            jobs.total > 0
              ? `${count(jobs.total, "job")} on your radar`
              : jobs.search === "running"
                ? "Searching for jobs"
                : "Add your first job"
          }
          detail={
            jobs.total > 0
              ? `${String(jobs.undecided)} to decide on, ${String(jobs.saved)} saved`
              : jobs.search === "running"
                ? "They'll appear here in a few minutes"
                : "Paste a description or a link to see how well it fits"
          }
          last={
            jobs.last && {
              text: `${jobs.last.action === "added" ? "Added" : "Saved"} ${jobs.last.title} at ${jobs.last.company}`,
              at: jobs.last.at,
            }
          }
        />

        <AreaCard
          href="/applications"
          name="Applications"
          icon={Route}
          headline={active > 0 ? `${String(active)} in progress` : "Nothing in progress"}
          detail={
            upcoming
              ? `Next: ${upcoming}`
              : overview.applications.toReview > 0
                ? `${count(overview.applications.toReview, "email")} ${overview.applications.toReview === 1 ? "needs" : "need"} your answer`
                : active > 0
              ? ACTIVE_STAGES.filter((stage) => byStatus[stage] > 0)
                  .map((stage) => `${String(byStatus[stage])} ${STAGE_LABELS[stage].toLowerCase()}`)
                  .join(", ")
              : "Track a job from saved to offer"
          }
          last={
            lastStage && {
              text:
                lastStage.status === "saved"
                  ? `Started tracking ${lastStage.title}`
                  : `Moved to ${STAGE_LABELS[lastStage.status].toLowerCase()}: ${lastStage.title}`,
              at: lastStage.at,
            }
          }
        />

        <AreaCard
          href="/resumes"
          name="Resume Studio"
          icon={FileText}
          headline={resumes.profiles > 0 ? count(resumes.profiles, "resume") : "Create your first resume"}
          detail={
            resumes.versions > 0
              ? `${count(resumes.versions, "version")} saved for specific jobs`
              : "Save a version for each job you go for"
          }
          last={
            resumes.last && {
              text: `${resumes.last.action === "created" ? "Created" : "Edited"} ${resumes.last.name}`,
              at: resumes.last.at,
            }
          }
        />

        <AreaCard
          href="/coach"
          name="AI Coach"
          icon={MessageCircle}
          headline={coach.resumeName ? "Review your resume" : "Needs a resume first"}
          detail={
            coach.aiAvailable
              ? "Written suggestions are on"
              : "Working without AI. Add a key for written suggestions"
          }
          last={
            resumes.last?.action === "edited"
              ? { text: `Last resume change: ${resumes.last.name}`, at: resumes.last.at }
              : null
          }
          empty="Every suggestion waits for your approval"
        />

        <AreaCard
          href="/insights"
          name="Insights"
          icon={TrendingUp}
          headline={insights.topGap ? `Most asked for: ${insights.topGap.skill}` : "No skill gaps found"}
          detail={
            insights.topGap
              ? `${count(insights.topGap.jobs, "job")} ${insights.topGap.jobs === 1 ? "wants" : "want"} it, and it isn't in your profile`
              : insights.jobsCompared > 0
                ? "Your profile covers what your jobs ask for"
                : "Add jobs to see which skills employers want"
          }
          last={
            jobs.last && insights.jobsCompared > 0
              ? { text: `Compared with ${count(insights.jobsCompared, "job")}`, at: jobs.last.at }
              : null
          }
          empty={insights.jobsCompared > 0 ? `Compared with ${count(insights.jobsCompared, "job")}` : undefined}
        />
      </div>
    </div>
  );
}
