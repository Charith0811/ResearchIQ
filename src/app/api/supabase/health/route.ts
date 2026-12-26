import { NextResponse } from "next/server";
import { createClient, isSupabaseSsrConfigured } from "@/lib/supabase/server";

interface ConnectionTestResult {
  configured: boolean;
  connected: boolean;
  authReachable: boolean;
  databaseReachable: boolean;
  tablesProvisioned: boolean;
  message: string;
}

export async function GET() {
  if (!isSupabaseSsrConfigured()) {
    const result: ConnectionTestResult = {
      configured: false,
      connected: false,
      authReachable: false,
      databaseReachable: false,
      tablesProvisioned: false,
      message:
        "NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not configured.",
    };
    return NextResponse.json(result, { status: 503 });
  }

  try {
    const supabase = await createClient();

    const { error: authError } = await supabase.auth.getSession();
    const authReachable = !authError;

    // Run a simple read query against PostgREST to verify database connectivity.
    // If the table does not exist yet (PGRST205 / 42P01), PostgREST still confirms
    // that the project URL, publishable key, and database layer are reachable.
    const { error: dbError } = await supabase
      .from("research_sessions")
      .select("id", { count: "exact", head: true });

    const tableMissing =
      dbError?.code === "PGRST205" ||
      dbError?.code === "42P01" ||
      Boolean(dbError?.message?.toLowerCase().includes("schema cache"));

    const databaseReachable = !dbError || tableMissing;
    const tablesProvisioned = !dbError;
    const connected = authReachable && databaseReachable;

    const result: ConnectionTestResult = {
      configured: true,
      connected,
      authReachable,
      databaseReachable,
      tablesProvisioned,
      message: connected
        ? tablesProvisioned
          ? "Supabase connection verified and tables are provisioned."
          : "Supabase connection verified (database reachable; tables not yet created)."
        : dbError?.message || authError?.message || "Supabase connection failed.",
    };

    return NextResponse.json(result, { status: connected ? 200 : 502 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected Supabase connection error.";
    return NextResponse.json(
      {
        configured: true,
        connected: false,
        authReachable: false,
        databaseReachable: false,
        tablesProvisioned: false,
        message,
      } satisfies ConnectionTestResult,
      { status: 500 }
    );
  }
}
