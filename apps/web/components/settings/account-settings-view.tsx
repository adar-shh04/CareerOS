"use client";

import {
  Building2,
  CheckCircle2,
  LogOut,
  Shield,
  Sparkles,
  User,
} from "lucide-react";
import Link from "next/link";
import React, { Suspense } from "react";

import { GmailSettings } from "@/components/gmail/gmail-settings";
import { JobSearchSettings } from "@/components/job-search/job-search-settings";
import { PageHeader } from "@/components/ui/page-header";
import { useAuth } from "@/providers/auth-provider";

import { ByokSettingsView } from "./byok-settings-view";

interface AccountSettingsViewProps {
  userName?: string;
  userEmail?: string;
  workspaceName?: string;
  workspaceSlug?: string;
}

export function AccountSettingsView({
  userName,
  userEmail,
  workspaceName,
  workspaceSlug,
}: AccountSettingsViewProps) {
  const { session, logout } = useAuth();

  const activeName =
    userName ??
    session?.user.name ??
    session?.user.email.split("@")[0] ??
    "User";
  const activeEmail = userEmail ?? session?.user.email ?? "";
  const activeWsName = workspaceName ?? session?.workspace.name ?? "Workspace";
  const activeWsSlug = workspaceSlug ?? session?.workspace.slug ?? "";

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Your account, job search, Gmail tracking and AI keys." />

      {/* Bento Grid Layout: 2 Columns */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column (5 cols): Identity & Security */}
        <div className="space-y-6 lg:col-span-5">
          {/* Card 1: Account Profile & Workspace */}
          <div className="card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 text-ink">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-mint-soft text-brand-deep">
                <User className="h-4 w-4" />
              </div>
              <h2 className="text-sm font-bold">
                Account
              </h2>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-canvas/70 border border-line space-y-1">
                <span className="text-2xs font-bold text-muted">
                  Name
                </span>
                <div className="font-semibold text-ink text-sm">
                  {activeName}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-canvas/70 border border-line space-y-1">
                <span className="text-2xs font-bold text-muted">
                  Email
                </span>
                <div className="font-semibold text-ink text-sm truncate">
                  {activeEmail}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-canvas/70 border border-line space-y-1">
                <div className="flex items-center gap-1 text-2xs font-bold text-muted">
                  <Building2 className="h-3 w-3" />
                  <span>Workspace</span>
                </div>
                <div className="flex items-center justify-between font-semibold text-ink text-sm">
                  <span>{activeWsName}</span>
                  <span className="rounded-md bg-mint-soft px-2 py-0.5 text-2xs font-mono text-brand-deep">
                    {activeWsSlug}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <Link
                href="/career"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-deep hover:text-ink hover:underline"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Edit career profile</span>
              </Link>
            </div>
          </div>

          {/* Card 2: Session */}
          <div className="card p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2 text-ink">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-good-wash text-good">
                <Shield className="h-4 w-4" />
              </div>
              <h2 className="text-sm font-bold">
                Session
              </h2>
            </div>

            <div className="p-3 rounded-xl bg-good-wash/50 border border-good-line flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-good shrink-0" />
              <div className="text-xs">
                <div className="font-semibold text-good">
                  You&apos;re signed in
                </div>
                <div className="text-2xs text-good">
                  Only members of this workspace can see its data.
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => void logout()}
                className="btn btn-danger w-full"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column (7 cols): BYOK Intelligence Key Management */}
        <div className="space-y-6 lg:col-span-7">
          <JobSearchSettings />
          <Suspense>
            <GmailSettings />
          </Suspense>
          <ByokSettingsView />
        </div>
      </div>
    </div>
  );
}
