"use client";

import type { ByokProvider } from "@repo/types";
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Info,
  KeyRound,
  Loader2,
  Lock,
  Save,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import React, { useEffect, useState } from "react";

interface ProviderConfig {
  provider: ByokProvider;
  name: string;
  description: string;
  docsUrl: string;
  placeholder: string;
}

const PROVIDERS: ProviderConfig[] = [
  {
    provider: "openai",
    name: "OpenAI",
    description: "GPT models for coaching and suggestions.",
    docsUrl: "https://platform.openai.com/api-keys",
    placeholder: "sk-proj-...",
  },
  {
    provider: "anthropic",
    name: "Anthropic",
    description: "Claude models for resume feedback.",
    docsUrl: "https://console.anthropic.com/settings/keys",
    placeholder: "sk-ant-api03-...",
  },
  {
    provider: "google",
    name: "Google Gemini",
    description: "Gemini models for quick analysis.",
    docsUrl: "https://aistudio.google.com/app/apikey",
    placeholder: "AIzaSy...",
  },
  {
    provider: "mistral",
    name: "Mistral AI",
    description: "Mistral models for coaching and suggestions.",
    docsUrl: "https://console.mistral.ai/api-keys",
    placeholder: "mistral_...",
  },
];

interface ProviderState {
  configured: boolean;
  maskedKey: string | null;
  updatedAt: string | null;
}

export function ByokSettingsView() {
  const [providerStates, setProviderStates] = useState<
    Record<string, ProviderState>
  >({});
  const [keyInputs, setKeyInputs] = useState<Record<string, string>>({});
  const [savingProvider, setSavingProvider] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const fetchStatus = async () => {
    try {
      const res = await fetch("/api/byok/status");
      if (res.ok) {
        const data = (await res.json()) as {
          configured: boolean;
          providers: string[];
        };
        const states: Record<string, ProviderState> = {};
        for (const p of PROVIDERS) {
          states[p.provider] = {
            configured: data.providers.includes(p.provider),
            maskedKey: data.providers.includes(p.provider) ? "••••••••••••" : null,
            updatedAt: null,
          };
        }
        setProviderStates(states);
      }
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    void fetchStatus();
  }, []);

  const handleSaveKey = async (provider: ByokProvider) => {
    const key = keyInputs[provider]?.trim();
    if (!key) return;

    setSavingProvider(provider);
    setFeedback(null);

    try {
      const res = await fetch("/api/byok/configure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, apiKey: key }),
      });

      if (!res.ok) {
        const err = (await res.json()) as { message?: string };
        throw new Error(err.message ?? "Failed to save key.");
      }

      setKeyInputs((prev) => ({ ...prev, [provider]: "" }));
      setFeedback({
        type: "success",
        message: `${provider.toUpperCase()} API key saved securely.`,
      });
      await fetchStatus();
    } catch (err) {
      setFeedback({
        type: "error",
        message: err instanceof Error ? err.message : "Failed to save key.",
      });
    } finally {
      setSavingProvider(null);
    }
  };

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Header Banner */}
      <div className="p-6 card">
        <div className="flex items-center gap-2 mb-2">
          <KeyRound className="w-5 h-5 text-brand-deep" />
          <h2 className="text-xl font-bold text-ink tracking-tight">
            AI keys
          </h2>
        </div>
        <p className="text-xs text-muted leading-relaxed max-w-2xl">
          CareerOS works without AI. Add your own key to get written coaching and resume suggestions.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-good-wash text-good border border-good-line/80 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-good" /> Encrypted when stored
          </span>
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-mint-soft text-brand-deep border border-mint-line/80 font-medium">
            <Sparkles className="w-3.5 h-3.5" /> Optional
          </span>
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-canvas text-ink-soft border border-line/80 font-medium">
            <Lock className="w-3.5 h-3.5 text-muted" /> Only used for your requests
          </span>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.type === "success"
              ? "bg-good-wash border-good-line text-good"
              : "bg-danger-wash border-danger-line text-danger"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-good shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-danger shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Provider Cards */}
      <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
        {PROVIDERS.map((p) => {
          const state = providerStates[p.provider];
          const isConfigured = state?.configured ?? false;
          const currentInput = keyInputs[p.provider] ?? "";
          const isSaving = savingProvider === p.provider;

          return (
            <div
              key={p.provider}
              className={`p-5 rounded-xl border transition-all flex flex-col justify-between ${
                isConfigured
                  ? "bg-white border-good-line"
                  : "bg-white border-line/80 hover:border-line-strong"
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-bold text-ink text-base">{p.name}</h3>
                  {isConfigured ? (
                    <span className="px-2 py-0.5 rounded-full bg-good-wash text-good border border-good-line text-2xs font-bold flex items-center gap-1">
                      <Check className="w-3 h-3 text-good" /> Active
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-sunken text-muted border border-line text-2xs font-medium">
                      Not set
                    </span>
                  )}
                </div>

                <p className="text-xs text-muted mb-4 leading-relaxed">
                  {p.description}
                </p>
              </div>

              <div className="space-y-3 pt-3 border-t border-line">
                <div className="flex items-center justify-between text-2xs">
                  <span className="text-muted">
                    {isConfigured ? "Replace key" : "API key"}
                  </span>
                  <a
                    href={p.docsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-brand-deep hover:text-ink font-semibold flex items-center gap-0.5"
                  >
                    Get a key <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="password"
                    value={currentInput}
                    onChange={(e) =>
                      setKeyInputs((prev) => ({
                        ...prev,
                        [p.provider]: e.target.value,
                      }))
                    }
                    aria-label={`${p.name} API key`}
                    placeholder={
                      isConfigured ? "••••••••••••••••••••" : p.placeholder
                    }
                    className="flex-1 min-w-0 field font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveKey(p.provider)}
                    disabled={!currentInput.trim() || isSaving}
                    className="btn btn-secondary shrink-0"
                  >
                    {isSaving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    Save
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
