"use client";

import { AlertCircle, Lock, RefreshCw, ShieldAlert, WifiOff } from "lucide-react";
import Link from "next/link";
import React from "react";

export interface JobErrorStateProps {
  status: number;
  message?: string;
  onRetry?: () => void;
}

export function JobErrorState({
  status,
  message,
  onRetry,
}: JobErrorStateProps) {
  if (status === 401) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center rounded-xl border border-danger-line bg-white">
        <div className="w-14 h-14 rounded-2xl bg-danger-wash text-danger flex items-center justify-center mb-4">
          <Lock size={28} />
        </div>

        <h3 className="text-xl font-bold text-ink mb-2">
          Authentication Required
        </h3>
        <p className="text-sm text-muted max-w-md mb-6 leading-relaxed">
          {message ?? "Your session could not be verified or has expired. Please sign in to access Job Radar."}
        </p>

        <Link
          href="/login"
          className="btn btn-primary"
        >
          Sign in again
        </Link>
      </div>
    );
  }

  if (status === 403) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center rounded-xl border border-coral-line bg-white">
        <div className="w-14 h-14 rounded-2xl bg-coral-wash text-coral-deep flex items-center justify-center mb-4">
          <ShieldAlert size={28} />
        </div>

        <h3 className="text-xl font-bold text-ink mb-2">
          Access Forbidden
        </h3>
        <p className="text-sm text-muted max-w-md mb-6 leading-relaxed">
          {message ?? "You do not have permission to view jobs in this workspace."}
        </p>
      </div>
    );
  }

  const isNetwork = status === 0;

  return (
    <div className="flex flex-col items-center justify-center p-12 text-center rounded-xl border border-danger-line bg-white">
      <div className="w-14 h-14 rounded-2xl bg-danger-wash text-danger flex items-center justify-center mb-4">
        {isNetwork ? <WifiOff size={28} /> : <AlertCircle size={28} />}
      </div>

      <h3 className="text-xl font-bold text-ink mb-2">
        {isNetwork ? "Network Connection Error" : "Unable to Load Job Opportunities"}
      </h3>
      <p className="text-sm text-muted max-w-md mb-6 leading-relaxed">
        {message ?? "An unexpected error occurred while communicating with the server."}
      </p>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="btn btn-secondary"
        >
          <RefreshCw size={16} />
          Retry Request
        </button>
      )}
    </div>
  );
}
