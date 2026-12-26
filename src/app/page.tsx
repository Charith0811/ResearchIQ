import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  GitCompare,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const FEATURES = [
  {
    icon: Layers,
    title: "Multi-Source Web Synthesis",
    description:
      "Investigate complex questions across multiple web sources with adjustable Quick, Standard, and Deep research modes.",
  },
  {
    icon: GitCompare,
    title: "Conflicting Evidence Detection",
    description:
      "Surface agreements, differing perspectives, and contradictory claims clearly separated from verified findings.",
  },
  {
    icon: BookOpenCheck,
    title: "Clickable Source Explorer",
    description:
      "Every inline citation maps directly to an actual returned source with domain, excerpt, and original URL.",
  },
  {
    icon: ShieldCheck,
    title: "Transparent Limitations",
    description:
      "Explicitly distinguishes confirmed findings, conflicting claims, and unverified gaps without inventing citations.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#07070b] text-zinc-100 flex flex-col">
      <header className="border-b border-[#1f2230] bg-[#07070b]/90 backdrop-blur sticky top-0 z-20">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-600/20 border border-purple-500/40 text-purple-300">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg font-semibold tracking-tight text-white">
              ResearchIQ
            </span>
          </Link>
          <nav aria-label="Landing navigation" className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign In
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button size="sm">
                Dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-[#1a1c28]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-40 h-96 bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,0.18),transparent_65%)]"
          />
          <div className="relative mx-auto max-w-5xl px-4 py-20 sm:px-6 sm:py-28 text-center">
            <Badge className="mb-6">AI-Powered Research Intelligence</Badge>
            <h1 className="mx-auto max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-6xl">
              Deep web research with{" "}
              <span className="text-purple-400">verified citations</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg">
              ResearchIQ investigates complex questions across live web sources,
              synthesizes structured reports, highlights conflicting evidence, and
              links every claim to its original source.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
              <Link href="/dashboard">
                <Button size="lg">
                  Start Researching
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </Link>
              <Link href="/workspace">
                <Button variant="secondary" size="lg">
                  Open Workspace
                </Button>
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="mb-10 text-center">
            <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Built for rigorous, source-backed analysis
            </h2>
            <p className="mt-2 text-sm text-zinc-400 sm:text-base">
              Designed for analysts, engineers, and researchers who need clarity—not hallucinations.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Card
                  key={feature.title}
                  className="border-[#222536] bg-[#0d0e15] transition-colors hover:border-purple-500/40"
                >
                  <CardHeader>
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-lg bg-purple-500/15 border border-purple-500/30 text-purple-300">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <CardTitle>{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-zinc-400">
                      {feature.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#1a1c28] py-6 text-center text-xs text-zinc-500">
        ResearchIQ — AI Research Intelligence Platform
      </footer>
    </div>
  );
}
