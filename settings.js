// Settings page functionality
let currentUser = null;

async function initSettings() {
  try {
    // Check authentication
    const session = await window.requireSessionOrRedirect();
    if (!session) return;
    
    currentUser = session.user;
    loadUserProfile();
    setupEventListeners();
    
  } catch (error) {
    console.error('Failed to initialize settings:', error);
    window.location.href = './index.html';
  }
}

function loadUserProfile() {
  if (!currentUser) return;
  
  // Load user data
  document.getElementById('displayName').value = currentUser.user_metadata?.display_name || '';
  document.getElementById('email').value = currentUser.email || '';
  document.getElementById('userId').value = currentUser.id || '';
  
  // Load profile picture
  loadProfilePicture();
  
  // Format created date
  if (currentUser.created_at) {
    const createdDate = new Date(currentUser.created_at);
    document.getElementById('createdAt').value = createdDate.toLocaleDateString() + ' ' + createdDate.toLocaleTimeString();
  }
}

async function loadProfilePicture() {
  const avatarEl = document.getElementById('profileAvatar');
  const avatarImg = document.getElementById('profileAvatarImg');
  if (!avatarEl || !avatarImg) {
    console.warn('Avatar elements not found');
    return;
  }
  
  // Clear previous content
  avatarEl.textContent = '';
  avatarImg.style.display = 'none';
  
  let avatarUrl = currentUser.user_metadata?.avatar_url;
  
  // If auth metadata has no avatar, try profiles table
  if (!avatarUrl && currentUser?.id) {
    try {
      const { data, error } = await window.supabaseClient
        .from('profiles')
        .select('avatar_url, display_name, email')
        .eq('id', currentUser.id)
        .maybeSingle();
      
      if (error) {
        console.error('Error loading profile:', error);
      }
      
      if (data?.avatar_url) {
        avatarUrl = data.avatar_url;
      }
    } catch (err) {
      console.error('Exception loading profile:', err);
    }
  }
  
  if (avatarUrl) {
    // Set up image before setting src
    avatarImg.style.width = '100%';
    avatarImg.style.height = '100%';
    avatarImg.style.objectFit = 'cover';
    avatarImg.style.position = 'absolute';
    avatarImg.style.top = '0';
    avatarImg.style.left = '0';
    avatarImg.style.borderRadius = '999px';
    
    // Handle image load errors
    avatarImg.onerror = () => {
      console.warn('Failed to load avatar image:', avatarUrl);
      avatarImg.style.display = 'none';
      const displayName = currentUser.user_metadata?.display_name || currentUser.email?.split('@')[0] || 'U';
      avatarEl.textContent = displayName.charAt(0).toUpperCase();
    };
    
    // Handle successful load
    avatarImg.onload = () => {
      avatarImg.style.display = 'block';
      avatarEl.textContent = '';
    };
    
    // Set src last to trigger load
    avatarImg.src = avatarUrl;
  } else {
    avatarImg.style.display = 'none';
    const displayName = currentUser.user_metadata?.display_name || currentUser.email?.split('@')[0] || 'U';
    avatarEl.textContent = displayName.charAt(0).toUpperCase();
  }
}

function setupEventListeners() {
  // Save profile button
  document.getElementById('saveProfile').addEventListener('click', saveProfile);
  
  // Sign out button
  document.getElementById('signOutBtn').addEventListener('click', signOut);
  
  // Avatar upload
  document.getElementById('changeAvatarBtn').addEventListener('click', () => {
    document.getElementById('avatarUpload').click();
  });
  
  document.getElementById('avatarUpload').addEventListener('change', handleAvatarUpload);
}

async function handleAvatarUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  // Validate file type
  if (!file.type.startsWith('image/')) {
    showMessage(document.getElementById('profileMessage'), 'Please select an image file', 'error');
    return;
  }
  
  // Validate file size (max 5MB)
  if (file.size > 5 * 1024 * 1024) {
    showMessage(document.getElementById('profileMessage'), 'Image must be smaller than 5MB', 'error');
    return;
  }
  
  setLoading(true);
  
  try {
    // Upload to Supabase Storage
    const fileExt = file.name.split('.').pop();
    const fileName = `${currentUser.id}/avatar.${fileExt}`;
    
    const { data, error } = await window.supabaseClient.storage
      .from('avatars')
      .upload(fileName, file, { upsert: true });
    
    if (error) throw error;
    
    // Get public URL
    const { data: { publicUrl } } = window.supabaseClient.storage
      .from('avatars')
      .getPublicUrl(fileName);
    
    // Update user metadata with avatar URL
    const { error: updateError } = await window.supabaseClient.auth.updateUser({
      data: { avatar_url: publicUrl }
    });
    if (updateError) throw updateError;

    // Update profiles table so others see it
    const { error: profileError } = await window.supabaseClient
      .from('profiles')
      .update({ avatar_url: publicUrl, updated_at: new Date().toISOString() })
      .eq('id', currentUser.id);
    if (profileError) throw profileError;
    
    // Update local user object
    currentUser.user_metadata = { ...currentUser.user_metadata, avatar_url: publicUrl };
    
    // Update UI
    loadProfilePicture();
    showMessage(document.getElementById('profileMessage'), 'Profile picture updated!', 'success');
    
  } catch (error) {
    console.error('Failed to upload avatar:', error);
    showMessage(document.getElementById('profileMessage'), error.message || 'Failed to upload image', 'error');
  } finally {
    setLoading(false);
  }
}

async function saveProfile() {
  const displayName = document.getElementById('displayName').value.trim();
  const messageEl = document.getElementById('profileMessage');
  
  if (!displayName) {
    showMessage(messageEl, t('enterDisplayName') || 'Please enter a display name', 'error');
    return;
  }
  
  // Censor offensive names (Albanian/English basics provided)
  const offensiveList = [
    'nigger','kar','pidh','mamqim','fuck','bitch','cunt','motherfucker','whore','slut','asshole','bastard'
  ];
  const offensiveRegex = new RegExp(`(${offensiveList.join('|')})`, 'i');
  if (offensiveRegex.test(displayName)) {
    showMessage(messageEl, 'Please choose a different display name.', 'error');
    return;
  }
  
  setLoading(true);
  
  try {
    // Update user metadata
    const { error } = await window.supabaseClient.auth.updateUser({
      data: { display_name: displayName }
    });
    
    if (error) throw error;
    
    // Update profiles so others see the change
    const { error: profileErr } = await window.supabaseClient
      .from('profiles')
      .update({ display_name: displayName, updated_at: new Date().toISOString() })
      .eq('id', currentUser.id);
    if (profileErr) throw profileErr;

    // Update local user object
    currentUser.user_metadata = { ...currentUser.user_metadata, display_name: displayName };
    
    // Reload profile picture in case display name changed
    await loadProfilePicture();
    
    showMessage(messageEl, t('profileUpdated') || 'Profile updated successfully!', 'success');
    
  } catch (error) {
    console.error('Failed to update profile:', error);
    showMessage(messageEl, error.message || 'Failed to update profile', 'error');
  } finally {
    setLoading(false);
  }
}

function showSettingsModal(title, message, onConfirm) {
  const overlay = document.getElementById('settingsModalOverlay');
  const titleEl = document.getElementById('settingsModalTitle');
  const msgEl = document.getElementById('settingsModalMessage');
  const cancelBtn = document.getElementById('settingsModalCancel');
  const confirmBtn = document.getElementById('settingsModalConfirm');

  titleEl.textContent = title;
  msgEl.textContent = message;
  overlay.style.display = 'flex';

  const newCancel = cancelBtn.cloneNode(true);
  const newConfirm = confirmBtn.cloneNode(true);
  cancelBtn.parentNode.replaceChild(newCancel, cancelBtn);
  confirmBtn.parentNode.replaceChild(newConfirm, confirmBtn);

  newCancel.addEventListener('click', () => {
    overlay.style.display = 'none';
  });
  newConfirm.addEventListener('click', async () => {
    overlay.style.display = 'none';
    setLoading(true);
    try {
      const { error } = await window.supabaseClient.auth.signOut();
      if (error) throw error;
      window.location.href = './index.html';
    } catch (err) {
      console.error('Failed to sign out:', err);
      setLoading(false);
    }
  });
}

async function signOut() {
  showSettingsModal(t('confirmSignOut') || 'Sign out', 'Are you sure you want to log out?', () => {});
}

function showMessage(element, message, type) {
  element.textContent = message;
  element.style.display = 'block';
  element.style.color = type === 'error' ? '#ffb3b3' : '#b3ffb3';
  
  // Hide after 3 seconds
  setTimeout(() => {
    element.style.display = 'none';
  }, 3000);
}

function setLoading(on) {
  const overlay = document.getElementById('loading');
  if (!overlay) return;
  overlay.style.display = on ? 'flex' : 'none';
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  initSettings();
  
  // Setup theme switcher
  const themeBtn = document.getElementById('themeToggleBtn');
  const themeModal = document.getElementById('themeModal');
  if (themeBtn && themeModal) {
    themeBtn.addEventListener('click', () => {
      themeModal.style.display = 'flex';
    });
    
    // Close modal when clicking outside
    themeModal.addEventListener('click', (e) => {
      if (e.target === themeModal) {
        themeModal.style.display = 'none';
      }
    });
    
    // Update active theme button on load
    setTimeout(() => {
      const currentTheme = window.getCurrentTheme ? window.getCurrentTheme() : 'default';
      document.querySelectorAll('.theme-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.theme === currentTheme) {
          btn.classList.add('active');
          btn.style.borderColor = 'var(--accent)';
          btn.style.boxShadow = '0 0 0 2px var(--accent), 0 4px 12px rgba(0, 0, 0, 0.2)';
        }
      });
    }, 100);
  }
});
