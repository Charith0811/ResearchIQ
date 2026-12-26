"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bookmark,
  Compass,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
  User,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/workspace", label: "Workspace", icon: Compass },
  { href: "/history", label: "History", icon: History },
  { href: "/saved", label: "Saved Reports", icon: Bookmark },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    void Promise.resolve().then(() => {
      try {
        const stored = localStorage.getItem("researchiq_theme");
        if (stored === "light" || stored === "dark") {
          setTheme(stored);
          document.documentElement.classList.toggle("light", stored === "light");
          document.documentElement.classList.toggle("dark", stored === "dark");
        }
      } catch {
        // Ignore storage errors
      }
    });

    try {
      const supabase = createClient();
      void supabase.auth.getUser().then(({ data }) => {
        if (data.user?.email) {
          setUserEmail(data.user.email);
        }
      });
    } catch {
      // Ignore if Supabase env vars are absent
    }
  }, []);

  const handleSignOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      router.push("/login");
      router.refresh();
    }
  };

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("light", next === "light");
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      localStorage.setItem("researchiq_theme", next);
    } catch {
      // Ignore storage errors
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 rounded-lg"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-600/20 border border-purple-500/40 text-purple-300">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <span className="block text-base font-semibold tracking-tight text-white">
              ResearchIQ
            </span>
            <span className="block text-[11px] text-zinc-400">
              Intelligence Platform
            </span>
          </div>
        </Link>

        <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
          <Button className="w-full justify-start gap-2" size="default">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Research
          </Button>
        </Link>

        <nav aria-label="Primary" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-purple-500/15 text-purple-200 border border-purple-500/30"
                    : "text-zinc-400 hover:bg-[#161822] hover:text-zinc-100 border border-transparent"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={toggleTheme}
          className="w-full justify-start gap-2"
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
        >
          {theme === "dark" ? (
            <Sun className="h-4 w-4 text-amber-300" aria-hidden="true" />
          ) : (
            <Moon className="h-4 w-4 text-purple-500" aria-hidden="true" />
          )}
          {theme === "dark" ? "Light Theme" : "Dark Theme"}
        </Button>

        {userEmail && (
          <div className="rounded-xl border border-[#252838] bg-[#12141e] p-3 space-y-2">
            <div className="flex items-center gap-2 text-xs text-zinc-200 truncate">
              <User className="h-3.5 w-3.5 shrink-0 text-purple-400" aria-hidden="true" />
              <span className="truncate">{userEmail}</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void handleSignOut()}
              className="w-full justify-start gap-2 h-8 text-xs text-zinc-300"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </Button>
          </div>
        )}

        <div className="rounded-xl border border-[#252838] bg-[#12141e] p-3 text-xs text-zinc-400">
          <p className="font-medium text-zinc-200">Research Engine</p>
          <p className="mt-1 leading-relaxed">
            Connected to You.com Research API via secure server-side route.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#07070b] text-zinc-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#1f2230] bg-[#0b0c12]">
        {sidebarContent}
      </aside>

      {/* Mobile Header + Drawer */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#1f2230] bg-[#07070b]/90 px-4 py-3 backdrop-blur lg:hidden">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-600/20 border border-purple-500/40 text-purple-300">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-semibold text-white">ResearchIQ</span>
          </Link>
          <Button
            variant="secondary"
            size="icon"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </header>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div
              className="fixed inset-0 bg-black/70"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="fixed inset-y-0 left-0 w-72 border-r border-[#1f2230] bg-[#0b0c12] z-50">
              {sidebarContent}
            </aside>
          </div>
        )}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
