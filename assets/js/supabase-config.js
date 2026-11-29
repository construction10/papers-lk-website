/*
 * PAPERS.LK Supabase public client configuration.
 * The publishable key is intended for browser use. Database permissions are
 * enforced by PostgreSQL grants, RLS policies, and Storage policies.
 * NEVER place a Supabase secret/service_role key in this file.
 */
(() => {
  const SUPABASE_URL = "https://hdlovmpdpmdvvdmdhktr.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_KOckM-Cl_apiKbnotUVpIQ_WvF0S2oj";

  if (!window.supabase?.createClient) {
    console.error("PAPERS.LK: Supabase JS SDK did not load.");
    window.PAPERS_DB = null;
    return;
  }

  window.PAPERS_DB = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true
      }
    }
  );
})();
