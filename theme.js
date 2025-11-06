// Theme switcher functionality
const themes = {
  default: {
    name: 'Default',
    accent: '#ffffff',
    accentHover: '#e0e0e0',
    gradientBg: 'radial-gradient(1200px 800px at 20% -10%, #2a2a2b 0%, transparent 60%), radial-gradient(1400px 900px at 120% 20%, #2a2a2b 0%, transparent 60%)',
    gradientPrimary: 'linear-gradient(180deg, #1b1b1c, #141415)'
  },
  purple: {
    name: 'Purple',
    accent: '#8b5cf6',
    accentHover: '#a78bfa',
    gradientBg: 'radial-gradient(ellipse at top, rgba(139, 92, 246, 0.1), transparent 50%), radial-gradient(ellipse at bottom right, rgba(168, 85, 247, 0.08), transparent 50%)',
    gradientPrimary: 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)'
  },
  blue: {
    name: 'Blue',
    accent: '#3b82f6',
    accentHover: '#60a5fa',
    gradientBg: 'radial-gradient(ellipse at top, rgba(59, 130, 246, 0.1), transparent 50%), radial-gradient(ellipse at bottom right, rgba(37, 99, 235, 0.08), transparent 50%)',
    gradientPrimary: 'linear-gradient(135deg, #3b82f6 0%, #60a5fa 100%)'
  },
  pink: {
    name: 'Pink',
    accent: '#ec4899',
    accentHover: '#f472b6',
    gradientBg: 'radial-gradient(ellipse at top, rgba(236, 72, 153, 0.1), transparent 50%), radial-gradient(ellipse at bottom right, rgba(219, 39, 119, 0.08), transparent 50%)',
    gradientPrimary: 'linear-gradient(135deg, #ec4899 0%, #f472b6 100%)'
  },
  green: {
    name: 'Green',
    accent: '#10b981',
    accentHover: '#34d399',
    gradientBg: 'radial-gradient(ellipse at top, rgba(16, 185, 129, 0.1), transparent 50%), radial-gradient(ellipse at bottom right, rgba(5, 150, 105, 0.08), transparent 50%)',
    gradientPrimary: 'linear-gradient(135deg, #10b981 0%, #34d399 100%)'
  },
  orange: {
    name: 'Orange',
    accent: '#f59e0b',
    accentHover: '#fbbf24',
    gradientBg: 'radial-gradient(ellipse at top, rgba(245, 158, 11, 0.1), transparent 50%), radial-gradient(ellipse at bottom right, rgba(217, 119, 6, 0.08), transparent 50%)',
    gradientPrimary: 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)'
  },
  red: {
    name: 'Red',
    accent: '#ef4444',
    accentHover: '#f87171',
    gradientBg: 'radial-gradient(ellipse at top, rgba(239, 68, 68, 0.1), transparent 50%), radial-gradient(ellipse at bottom right, rgba(220, 38, 38, 0.08), transparent 50%)',
    gradientPrimary: 'linear-gradient(135deg, #ef4444 0%, #f87171 100%)'
  },
  teal: {
    name: 'Teal',
    accent: '#14b8a6',
    accentHover: '#5eead4',
    gradientBg: 'radial-gradient(ellipse at top, rgba(20, 184, 166, 0.1), transparent 50%), radial-gradient(ellipse at bottom right, rgba(15, 118, 110, 0.08), transparent 50%)',
    gradientPrimary: 'linear-gradient(135deg, #14b8a6 0%, #5eead4 100%)'
  }
};

function getCurrentTheme() {
  return localStorage.getItem('theme') || 'default';
}

// Helper function to convert hex to rgb
function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 255, g: 255, b: 255 };
}

function setTheme(themeName) {
  const theme = themes[themeName] || themes.default;
  localStorage.setItem('theme', themeName);
  
  const root = document.documentElement;
  const accentRgb = hexToRgb(theme.accent);
  
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--accent-hover', theme.accentHover);
  root.style.setProperty('--gradient-bg', theme.gradientBg);
  root.style.setProperty('--gradient-primary', theme.gradientPrimary);
  
  // Set button color variables for dynamic theming
  root.style.setProperty('--accent-rgb', `${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}`);
  root.style.setProperty('--btn-shadow-40', `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.4)`);
  root.style.setProperty('--btn-shadow-20', `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.2)`);
  root.style.setProperty('--btn-shadow-50', `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.5)`);
  root.style.setProperty('--btn-shadow-30', `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.3)`);
  root.style.setProperty('--btn-bg-15', `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.15)`);
  root.style.setProperty('--btn-bg-25', `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.25)`);
  root.style.setProperty('--btn-border-30', `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.3)`);
  root.style.setProperty('--btn-border-50', `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.5)`);
  root.style.setProperty('--btn-glow-10', `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.1)`);
  root.style.setProperty('--btn-glow-20', `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.2)`);
  
  // Update body background
  document.body.style.background = `${theme.gradientBg}, linear-gradient(160deg, var(--bg-start), var(--bg-end))`;
  
  // Update active theme button
  setTimeout(() => {
    document.querySelectorAll('.theme-btn').forEach(btn => {
      btn.classList.remove('active');
      if (btn.dataset.theme === themeName) {
        btn.classList.add('active');
        btn.style.borderColor = theme.accent;
        btn.style.boxShadow = `0 0 0 2px ${theme.accent}, 0 4px 12px rgba(0, 0, 0, 0.2)`;
      } else {
        btn.style.borderColor = '';
        btn.style.boxShadow = '';
      }
    });
  }, 50);
  
  // Close modal if open
  const themeModal = document.getElementById('themeModal');
  if (themeModal) {
    themeModal.style.display = 'none';
  }
}

function initTheme() {
  const savedTheme = getCurrentTheme();
  setTheme(savedTheme);
}

// Initialize theme on load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTheme);
} else {
  initTheme();
}

// Export for use in other files
window.setTheme = setTheme;
window.getCurrentTheme = getCurrentTheme;
window.themes = themes;

