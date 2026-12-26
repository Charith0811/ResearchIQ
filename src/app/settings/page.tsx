"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Database, LogOut, ShieldCheck, User } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useResearch } from "@/context/research-context";
import { createClient } from "@/lib/supabase/client";
import type { ResearchDepth } from "@/types/research";

export default function SettingsPage() {
  const router = useRouter();
  const { settings, updateSettings } = useResearch();
  const [apiStatus, setApiStatus] = useState<"checking" | "configured" | "missing">(
    "checking"
  );
  const [dbStatus, setDbStatus] = useState<"checking" | "configured" | "missing">(
    "checking"
  );

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileMessage, setProfileMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/research")
      .then((res) => res.json())
      .then((data: { configured?: boolean; supabaseConfigured?: boolean }) => {
        if (!active) return;
        setApiStatus(data.configured ? "configured" : "missing");
        setDbStatus(data.supabaseConfigured ? "configured" : "missing");
      })
      .catch(() => {
        if (!active) return;
        setApiStatus("missing");
        setDbStatus("missing");
      });

    fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            profile?: { email?: string; full_name?: string; default_depth?: ResearchDepth };
          } | null
        ) => {
          if (!active || !data?.profile) return;
          setEmail(data.profile.email ?? "");
          setFullName(data.profile.full_name ?? "");
          if (data.profile.default_depth) {
            updateSettings({ defaultDepth: data.profile.default_depth });
          }
        }
      )
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [updateSettings]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMessage(null);
    setProfileSaved(false);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          default_depth: settings.defaultDepth,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || "Unable to save profile.");
      }
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 2500);
    } catch (err) {
      setProfileMessage(
        err instanceof Error ? err.message : "Failed to save profile."
      );
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSignOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      router.push("/login");
      router.refresh();
    }
  };

  return (
    <AppShell>
      <div className="space-y-6 max-w-3xl">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Settings & Profile
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Manage your ResearchIQ profile, default research depth, and API integrations.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-purple-400" aria-hidden="true" />
              User Profile
            </CardTitle>
            <CardDescription>
              Your profile and research history are isolated by Supabase Row Level Security.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="profile-email" className="block text-xs font-medium text-zinc-400">
                  Email
                </label>
                <input
                  id="profile-email"
                  type="email"
                  disabled
                  value={email}
                  className="w-full rounded-lg border border-[#252838] bg-[#0b0c12] px-3 py-2 text-sm text-zinc-400"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="profile-name" className="block text-xs font-medium text-zinc-300">
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your name"
                  className="w-full rounded-lg border border-[#252838] bg-[#090a0f] px-3 py-2 text-sm text-zinc-100 focus:border-purple-500 focus:outline-none"
                />
              </div>

              {profileMessage && (
                <p className="text-xs text-amber-300">{profileMessage}</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Button type="submit" size="sm" disabled={profileSaving}>
                  {profileSaved ? (
                    <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  ) : null}
                  {profileSaving
                    ? "Saving..."
                    : profileSaved
                      ? "Profile Saved"
                      : "Save Profile"}
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleSignOut()}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign Out
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Default Research Depth</CardTitle>
            <CardDescription>
              Select the default depth used when starting a new investigation.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {(["quick", "standard", "deep"] as ResearchDepth[]).map((depth) => (
              <button
                key={depth}
                type="button"
                onClick={() => updateSettings({ defaultDepth: depth })}
                aria-pressed={settings.defaultDepth === depth}
                className={
                  settings.defaultDepth === depth
                    ? "rounded-lg border border-purple-500 bg-purple-500/15 px-4 py-2 text-sm font-medium text-white capitalize cursor-pointer"
                    : "rounded-lg border border-[#252838] bg-[#0b0c12] px-4 py-2 text-sm text-zinc-300 hover:border-purple-500/40 capitalize cursor-pointer"
                }
              >
                {depth}
              </button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Workspace & Export Preferences</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-zinc-100">
                  Auto-save research history
                </div>
                <div className="text-xs text-zinc-400">
                  Automatically record completed investigations in History.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.autoSaveHistory}
                onChange={(e) =>
                  updateSettings({ autoSaveHistory: e.target.checked })
                }
                className="h-4 w-4 rounded border-[#252838]"
              />
            </label>

            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-zinc-100">
                  Preserve source references in exports
                </div>
                <div className="text-xs text-zinc-400">
                  Include full source URLs and positions when copying or exporting PDF.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.includeSourcesInExport}
                onChange={(e) =>
                  updateSettings({ includeSourcesInExport: e.target.checked })
                }
                className="h-4 w-4 rounded border-[#252838]"
              />
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-purple-400" aria-hidden="true" />
              API & Database Status
            </CardTitle>
            <CardDescription>
              Secrets are stored exclusively in server-side environment variables and never exposed to the browser.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-300">You.com Research API</span>
              {apiStatus === "checking" ? (
                <Badge variant="secondary">Checking...</Badge>
              ) : apiStatus === "configured" ? (
                <Badge variant="success">Configured (YDC_API_KEY set)</Badge>
              ) : (
                <Badge variant="warning">Missing YDC_API_KEY in .env.local</Badge>
              )}
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[#1f2230]">
              <span className="inline-flex items-center gap-2 text-sm text-zinc-300">
                <Database className="h-4 w-4 text-purple-400" aria-hidden="true" />
                Supabase Auth & PostgreSQL
              </span>
              {dbStatus === "checking" ? (
                <Badge variant="secondary">Checking...</Badge>
              ) : dbStatus === "configured" ? (
                <Badge variant="success">Connected</Badge>
              ) : (
                <Badge variant="outline">Not configured</Badge>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
