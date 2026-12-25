"use client";

import React from "react";

export function JobSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="p-5 card animate-pulse space-y-3"
        >
          <div className="flex justify-between items-start">
            <div className="space-y-2">
              <div className="h-5 w-48 bg-line rounded" />
              <div className="h-4 w-32 bg-sunken rounded" />
            </div>
            <div className="h-6 w-20 bg-sunken rounded-full" />
          </div>
          <div className="h-4 w-full bg-sunken rounded" />
          <div className="flex gap-2">
            <div className="h-5 w-16 bg-sunken rounded" />
            <div className="h-5 w-16 bg-sunken rounded" />
            <div className="h-5 w-16 bg-sunken rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}
