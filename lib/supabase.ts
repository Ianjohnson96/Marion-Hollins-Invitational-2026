import { createClient as createSbClient } from "@supabase/supabase-js";

// Server-only Supabase client using the service_role key. Bypasses Row Level
// Security. All table reads happen server-side (in server components), so the
// service key never reaches the browser — mirrors the pasatiempo-events app.
export function createAdminClient() {
  return createSbClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

// True only when both server-side Supabase env vars are present. Lets the app
// render the "TBA" placeholder gracefully before Supabase is wired up.
export function hasSupabase() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  );
}
