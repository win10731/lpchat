// Chat functionality with Supabase realtime
let currentUser = null;
let currentChat = null;
let contacts = new Map();
let onlineUsers = new Set();
let messageSubscription = null;

// Initialize chat
async function initChat() {
  try {
    // Check authentication
    const session = await window.requireSessionOrRedirect();
    if (!session) return;
    
    currentUser = session.user;
    updateUserInfo();
    
    // Load contacts (all users for demo)
    await loadContacts();
    
    // Setup realtime presence
    setupPresence();
    
    // Setup message composer
    setupMessageComposer();
    
    // Load friend requests
    await loadFriendRequests();
    
  } catch (error) {
    console.error('Failed to initialize chat:', error);
    window.location.href = './index.html';
  }
}

function updateUserInfo() {
  const userInfo = document.getElementById('userInfo');
  if (userInfo && currentUser) {
    const displayName = currentUser.user_metadata?.display_name || currentUser.email?.split('@')[0] || 'User';
    userInfo.textContent = `${displayName} (${currentUser.email})`;
  }
}

async function loadContacts() {
  const contactsList = document.getElementById('contactsList');
  contactsList.innerHTML = '';
  contacts.clear();

  // Fetch accepted friends only
  const { data: friendData, error: friendError } = await window.supabaseClient
    .from('friend_requests')
    .select('sender_id, receiver_id')
    .eq('status', 'accepted')
    .or(`sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`);

  if (friendError) {
    console.error('Failed to load friends', friendError);
    return;
  }

  // Get friend IDs (the other user in each friendship)
  const friendIds = (friendData || []).map(friendship => 
    friendship.sender_id === currentUser.id 
      ? friendship.receiver_id 
      : friendship.sender_id
  );
  
  if (friendIds.length === 0) {
    updateOnlineCount();
    return;
  }
  
  // Load friend profiles
  const { data: friendProfiles, error: profilesError } = await window.supabaseClient
    .from('profiles')
    .select('id, display_name, email, avatar_url')
    .in('id', friendIds);
  
  if (profilesError) {
    console.error('Error loading friend profiles:', profilesError);
    updateOnlineCount();
    return;
  }
  
  // Process friends and add to contacts (batch DOM)
  const fragment = document.createDocumentFragment();
  (friendProfiles || []).forEach(friend => {
    const contact = { 
      id: friend.id, 
      email: friend.email, 
      display_name: friend.display_name || friend.email.split('@')[0], 
      avatar_url: friend.avatar_url,
      online: false 
    };
    contacts.set(contact.id, contact);
    fragment.appendChild(createContactElement(contact));
  });
  contactsList.appendChild(fragment);

  updateOnlineCount();
}

function createContactElement(contact) {
  const div = document.createElement('div');
  div.className = 'contact';
  div.dataset.contactId = contact.id;
  
  const avatar = contact.display_name.charAt(0).toUpperCase();
  
  div.innerHTML = `
    <div class="avatar">
      ${contact.avatar_url ? `<img src="${contact.avatar_url}" alt="${contact.display_name}">` : avatar}
    </div>
    <div style="flex:1; min-width:0;">
      <div style="font-weight:600;">${contact.display_name}</div>
      <div class="hint">${contact.email}</div>
    </div>
    <div class="badge" style="background: ${contact.online ? '#4ade80' : '#6b7280'}; color: white; font-size:10px;">
      ${contact.online ? t('online') : 'Offline'}
    </div>
    <button class="remove-contact-btn" onclick="event.stopPropagation(); showRemoveContactModal('${contact.id}')" title="Remove contact">
      ×
    </button>
  `;
  
  div.addEventListener('click', (e) => {
    // Don't select if clicking remove button
    if (!e.target.closest('.remove-contact-btn')) {
      selectContact(contact.id);
    }
  });
  
  return div;
}

function selectContact(contactId) {
  const contact = contacts.get(contactId);
  if (!contact) return;
  
  currentChat = contact;
  
  // Update UI
  document.getElementById('chatHeader').style.display = 'block';
  document.getElementById('messageComposer').style.display = 'grid';
  // ensure any legacy settings button area stays hidden if present
  const legacySettings = document.getElementById('settingsButtonNoContact');
  if (legacySettings) legacySettings.style.display = 'none';
  const topSettings = document.getElementById('topSettingsBtn');
  if (topSettings) topSettings.style.display = 'none';
  
  const chatAvatar = document.getElementById('chatAvatar');
  if (contact.avatar_url) {
    chatAvatar.innerHTML = `<img src="${contact.avatar_url}" alt="${contact.display_name}">`;
  } else {
    chatAvatar.textContent = contact.display_name.charAt(0).toUpperCase();
  }
  document.getElementById('chatName').textContent = contact.display_name;
  document.getElementById('chatStatus').textContent = contact.online ? t('online') : 'Offline';
  
  // Update contact selection
  document.querySelectorAll('.contact').forEach(el => {
    el.style.background = el.dataset.contactId === contactId ? 'rgba(255,255,255,0.08)' : '';
  });
  
  // Load messages for this chat and subscribe to realtime
  loadMessages(contactId);
  subscribeToMessages(contactId);
}

async function loadMessages(contactId) {
  const messagesContainer = document.getElementById('messagesContainer');

  messagesContainer.innerHTML = '';

  // Fetch last 100 messages between current user and contact
  const { data: msgs, error } = await window.supabaseClient
    .from('messages')
    .select('id, sender_id, receiver_id, content, created_at')
    .or(`and(sender_id.eq.${currentUser.id},receiver_id.eq.${contactId}),and(sender_id.eq.${contactId},receiver_id.eq.${currentUser.id})`)
    .order('created_at', { ascending: true })
    .limit(100);

  if (error) {
    console.error('Failed to load messages', error);
    return;
  }

  if (!msgs || msgs.length === 0) {
    messagesContainer.innerHTML = `
      <div class="center" style="height:100%; color:var(--muted);">
        <div style="text-align:center;">
          <div style="font-size:18px; margin-bottom:8px;" data-translate="noMessages">No messages yet</div>
          <div class="hint" data-translate="startConversation">Start a conversation</div>
        </div>
      </div>
    `;
    // Hide settings button when contact is selected (if exists)
    const legacySettings2 = document.getElementById('settingsButtonNoContact');
    if (legacySettings2) legacySettings2.style.display = 'none';
    return;
  }
  
  // Hide settings button when contact is selected (if exists)
  const legacySettings = document.getElementById('settingsButtonNoContact');
  if (legacySettings) legacySettings.style.display = 'none';

  const fragment = document.createDocumentFragment();
  msgs.forEach(msg => {
    fragment.appendChild(createMessageElement(msg));
  });
  messagesContainer.appendChild(fragment);
  messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

function createMessageElement(message) {
  const div = document.createElement('div');
  const isMe = message.sender_id === currentUser.id;
  div.className = `msg ${isMe ? 'me' : ''}`;
  if (message.id) {
    div.dataset.messageId = message.id;
  }
  
  const time = new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  
  div.innerHTML = `
    <div>${message.content}</div>
    <div class="meta">${time}</div>
  `;
  
  return div;
}

async function setupMessageComposer() {
  const messageInput = document.getElementById('messageInput');
  const sendBtn = document.getElementById('sendBtn');
  
  async function sendMessage() {
    const content = messageInput.value.trim();
    if (!content || !currentChat) {
      console.warn('Cannot send: no content or no chat selected');
      return;
    }

    // Disable input while sending
    messageInput.disabled = true;
    sendBtn.disabled = true;

    // Clear input immediately
    messageInput.value = '';
    
    // Create temporary message element for immediate display
    const tempId = 'temp-' + Date.now();
    const tempMessage = {
      id: tempId,
      sender_id: currentUser.id,
      receiver_id: currentChat.id,
      content: content,
      created_at: new Date().toISOString()
    };
    
    const messagesContainer = document.getElementById('messagesContainer');
    
    // Remove "no messages" placeholder if exists
    const noMessagesDiv = messagesContainer.querySelector('.center');
    if (noMessagesDiv) {
      noMessagesDiv.remove();
    }
    
    // Add message immediately to UI
    const msgEl = createMessageElement(tempMessage);
    msgEl.dataset.messageId = tempId;
    messagesContainer.appendChild(msgEl);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;

    try {
      // Insert into Supabase
      const { data, error } = await window.supabaseClient
        .from('messages')
        .insert({ 
          sender_id: currentUser.id, 
          receiver_id: currentChat.id, 
          content: content 
        })
        .select()
        .single();

      if (error) {
        console.error('Failed to send message:', error);
        // Remove the temporary message and show error
        msgEl.remove();
        alert('Failed to send message: ' + (error.message || 'Unknown error'));
        // Restore input
        messageInput.value = content;
        messageInput.disabled = false;
        sendBtn.disabled = false;
        return;
      }

      // Replace temporary message with real one
      if (data && data.id) {
        msgEl.dataset.messageId = data.id;
        // Update the message element with real data
        const time = new Date(data.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        msgEl.querySelector('.meta').textContent = time;
      }
      
      console.log('Message sent successfully:', data.id);
    } catch (err) {
      console.error('Exception sending message:', err);
      msgEl.remove();
      alert('Failed to send message. Please try again.');
      messageInput.value = content;
    } finally {
      messageInput.disabled = false;
      sendBtn.disabled = false;
      messageInput.focus();
    }
  }
  
  sendBtn.addEventListener('click', sendMessage);
  messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });
}

function setupPresence() {
  // Setup realtime presence for online users
  const channel = window.supabaseClient.channel('online-users');
  
  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      onlineUsers.clear();
      
      Object.values(state).forEach((presences) => {
        presences.forEach((presence) => {
          if (presence.user_id !== currentUser.id) {
            onlineUsers.add(presence.user_id);
          }
        });
      });
      
      updateOnlineCount();
      updateContactOnlineStatus();
    })
    .on('presence', { event: 'join' }, ({ key, newPresences }) => {
      newPresences.forEach((presence) => {
        if (presence.user_id !== currentUser.id) {
          onlineUsers.add(presence.user_id);
        }
      });
      updateOnlineCount();
      updateContactOnlineStatus();
    })
    .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
      leftPresences.forEach((presence) => {
        onlineUsers.delete(presence.user_id);
      });
      updateOnlineCount();
      updateContactOnlineStatus();
    })
    .subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.track({
          user_id: currentUser.id,
          online_at: new Date().toISOString(),
        });
      }
    });
}

function updateOnlineCount() {
  const onlineCount = document.getElementById('onlineCount');
  if (onlineCount) {
    onlineCount.textContent = `${onlineUsers.size} ${t('online')}`;
  }
}

function updateContactOnlineStatus() {
  // Update contact online status based on presence
  document.querySelectorAll('.contact').forEach(contactEl => {
    const contactId = contactEl.dataset.contactId;
    const contact = contacts.get(contactId);
    if (contact) {
      contact.online = onlineUsers.has(contactId);
      const badge = contactEl.querySelector('.badge');
      if (badge) {
        badge.style.background = contact.online ? '#4ade80' : '#6b7280';
        badge.textContent = contact.online ? t('online') : 'Offline';
      }
    }
  });
}

// Modal functions
function showModal(title, message, onConfirm) {
  const overlay = document.getElementById('modalOverlay');
  const modalTitle = document.getElementById('modalTitle');
  const modalMessage = document.getElementById('modalMessage');
  const modalCancel = document.getElementById('modalCancel');
  const modalConfirm = document.getElementById('modalConfirm');
  
  modalTitle.textContent = title;
  modalMessage.textContent = message;
  overlay.style.display = 'flex';
  
  // Remove old listeners
  const newCancel = modalCancel.cloneNode(true);
  const newConfirm = modalConfirm.cloneNode(true);
  modalCancel.parentNode.replaceChild(newCancel, modalCancel);
  modalConfirm.parentNode.replaceChild(newConfirm, modalConfirm);
  
  // Add new listeners
  newCancel.addEventListener('click', () => {
    overlay.style.display = 'none';
  });
  
  newConfirm.addEventListener('click', () => {
    overlay.style.display = 'none';
    if (onConfirm) onConfirm();
  });
  
  // Close on overlay click
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) {
      overlay.style.display = 'none';
    }
  });
}

function showRemoveContactModal(contactId) {
  const contact = contacts.get(contactId);
  const contactName = contact ? contact.display_name : 'this contact';
  
  showModal(
    'Remove Contact',
    `Are you sure you want to remove ${contactName}?`,
    () => removeContact(contactId)
  );
}

// Remove contact function
async function removeContact(contactId) {
  // Remove from contacts map
  contacts.delete(contactId);
  
  // Remove from UI
  const contactEl = document.querySelector(`[data-contact-id="${contactId}"]`);
  if (contactEl) {
    contactEl.remove();
  }

  // Delete all messages with this contact (both directions)
  try {
    await window.supabaseClient
      .from('messages')
      .delete()
      .or(`and(sender_id.eq.${currentUser.id},receiver_id.eq.${contactId}),and(sender_id.eq.${contactId},receiver_id.eq.${currentUser.id})`);
  } catch (e) {
    console.error('Failed to delete conversation messages:', e);
  }

  // Break friendship so the contact does not reappear
  try {
    await window.supabaseClient
      .from('friend_requests')
      .delete()
      .or(`and(sender_id.eq.${currentUser.id},receiver_id.eq.${contactId}),and(sender_id.eq.${contactId},receiver_id.eq.${currentUser.id})`);
  } catch (e) {
    console.error('Failed to remove friendship:', e);
  }
  
  // If this was the current chat, clear it
  if (currentChat && currentChat.id === contactId) {
    currentChat = null;
    document.getElementById('chatHeader').style.display = 'none';
    document.getElementById('messageComposer').style.display = 'none';
    const legacySettings = document.getElementById('settingsButtonNoContact');
    if (legacySettings) legacySettings.style.display = 'none';
    const topSettings = document.getElementById('topSettingsBtn');
    if (topSettings) topSettings.style.display = '';
    document.getElementById('messagesContainer').innerHTML = `
      <div class="center" style="height:100%; color:var(--muted);">
        <div style="text-align:center;">
          <div style="font-size:18px; margin-bottom:8px;" data-translate="noMessages">No messages yet</div>
          <div class="hint" data-translate="startConversation">Start a conversation</div>
        </div>
      </div>
    `;
    
    // Unsubscribe from messages
    if (messageSubscription) {
      window.supabaseClient.removeChannel(messageSubscription);
      messageSubscription = null;
    }
  }
}

// Make functions available globally
window.showRemoveContactModal = showRemoveContactModal;
window.removeContact = removeContact;

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  initChat();
  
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
          btn.style.boxShadow = '0 0 0 2px var(--accent)';
        }
      });
    }, 100);
  }
});

// Cleanup old settings button handlers (no longer needed)

// Message polling fallback (if realtime fails)
let messagePollInterval = null;

function startMessagePolling(contactId) {
  // Clear existing polling
  if (messagePollInterval) {
    clearInterval(messagePollInterval);
    messagePollInterval = null;
  }
  
  // Get the last message time from current messages to avoid missing any
  const messagesContainer = document.getElementById('messagesContainer');
  let lastMessageTime = new Date(Date.now() - 60000).toISOString(); // Start from 1 minute ago to catch recent messages
  
  // Try to get the last message timestamp from UI
  if (messagesContainer) {
    const lastMsg = messagesContainer.querySelector('.msg:last-child');
    if (lastMsg && lastMsg.dataset.messageId && !lastMsg.dataset.messageId.startsWith('temp-')) {
      // If we have real messages, start polling from now
      lastMessageTime = new Date().toISOString();
    }
  }
  
  console.log('Starting message polling for contact:', contactId, 'from:', lastMessageTime);
  
  // Poll immediately first, then every 2 seconds
  const pollMessages = async () => {
    if (!currentChat || currentChat.id !== contactId) {
      clearInterval(messagePollInterval);
      messagePollInterval = null;
      return;
    }
    
    try {
      const { data: newMsgs, error } = await window.supabaseClient
        .from('messages')
        .select('id, sender_id, receiver_id, content, created_at')
        .or(`and(sender_id.eq.${currentUser.id},receiver_id.eq.${contactId}),and(sender_id.eq.${contactId},receiver_id.eq.${currentUser.id})`)
        .gt('created_at', lastMessageTime)
        .order('created_at', { ascending: true });
      
      if (error) {
        console.error('Polling error:', error);
        return;
      }
      
      if (newMsgs && newMsgs.length > 0) {
        console.log('Polling found', newMsgs.length, 'new messages');
        newMsgs.forEach(msg => {
          addMessageToUI(msg);
          // Update lastMessageTime to the latest message
          if (new Date(msg.created_at) > new Date(lastMessageTime)) {
            lastMessageTime = msg.created_at;
          }
        });
      }
    } catch (err) {
      console.error('Polling exception:', err);
    }
  };
  
  // Poll immediately
  pollMessages();
  
  // Then poll every 2 seconds
  messagePollInterval = setInterval(pollMessages, 2000);
}

// Subscribe to realtime messages between current user and selected contact
function subscribeToMessages(contactId) {
  if (messageSubscription) {
    window.supabaseClient.removeChannel(messageSubscription);
    messageSubscription = null;
  }
  
  // Clear polling
  if (messagePollInterval) {
    clearInterval(messagePollInterval);
    messagePollInterval = null;
  }
  
  // Use proper filter format for Supabase real-time - listen to all inserts and filter in callback
  const channelName = `messages-${currentUser.id}-${contactId}`;
  console.log('Setting up realtime subscription for:', channelName);
  
  messageSubscription = window.supabaseClient
    .channel(channelName)
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'messages'
    }, payload => {
      console.log('Realtime message received:', payload);
      if (!payload.new) return;
      
      const msg = payload.new;
      // Check if message is between current user and selected contact
      const isFromMeToContact = msg.sender_id === currentUser.id && msg.receiver_id === contactId;
      const isFromContactToMe = msg.sender_id === contactId && msg.receiver_id === currentUser.id;
      
      if (isFromMeToContact || isFromContactToMe) {
        console.log('Adding message to UI:', msg.id);
        addMessageToUI(msg);
      }
    })
    .subscribe((status) => {
      console.log('Subscription status:', status);
      if (status === 'SUBSCRIBED') {
        console.log('Successfully subscribed to messages for contact:', contactId);
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        console.warn('Realtime subscription failed, using polling only');
        // Polling is already running as backup, no need to restart
        // Retry subscription after a delay
        setTimeout(() => {
          if (currentChat && currentChat.id === contactId) {
            subscribeToMessages(contactId);
          }
        }, 5000);
      }
    });
  
  // Always start polling as backup (realtime may not work reliably)
  // Polling will handle messages even if realtime fails
  console.log('Starting polling as backup for contact:', contactId);
  startMessagePolling(contactId);
}

function addMessageToUI(message) {
  if (!message || !message.id) {
    console.warn('Invalid message:', message);
    return;
  }
  
  // Only add if we don't already have this message (avoid duplicates)
  const messagesContainer = document.getElementById('messagesContainer');
  if (!messagesContainer) {
    console.warn('Messages container not found');
    return;
  }
  
  const existingMsg = messagesContainer.querySelector(`[data-message-id="${message.id}"]`);
  
  if (existingMsg) {
    console.log('Message already in UI:', message.id);
    return;
  }
  
  // Remove "no messages" placeholder if exists
  const noMessagesDiv = messagesContainer.querySelector('.center');
  if (noMessagesDiv) {
    noMessagesDiv.remove();
  }
  
  try {
    const msgEl = createMessageElement(message);
    if (msgEl) {
      msgEl.dataset.messageId = message.id;
      messagesContainer.appendChild(msgEl);
      messagesContainer.scrollTop = messagesContainer.scrollHeight;
      console.log('Message added to UI:', message.id);
    }
  } catch (err) {
    console.error('Error adding message to UI:', err, message);
  }
}

// Friend requests functions
let friendRequests = [];

async function loadFriendRequests() {
  // Load incoming friend requests (where receiver is current user)
  // Use simple query and join profiles separately to avoid foreign key syntax issues
  const { data: simpleData, error: simpleError } = await window.supabaseClient
    .from('friend_requests')
    .select('id, sender_id, receiver_id, status, created_at')
    .eq('receiver_id', currentUser.id)
    .eq('status', 'pending');
  
  if (simpleError) {
    console.error('Error loading friend requests:', simpleError);
    friendRequests = [];
    displayFriendRequests();
    return;
  }
  
  if (!simpleData || simpleData.length === 0) {
    friendRequests = [];
    displayFriendRequests();
    return;
  }
  
  // Load sender profiles separately
  const senderIds = simpleData.map(r => r.sender_id).filter(Boolean);
  if (senderIds.length === 0) {
    friendRequests = [];
    displayFriendRequests();
    return;
  }
  
  const { data: profiles, error: profilesError } = await window.supabaseClient
    .from('profiles')
    .select('id, display_name, email, avatar_url')
    .in('id', senderIds);
  
  if (profilesError) {
    console.error('Error loading profiles for friend requests:', profilesError);
    friendRequests = [];
    displayFriendRequests();
    return;
  }
  
  friendRequests = simpleData.map(request => ({
    ...request,
    sender: profiles?.find(p => p.id === request.sender_id)
  })).filter(r => r.sender); // Only include requests with valid senders
  
  displayFriendRequests();
}

function displayFriendRequests() {
  const requestsList = document.getElementById('friendRequestsList');
  const requestsSection = document.getElementById('friendRequestsSection');
  
  if (!requestsList || !requestsSection) return;
  
  requestsList.innerHTML = '';
  
  if (friendRequests.length === 0) {
    requestsSection.style.display = 'none';
    return;
  }
  
  requestsSection.style.display = 'block';
  
  friendRequests.forEach(request => {
    const sender = request.sender;
    if (!sender) return;
    
    const div = document.createElement('div');
    div.className = 'contact';
    div.style.gridTemplateColumns = '48px 1fr auto';
    div.style.alignItems = 'center';
    div.id = `fr-${request.id}`;
    
    const avatar = sender.display_name?.charAt(0).toUpperCase() || sender.email?.charAt(0).toUpperCase() || '?';
    
    div.innerHTML = `
      <div class="avatar">
        ${sender.avatar_url ? `<img src="${sender.avatar_url}" alt="${sender.display_name}">` : avatar}
      </div>
      <div style="flex:1; min-width:0; overflow:hidden;">
        <div style="font-weight:600;">${sender.display_name || sender.email.split('@')[0]}</div>
        <div class="hint" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${sender.email}</div>
      </div>
      <div class="row" style="gap:8px;">
        <button class="btn" style="padding:6px 12px; font-size:12px;" onclick="acceptFriendRequest('${request.id}', '${sender.id}')">Accept</button>
        <button class="btn ghost" style="padding:6px 12px; font-size:12px;" onclick="declineFriendRequest('${request.id}')">Decline</button>
      </div>
    `;
    
    requestsList.appendChild(div);
  });
}

async function acceptFriendRequest(requestId, senderId) {
  // Update request status
  const { error: updateError } = await window.supabaseClient
    .from('friend_requests')
    .update({ status: 'accepted' })
    .eq('id', requestId);
  
  if (updateError) {
    console.error('Error accepting friend request:', updateError);
    return;
  }
  
  // Remove from requests list and refresh section visibility
  friendRequests = (friendRequests || []).filter(r => String(r.id) !== String(requestId));
  // Remove card immediately
  const el = document.getElementById(`fr-${requestId}`);
  if (el) el.remove();
  const requestsList = document.getElementById('friendRequestsList');
  const requestsSection = document.getElementById('friendRequestsSection');
  if (requestsList && requestsSection && requestsList.children.length === 0) {
    requestsSection.style.display = 'none';
  }
  
  // Also re-render in case multiple remain
  displayFriendRequests();
  
  // Reload contacts to include new friend
  await loadContacts();
}

async function declineFriendRequest(requestId) {
  // Update request status
  const { error: updateError } = await window.supabaseClient
    .from('friend_requests')
    .update({ status: 'declined' })
    .eq('id', requestId);
  
  if (updateError) {
    console.error('Error declining friend request:', updateError);
    return;
  }
  
  // Remove from requests list and refresh section visibility
  friendRequests = (friendRequests || []).filter(r => String(r.id) !== String(requestId));
  // Remove card immediately
  const el = document.getElementById(`fr-${requestId}`);
  if (el) el.remove();
  const requestsList = document.getElementById('friendRequestsList');
  const requestsSection = document.getElementById('friendRequestsSection');
  if (requestsList && requestsSection && requestsList.children.length === 0) {
    requestsSection.style.display = 'none';
  }
  
  // Also re-render in case multiple remain
  displayFriendRequests();
}

// Make functions available globally
window.acceptFriendRequest = acceptFriendRequest;
window.declineFriendRequest = declineFriendRequest;

// Add contact by email - now sends friend request
document.addEventListener('DOMContentLoaded', () => {
  const addBtn = document.getElementById('addContactBtn');
  const emailInput = document.getElementById('addContactEmail');
  const msgEl = document.getElementById('addContactMsg');
  if (addBtn) {
    addBtn.addEventListener('click', async () => {
      const email = (emailInput.value || '').trim().toLowerCase();
      msgEl.style.display = 'none';
      if (!email) return;
      if (email === currentUser?.email?.toLowerCase()) {
        msgEl.textContent = 'Cannot send friend request to yourself';
        msgEl.style.display = 'block';
        msgEl.style.color = '#ffb3b3';
        return;
      }
      
      // Show loading
      msgEl.textContent = 'Searching for user...';
      msgEl.style.display = 'block';
      msgEl.style.color = '#b3ffb3';
      
      // Try to find user in profiles table (case-insensitive)
      let { data, error } = await window.supabaseClient
        .from('profiles')
        .select('id, display_name, email, avatar_url')
        .ilike('email', email)
        .maybeSingle();
      
      // If not found, try exact match
      if (error || !data) {
        const { data: data2, error: error2 } = await window.supabaseClient
          .from('profiles')
          .select('id, display_name, email, avatar_url')
          .eq('email', email)
          .maybeSingle();
        
        if (!error2 && data2) {
          data = data2;
          error = null;
        }
      }
      
      // If still not found, try using RPC function
      if (error || !data) {
        const { data: rpcData, error: rpcError } = await window.supabaseClient
          .rpc('find_or_create_profile_by_email', { user_email: email });
        
        if (!rpcError && rpcData) {
          data = rpcData;
          error = null;
        }
      }
      
      if (error || !data) {
        console.error('Error finding user:', error);
        msgEl.textContent = 'User not found. They need to sign up first.';
        msgEl.style.display = 'block';
        msgEl.style.color = '#ffb3b3';
        return;
      }
      
      // Check if already friends
      const { data: existingFriend } = await window.supabaseClient
        .from('friend_requests')
        .select('id, status')
        .or(`and(sender_id.eq.${currentUser.id},receiver_id.eq.${data.id}),and(sender_id.eq.${data.id},receiver_id.eq.${currentUser.id})`)
        .eq('status', 'accepted')
        .maybeSingle();
      
      if (existingFriend) {
        msgEl.textContent = 'You are already friends with this user';
        msgEl.style.display = 'block';
        msgEl.style.color = '#ffb3b3';
        emailInput.value = '';
        setTimeout(() => { msgEl.style.display = 'none'; }, 2000);
        return;
      }
      
      // Check if request already sent by me
      const { data: existingRequest } = await window.supabaseClient
        .from('friend_requests')
        .select('id, status')
        .eq('sender_id', currentUser.id)
        .eq('receiver_id', data.id)
        .eq('status', 'pending')
        .maybeSingle();
      
      if (existingRequest) {
        msgEl.textContent = 'Friend request already sent';
        msgEl.style.display = 'block';
        msgEl.style.color = '#ffb3b3';
        emailInput.value = '';
        setTimeout(() => { msgEl.style.display = 'none'; }, 2000);
        return;
      }
      
      // Check if inverse pending request exists (they already sent me one) → auto-accept
      const { data: inversePending } = await window.supabaseClient
        .from('friend_requests')
        .select('id')
        .eq('sender_id', data.id)
        .eq('receiver_id', currentUser.id)
        .eq('status', 'pending')
        .maybeSingle();

      if (inversePending) {
        await acceptFriendRequest(inversePending.id, data.id);
        msgEl.textContent = 'Friend request accepted!';
        msgEl.style.display = 'block';
        msgEl.style.color = '#b3ffb3';
        emailInput.value = '';
        setTimeout(() => { msgEl.style.display = 'none'; }, 1800);
        return;
      }

      // Send friend request
      const { error: requestError } = await window.supabaseClient
        .from('friend_requests')
        .insert({
          sender_id: currentUser.id,
          receiver_id: data.id,
          status: 'pending'
        });
      
      if (requestError) {
        console.error('Error sending friend request:', requestError);
        msgEl.textContent = 'Failed to send friend request. Please try again.';
        msgEl.style.display = 'block';
        msgEl.style.color = '#ffb3b3';
        return;
      }
      
      emailInput.value = '';
      msgEl.textContent = 'Friend request sent!';
      msgEl.style.display = 'block';
      msgEl.style.color = '#b3ffb3';
      setTimeout(() => { msgEl.style.display = 'none'; }, 2000);
    });
  }
});
