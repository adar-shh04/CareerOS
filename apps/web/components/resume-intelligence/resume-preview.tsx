"use client";

import type {
  MasterCareerProfile,
  ResumeProfile,
  ResumeVersion,
} from "@repo/types";
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FileCode,
  Loader2,
  Maximize2,
  Printer,
  RefreshCw,
  Save,
  User,
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";

import {
  compileLatexToHtml,
  generateLatexFromProfile,
} from "@/lib/latex-engine";
import { downloadResumePdf, resumeFileName } from "@/lib/resume-pdf";

interface ResumePreviewProps {
  masterProfile: MasterCareerProfile | null;
  selectedProfile?: ResumeProfile | null;
  selectedVersion?: ResumeVersion | null;
  onUpdateProfileLatex?: (latexSource: string) => Promise<void>;
  /**
   * Version mode: render exactly this LaTeX. It is never replaced by profile or
   * generated state, the code view is read-only and the profile-editing
   * controls are hidden. Print and copy remain.
   */
  fixedLatexSource?: string;
  /** Status badge shown in version mode (e.g. "Generated document"). */
  documentBadge?: string;
  /** Plain-language notice shown above the document in version mode. */
  notice?: string;
}

export function ResumePreview({
  masterProfile,
  selectedProfile,
  selectedVersion,
  onUpdateProfileLatex,
  fixedLatexSource,
  documentBadge,
  notice,
}: ResumePreviewProps) {
  const isFixed = fixedLatexSource !== undefined;
  const printRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<"rendered" | "code" | "split">(
    "rendered",
  );
  const [copied, setCopied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  // Derive initial LaTeX: user's profile latexSource > generate from master profile
  const profileData = selectedVersion?.masterProfileSnapshot ?? masterProfile;

  const generatedLatex = useMemo(() => {
    if (!profileData?.identity.fullName) return "";
    return generateLatexFromProfile(profileData, selectedProfile);
  }, [profileData, selectedProfile]);

  const [editableLatex, setLatexSource] = useState<string>("");
  const latexSource = isFixed ? fixedLatexSource : editableLatex;

  useEffect(() => {
    if (isFixed) return;
    if (selectedProfile?.latexSource) {
      setLatexSource(selectedProfile.latexSource);
    } else if (generatedLatex) {
      setLatexSource(generatedLatex);
    }
  }, [isFixed, selectedProfile?.latexSource, generatedLatex]);

  // Compile LaTeX into typeset HTML preview
  const compiled = useMemo(() => {
    return compileLatexToHtml(latexSource);
  }, [latexSource]);

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    setDownloadError(null);
    try {
      await downloadResumePdf(
        latexSource,
        resumeFileName(
          profileData?.identity.fullName,
          selectedVersion?.targetRole ?? selectedProfile?.roleFocus ?? "Resume",
          selectedVersion?.targetCompany,
        ),
      );
    } catch (err) {
      setDownloadError(
        err instanceof Error
          ? err.message
          : "The PDF couldn't be made. Please try again.",
      );
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(latexSource);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const handleResetToCanonical = () => {
    if (!isFixed && generatedLatex) {
      setLatexSource(generatedLatex);
    }
  };

  const handleSaveLatex = async () => {
    if (isFixed || !selectedProfile?.id) return;
    setIsSaving(true);
    setSaveSuccess(false);
    try {
      if (onUpdateProfileLatex) {
        await onUpdateProfileLatex(latexSource);
      } else {
        // Direct save via API
        const response = await fetch(
          `/api/resume-profiles/${selectedProfile.id}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...selectedProfile,
              latexSource,
            }),
          },
        );
        if (!response.ok) {
          throw new Error("Failed to save LaTeX source to profile.");
        }
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  if (
    !isFixed &&
    !profileData?.identity.fullName &&
    !selectedProfile?.latexSource
  ) {
    return (
      <div className="p-12 text-center card">
        <User className="w-12 h-12 text-brand-deep mx-auto mb-3" />
        <h4 className="text-lg font-bold text-ink">
          No Resume Data Available
        </h4>
        <p className="text-xs text-muted mt-1 max-w-md mx-auto">
          Complete your career profile or import a LaTeX resume to
          generate a live rendered preview.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Control / Toolbar Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 card gap-3 print:hidden">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <FileCode className="w-5 h-5 text-brand-deep" />
            <h3 className="font-bold text-ink text-base">
              Document
            </h3>
            {isFixed ? (
              documentBadge ? (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-sunken text-ink-soft border border-line">
                  {documentBadge}
                </span>
              ) : null
            ) : selectedProfile?.latexSource ? (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-good-wash text-good border border-good-line">
                Your own template
              </span>
            ) : (
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-mint-soft text-brand-deep border border-mint-line">
                CareerOS template
              </span>
            )}
          </div>
          <p className="text-xs text-muted mt-0.5">
            {isFixed
              ? "The document exactly as stored with this version. It is read-only."
              : "Edit the LaTeX and see the page update as you type."}
          </p>
          {isFixed && notice && (
            <p
              role="note"
              className="mt-2 rounded-lg border border-coral-line bg-coral-wash px-3 py-2 text-xs text-coral-deep"
            >
              {notice}
            </p>
          )}
        </div>

        {/* View toggles & actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-line bg-sunken p-1">
            <button
              type="button"
              onClick={() => setViewMode("rendered")}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                viewMode === "rendered"
                  ? "bg-white text-brand-deep font-bold"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Page
            </button>
            <button
              type="button"
              onClick={() => setViewMode("split")}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                viewMode === "split"
                  ? "bg-white text-brand-deep font-bold"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Side by side
            </button>
            <button
              type="button"
              onClick={() => setViewMode("code")}
              className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                viewMode === "code"
                  ? "bg-white text-brand-deep font-bold"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              LaTeX
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              void handleCopyCode();
            }}
            title="Copy LaTeX source"
            className="btn btn-secondary btn-sm"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-good" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-muted" />
                Copy .tex
              </>
            )}
          </button>

          {!isFixed && selectedProfile && (
            <button
              type="button"
              onClick={() => {
                void handleSaveLatex();
              }}
              disabled={isSaving}
              className="btn btn-secondary btn-sm"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : saveSuccess ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              {saveSuccess ? "Saved" : "Save LaTeX"}
            </button>
          )}

          <button
            type="button"
            onClick={handlePrint}
            className="btn btn-secondary btn-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>

          <button
            type="button"
            onClick={() => {
              void handleDownload();
            }}
            disabled={isDownloading || !latexSource}
            className="btn btn-primary btn-sm"
          >
            {isDownloading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            {isDownloading ? "Making PDF…" : "Download PDF"}
          </button>
        </div>
      </div>

      {downloadError && (
        <p
          role="alert"
          className="rounded-xl border border-danger-line bg-danger-wash p-3.5 text-xs text-danger print:hidden"
        >
          {downloadError}
        </p>
      )}

      {/* Main Workspace: Rendered and/or Code */}
      <div
        className={`w-full grid gap-4 ${
          viewMode === "split"
            ? "grid-cols-1 lg:grid-cols-2"
            : "grid-cols-1"
        }`}
      >
        {/* Code Editor Panel */}
        {(viewMode === "code" || viewMode === "split") && (
          <div className="flex flex-col card overflow-hidden print:hidden">
            <div className="flex items-center justify-between px-4 py-2.5 bg-canvas border-b border-line text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-good inline-block" />
                <span className="font-mono text-ink font-semibold">
                  resume.tex
                </span>
                <span className="text-2xs text-muted">
                  ({latexSource.length} chars)
                </span>
              </div>
              {!isFixed && (
              <button
                type="button"
                onClick={handleResetToCanonical}
                className="flex items-center gap-1 text-2xs text-muted hover:text-brand-deep transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Reset to Canonical Template
              </button>
              )}
            </div>
            <textarea
              value={latexSource}
              readOnly={isFixed}
              aria-label={isFixed ? "LaTeX source of this version (read-only)" : "LaTeX source"}
              onChange={(e) => {
                if (!isFixed) setLatexSource(e.target.value);
              }}
              spellCheck={false}
              className="w-full h-[650px] lg:h-[900px] p-4 bg-white text-ink font-mono text-xs leading-relaxed resize-none outline-none border-none selection:bg-mint"
              placeholder="% Paste or edit your LaTeX resume code here..."
            />
          </div>
        )}

        {/* Rendered Document Sheet */}
        {(viewMode === "rendered" || viewMode === "split") && (
          <div className="w-full flex justify-center bg-sunken/70 p-4 sm:p-8 rounded-xl border border-line/80 shadow-inner overflow-x-auto print:bg-white print:p-0 print:border-none">
            <div
              ref={printRef}
              className="w-full max-w-[800px] print:w-full print:max-w-none print:m-0"
              dangerouslySetInnerHTML={{ __html: compiled.html }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
