// Minimal Supabase client bootstrap
// Note: Keys in client-side apps should be anon keys only. Provided key is used here per request.

const SUPABASE_URL = "https://muezostpngeknqqvbtgn.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im11ZXpvc3Rwbmdla25xcXZidGduIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTg3MTU5MDcsImV4cCI6MjA3NDI5MTkwN30.xQ08f_OrbzTOQnZjPIYu6p1FAqh8PFfiOHXxUWwLZOs";

// Create once and reuse
window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

async function requireSessionOrRedirect() {
  const { data } = await window.supabaseClient.auth.getSession();
  if (!data.session) {
    window.location.href = "./index.html";
    return null;
  }
  return data.session;
}

window.requireSessionOrRedirect = requireSessionOrRedirect;


