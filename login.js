function setLoading(on) {
  const overlay = document.getElementById("loading");
  if (!overlay) return;
  overlay.style.display = on ? "flex" : "none";
}

async function handleAuth(action) {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const errorEl = document.getElementById("authError");
  const infoEl = document.getElementById("authInfo");
  errorEl.style.display = "none";
  infoEl.style.display = "none";
  if (!email || !password) {
    errorEl.textContent = t("enterEmailPassword");
    errorEl.style.display = "block";
    return;
  }
  setLoading(true);
  try {
    let result;
    if (action === "signin") {
      result = await window.supabaseClient.auth.signInWithPassword({ email, password });
    } else {
      // Pre-check if the user already exists using RPC (no email will be sent)
      try {
        const { data: existing } = await window.supabaseClient
          .rpc('find_or_create_profile_by_email', { user_email: email });
        if (existing && existing.email) {
          infoEl.textContent = 'Account already exists. Please sign in.';
          infoEl.style.display = 'block';
          return;
        }
      } catch (_) {}

      // Provide redirectTo for email confirmation links
      const redirectTo = `${window.location.origin}/index.html`;
      result = await window.supabaseClient.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } });
      if (result.error) {
        const msg = (result.error.message || '').toLowerCase();
        // Friendly handling when user already exists or is confirmed
        if (msg.includes('already registered') || msg.includes('already exists')) {
          infoEl.textContent = 'Account already exists. Please sign in.';
          infoEl.style.display = 'block';
          return;
        }
        throw result.error;
      }
    }
    if (action === "signup") {
      // Show check email info
      infoEl.textContent = t("checkEmail");
      infoEl.style.display = "block";
    } else {
      // Navigate to chat
      window.location.href = "./chat.html";
    }
  } catch (e) {
    // Handle common Supabase email errors more clearly
    const lower = (e.message || '').toLowerCase();
    if (action === 'signup' && (lower.includes('rate') || lower.includes('too many'))) {
      errorEl.textContent = 'Too many requests. Please wait a minute and try again.';
    } else if (action === 'signup' && (lower.includes('already registered') || lower.includes('already exists'))) {
      errorEl.textContent = 'Account already exists. Please sign in.';
    } else {
      errorEl.textContent = e.message || t("authFailed");
    }
    errorEl.style.display = "block";
  } finally {
    setLoading(false);
  }
}

window.addEventListener("DOMContentLoaded", async () => {
  // If already logged in, go straight to chat
  const { data } = await window.supabaseClient.auth.getSession();
  if (data.session) {
    window.location.href = "./chat.html";
    return;
  }
  // Handle confirmation errors in URL (e.g., otp_expired)
  const hash = window.location.hash || "";
  if (hash.includes("error_code")) {
    const errorEl = document.getElementById("authError");
    errorEl.textContent = t("confirmIssue");
    errorEl.style.display = "block";
  }
  document.getElementById("signIn").addEventListener("click", () => handleAuth("signin"));
  document.getElementById("signUp").addEventListener("click", () => handleAuth("signup"));
});


