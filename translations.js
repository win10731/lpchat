// Translations for English and Albanian
const translations = {
  en: {
    // Login page
    appTitle: "LPChat",
    appSubtitle: "Black & white WhatsApp-style chat • Supabase auth",
    email: "Email",
    password: "Password",
    signIn: "Sign in",
    createAccount: "Create account",
    loading: "Loading…",
    enterEmailPassword: "Enter email and password",
    authFailed: "Authentication failed",
    checkEmail: "Check your email for the confirmation link",
    confirmIssue: "Email link is invalid or expired. Request a new one.",
    
    // Chat page
    chat: "Chat",
    contacts: "Contacts",
    online: "Online",
    typeMessage: "Type a message...",
    send: "Send",
    noMessages: "No messages yet",
    startConversation: "Start a conversation",
    
    // Settings page
    settings: "Settings",
    profile: "Profile",
    displayName: "Display Name",
    save: "Save",
    signOut: "Sign Out",
    profileUpdated: "Profile updated",
    confirmSignOut: "Are you sure you want to sign out?",
    enterDisplayName: "Please enter a display name",
    
    // Common
    error: "Error",
    success: "Success"
  },
  sq: {
    // Login page
    appTitle: "LPChat",
    appSubtitle: "Chat në stilin WhatsApp me ngjyra të zeza dhe të bardha • Autentifikim Supabase",
    email: "Email",
    password: "Fjalëkalimi",
    signIn: "Hyr",
    createAccount: "Krijo llogari",
    loading: "Duke ngarkuar…",
    enterEmailPassword: "Shkruani email dhe fjalëkalimin",
    authFailed: "Autentifikimi dështoi",
    checkEmail: "Kontrolloni email-in për lidhjen e konfirmimit",
    confirmIssue: "Lidhja e email-it është e pavlefshme ose ka skaduar. Kërkoni një të re.",
    
    // Chat page
    chat: "Chat",
    contacts: "Kontaktet",
    online: "Online",
    typeMessage: "Shkruani një mesazh...",
    send: "Dërgo",
    noMessages: "Nuk ka mesazhe ende",
    startConversation: "Filloni një bisedë",
    
    // Settings page
    settings: "Cilësimet",
    profile: "Profili",
    displayName: "Emri i Shfaqjes",
    save: "Ruaj",
    signOut: "Dil",
    profileUpdated: "Profili u përditësua",
    confirmSignOut: "A jeni të sigurt që doni të dilni?",
    enterDisplayName: "Ju lutemi shkruani emrin e shfaqjes",
    
    // Common
    error: "Gabim",
    success: "Sukses"
  }
};

// Language management
let currentLang = localStorage.getItem('lpc_lang') || 'en';

function setLanguage(lang) {
  currentLang = lang;
  localStorage.setItem('lpc_lang', lang);
  updateTranslations();
}

function t(key) {
  return translations[currentLang][key] || translations.en[key] || key;
}

function updateTranslations() {
  // Update all elements with data-translate attribute
  document.querySelectorAll('[data-translate]').forEach(el => {
    const key = el.getAttribute('data-translate');
    el.textContent = t(key);
  });
  
  // Update placeholders
  document.querySelectorAll('[data-placeholder]').forEach(el => {
    const key = el.getAttribute('data-placeholder');
    el.placeholder = t(key);
  });
  
  // Update language toggle buttons
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === currentLang);
  });
}

// Initialize translations when DOM is ready
document.addEventListener('DOMContentLoaded', updateTranslations);

// Export for use in other scripts
window.setLanguage = setLanguage;
window.t = t;
window.currentLang = () => currentLang;
