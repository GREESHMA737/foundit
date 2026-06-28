// FoundIt Application Coordinator (SPA Controller)
document.addEventListener('DOMContentLoaded', async () => {
  const appRoot = document.getElementById('app-root');
  let currentSession = null;
  let currentUserProfile = null;
  let homeFilters = { search: '', category: '' };
  let selectedFile = null;

  // 1. INITIALIZE CLIENT
  const supabase = await initSupabase();
  if (!supabase) {
    UI.showToast('Supabase client failed to load. Check server setup.', 'error');
    return;
  }

  // Set up authentication state changed listener
  supabase.auth.onAuthStateChange(async (event, session) => {
    window.currentSession = session;
    currentSession = session;
    updateNavbar(session);

    if (event === 'PASSWORD_RECOVERY') {
      window.location.hash = '#reset-password';
      return;
    }

    if (session) {
      try {
        currentUserProfile = await Api.getProfile();
      } catch (err) {
        console.warn('Failed to retrieve user profile:', err.message);
      }
    } else {
      currentUserProfile = null;
    }

    // Refresh route contents on auth state transitions
    handleRoute();
  });

  // Dynamic Navigation UI Toggles
  function updateNavbar(session) {
    const navLinks = document.querySelectorAll('.nav-link');
    const authBtn = document.getElementById('nav-auth-btn');
    
    // Set route highlights
    const hash = window.location.hash.split('?')[0] || '#home';
    const activeRoute = hash.substring(1);
    
    navLinks.forEach(link => {
      const route = link.getAttribute('data-route');
      if (route === activeRoute) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }

      // Hide protected links from visitors
      if (route !== 'home') {
        if (session) {
          link.classList.remove('hidden');
        } else {
          link.classList.add('hidden');
        }
      }
    });

    if (session) {
      authBtn.textContent = 'Log Out';
      authBtn.setAttribute('href', '#logout');
    } else {
      authBtn.textContent = 'Log In';
      authBtn.setAttribute('href', '#auth');
    }
  }

  // MOBILE NAVIGATION BAR DRAWER TOGGLE
  const menuToggle = document.getElementById('menu-toggle');
  const appNav = document.getElementById('app-nav');
  if (menuToggle && appNav) {
    menuToggle.addEventListener('click', () => {
      appNav.classList.toggle('mobile-open');
    });
    
    // Close mobile drawer when route links are selected
    appNav.addEventListener('click', (e) => {
      if (e.target.closest('.nav-link') || e.target.closest('.nav-btn')) {
        appNav.classList.remove('mobile-open');
      }
    });
  }

  // 2. CLIENT-SIDE ROUTER
  async function handleRoute() {
    const hash = window.location.hash || '#home';
    updateNavbar(currentSession);

    // Logout route interceptor
    if (hash === '#logout') {
      window.location.hash = '#home';
      await supabase.auth.signOut();
      UI.showToast('Logged out successfully.', 'info');
      return;
    }

    // Routing definitions
    if (hash.startsWith('#access_token=')) {
      // Let Supabase handle the authentication hash
      return;
    }

    if (hash.startsWith('#home') || hash === '#') {
      await routeHome();
    } else if (hash.startsWith('#report')) {
      if (!currentSession) { window.location.hash = '#auth'; return; }
      routeReport();
    } else if (hash.startsWith('#item/')) {
      const id = hash.split('/')[1];
      await routeItemDetails(id);
    } else if (hash === '#my-posts') {
      if (!currentSession) { window.location.hash = '#auth'; return; }
      await routeMyPosts();
    } else if (hash === '#my-claims') {
      if (!currentSession) { window.location.hash = '#auth'; return; }
      await routeMyClaims();
    } else if (hash === '#profile') {
      if (!currentSession) { window.location.hash = '#auth'; return; }
      await routeProfile();
    } else if (hash === '#reset-password') {
      routeResetPassword();
    } else if (hash === '#auth') {
      if (currentSession) { window.location.hash = '#home'; return; }
      routeAuth();
    } else {
      window.location.hash = '#home';
    }
  }

  // Listen for hash modifications
  window.addEventListener('hashchange', handleRoute);

  // 3. ROUTE SCREEN IMPLEMENTATIONS

  // HOME SCREEN
  let searchDebounceTimeout = null;
  async function routeHome() {
    UI.renderSkeletonGrid(appRoot, 4);

    try {
      const items = await Api.getItems(homeFilters);
      
      UI.renderHomeScreen(
        appRoot,
        items,
        homeFilters,
        // Category Select callback
        async (category) => {
          homeFilters.category = category;
          await routeHome();
        },
        // Instant search trigger callback with debouncer
        (searchTerm) => {
          homeFilters.search = searchTerm;
          
          clearTimeout(searchDebounceTimeout);
          searchDebounceTimeout = setTimeout(async () => {
            await routeHome();
          }, 300); // 300ms debounce
        }
      );
    } catch (err) {
      console.error(err);
      appRoot.innerHTML = `<div class="empty-state"><p class="empty-state-text">Failed to fetch items.</p></div>`;
    }
  }

  // REPORT & EDIT ITEM SCREEN
  async function routeReport() {
    const urlParams = new URLSearchParams(window.location.hash.split('?')[1] || '');
    const editId = urlParams.get('edit');
    
    let editItem = null;

    if (editId) {
      try {
        editItem = await Api.getItemById(editId);
        // Verify ownership
        if (editItem.user_id !== currentSession.user.id) {
          UI.showToast('Unauthorized to edit this item.', 'error');
          window.location.hash = '#home';
          return;
        }
      } catch (err) {
        UI.showToast('Failed to retrieve item details for editing.', 'error');
        window.location.hash = '#home';
        return;
      }
    }

    UI.renderReportScreen(appRoot, editItem);
    setupReportFormListeners(editItem);
  }

  // REPORT FORM BINDERS
  function setupReportFormListeners(editItem = null) {
    const form = document.getElementById('report-item-form');
    const toggleBtns = document.querySelectorAll('.form-toggle-btn');
    const typeInput = document.getElementById('report-type');
    const fileInput = document.getElementById('report-file');
    const uploadZone = document.getElementById('upload-zone');
    const previewContainer = document.getElementById('file-preview-container');
    const previewImg = document.getElementById('file-preview-img');
    const removePreviewBtn = document.getElementById('remove-preview-btn');
    
    selectedFile = null;

    // Type toggler Lost/Found
    toggleBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        toggleBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        typeInput.value = btn.getAttribute('data-type');
      });
    });

    // File input triggers
    uploadZone.addEventListener('click', () => fileInput.click());

    // Drag-and-drop actions
    uploadZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      uploadZone.style.borderColor = 'var(--primary)';
    });

    uploadZone.addEventListener('dragleave', () => {
      uploadZone.style.borderColor = 'var(--border)';
    });

    uploadZone.addEventListener('drop', (e) => {
      e.preventDefault();
      uploadZone.style.borderColor = 'var(--border)';
      if (e.dataTransfer.files.length > 0) {
        handleFileSelect(e.dataTransfer.files[0]);
      }
    });

    fileInput.addEventListener('change', (e) => {
      if (e.target.files.length > 0) {
        handleFileSelect(e.target.files[0]);
      }
    });

    function handleFileSelect(file) {
      if (!file.type.startsWith('image/')) {
        UI.showToast('Please upload an image file.', 'error');
        return;
      }
      selectedFile = file;
      const reader = new FileReader();
      reader.onload = (e) => {
        previewImg.src = e.target.result;
        previewContainer.classList.remove('hidden');
      };
      reader.readAsDataURL(file);
    }

    // Cancel file preview
    removePreviewBtn.addEventListener('click', () => {
      selectedFile = null;
      fileInput.value = '';
      previewImg.src = '';
      previewContainer.classList.add('hidden');
    });

    // Handle Form Submit
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById('report-submit-btn');
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i data-lucide="loader" class="animate-spin"></i> Saving...';
      UI.refreshIcons();

      try {
        const formData = new FormData();
        formData.append('title', document.getElementById('report-title').value);
        formData.append('category', document.getElementById('report-category').value);
        formData.append('description', document.getElementById('report-description').value);
        formData.append('location', document.getElementById('report-location').value);
        formData.append('type', typeInput.value);
        
        if (selectedFile) {
          formData.append('image', selectedFile);
        }

        if (editItem) {
          await Api.updateItem(editItem.id, formData);
          UI.showToast('Post updated successfully!', 'success');
          window.location.hash = '#my-posts';
        } else {
          await Api.createItem(formData);
          UI.showToast('Item reported successfully!', 'success');
          window.location.hash = '#home';
        }
      } catch (err) {
        UI.showToast(err.message, 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = editItem ? 'Save Changes' : 'Submit Report';
      }
    });
  }

  // ITEM DETAILS SCREEN
  async function routeItemDetails(id) {
    appRoot.innerHTML = '<div style="padding:48px 0; text-align:center;"><div class="skeleton-shimmer" style="width:60px; height:60px; border-radius:50%; margin:0 auto 16px auto;"></div><div class="skeleton-shimmer" style="width:200px; height:18px; margin:0 auto 8px auto;"></div><div class="skeleton-shimmer" style="width:140px; height:14px; margin:0 auto;"></div></div>';
    
    try {
      const item = await Api.getItemById(id);
      const currentUserId = currentSession?.user?.id;

      UI.renderItemDetailsScreen(
        appRoot,
        item,
        currentUserId,
        // Claim trigger callback
        () => openClaimModal(item),
        // Mark returned callback
        async () => {
          if (confirm('Are you sure you want to mark this item as returned? This will close any further claims.')) {
            try {
              await Api.markAsReturned(item.id);
              UI.showToast('Item successfully marked as returned.', 'success');
              await routeItemDetails(id);
            } catch (err) {
              UI.showToast(err.message, 'error');
            }
          }
        }
      );
    } catch (err) {
      UI.showToast(err.message, 'error');
      window.location.hash = '#home';
    }
  }

  // CLAIM SUBMISSION WORKFLOW MODAL BINDERS
  const claimModal = document.getElementById('claim-modal');
  const claimForm = document.getElementById('claim-form');
  const closeClaimBtn = document.getElementById('close-claim-modal');
  const cancelClaimBtn = document.getElementById('cancel-claim-btn');

  function openClaimModal(item) {
    if (!currentSession || !currentUserProfile) {
      UI.showToast('Please log in to submit a claim.', 'error');
      window.location.hash = '#auth';
      return;
    }

    document.getElementById('claim-item-id').value = item.id;
    document.getElementById('claim-item-name').textContent = item.title;
    document.getElementById('claim-name').value = currentUserProfile.name;
    document.getElementById('claim-email').value = currentUserProfile.email;
    document.getElementById('claim-message').value = '';

    claimModal.classList.remove('hidden');
    UI.refreshIcons();
  }

  function closeClaimModal() {
    claimModal.classList.add('hidden');
  }

  if (closeClaimBtn) closeClaimBtn.addEventListener('click', closeClaimModal);
  if (cancelClaimBtn) cancelClaimBtn.addEventListener('click', closeClaimModal);

  claimForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const itemId = document.getElementById('claim-item-id').value;
    const message = document.getElementById('claim-message').value;
    const submitBtn = document.getElementById('submit-claim-btn');

    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting...';

    try {
      await Api.submitClaim(itemId, message);
      UI.showToast('Claim request submitted successfully!', 'success');
      closeClaimModal();
      // Reload details view to update buttons
      await routeItemDetails(itemId);
    } catch (err) {
      UI.showToast(err.message, 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Claim';
    }
  });

  // MY CLAIMS SCREEN
  async function routeMyClaims() {
    UI.renderSkeletonGrid(appRoot);
    try {
      const claims = await Api.getMyClaims();
      UI.renderMyClaimsScreen(appRoot, claims);
    } catch (err) {
      UI.showToast('Failed to load your claims.', 'error');
      UI.renderMyClaimsScreen(appRoot, []);
    }
  }

  // MY POSTS SCREEN
  async function routeMyPosts() {
    UI.renderSkeletonGrid(appRoot, 3);
    
    try {
      const posts = await Api.getMyPosts();
      
      UI.renderMyPostsScreen(
        appRoot,
        posts,
        // Approve Claim request
        async (claimId) => {
          if (confirm('Approve this claim request? This will reveal contact information to the claimant and reject other pending claims.')) {
            try {
              await Api.updateClaimStatus(claimId, 'Approved');
              UI.showToast('Claim approved! Contact info has been revealed.', 'success');
              await routeMyPosts();
            } catch (err) {
              UI.showToast(err.message, 'error');
            }
          }
        },
        // Reject Claim request
        async (claimId) => {
          if (confirm('Reject this claim request?')) {
            try {
              await Api.updateClaimStatus(claimId, 'Rejected');
              UI.showToast('Claim request rejected.', 'info');
              await routeMyPosts();
            } catch (err) {
              UI.showToast(err.message, 'error');
            }
          }
        },
        // Delete item post
        async (postId) => {
          if (confirm('Are you sure you want to delete this post? This cannot be undone.')) {
            try {
              await Api.deleteItem(postId);
              UI.showToast('Post successfully deleted.', 'success');
              await routeMyPosts();
            } catch (err) {
              UI.showToast(err.message, 'error');
            }
          }
        },
        // Mark post item as returned
        async (postId) => {
          if (confirm('Mark this item as returned? This will finalize the post.')) {
            try {
              await Api.markAsReturned(postId);
              UI.showToast('Post finalized: item marked as returned.', 'success');
              await routeMyPosts();
            } catch (err) {
              UI.showToast(err.message, 'error');
            }
          }
        }
      );
    } catch (err) {
      UI.showToast(err.message, 'error');
    }
  }

  // PROFILE SCREEN
  async function routeProfile() {
    if (!currentUserProfile) {
      appRoot.innerHTML = '<div style="padding:48px 0; text-align:center;">Loading profile details...</div>';
      try {
        currentUserProfile = await Api.getProfile();
      } catch (err) {
        UI.showToast('Failed to load profile.', 'error');
        window.location.hash = '#home';
        return;
      }
    }

    UI.renderProfileScreen(
      appRoot,
      currentUserProfile,
      // Logout trigger callback
      async () => {
        window.location.hash = '#logout';
      },
      // Save profile callback
      async (updatedData) => {
        try {
          currentUserProfile = await Api.updateProfile(updatedData);
          UI.showToast('Profile updated successfully!', 'success');
          // Reload profile view
          await routeProfile();
        } catch (err) {
          UI.showToast(err.message, 'error');
        }
      }
    );
  }

  // RESET PASSWORD SCREEN (after user clicks reset link in email)
  function routeResetPassword() {
    UI.renderResetPasswordScreen(
      appRoot,
      async (newPassword) => {
        const btn = document.getElementById('reset-submit-btn');
        if (btn) { btn.disabled = true; btn.textContent = 'Updating...'; }
        try {
          const { error } = await supabase.auth.updateUser({ password: newPassword });
          if (error) throw error;
          UI.showToast('Password updated successfully! Please log in.', 'success');
          await supabase.auth.signOut();
          window.location.hash = '#auth';
        } catch (err) {
          UI.showToast(err.message, 'error');
          if (btn) { btn.disabled = false; btn.textContent = 'Update Password'; }
        }
      }
    );
  }

  // AUTHENTICATION SCREEN
  function routeAuth() {
    UI.renderAuthScreen(
      appRoot,
      // Log In handler
      async (email, password) => {
        const loginBtn = document.getElementById('login-submit-btn');
        loginBtn.disabled = true;
        loginBtn.textContent = 'Logging In...';
        try {
          const { error } = await supabase.auth.signInWithPassword({ email, password });
          if (error) throw error;
          UI.showToast('Logged in successfully!', 'success');
          window.location.hash = '#home';
        } catch (err) {
          UI.showToast(err.message, 'error');
          loginBtn.disabled = false;
          loginBtn.textContent = 'Log In';
        }
      },
      // Sign Up handler
      async (signupData) => {
        const signupBtn = document.getElementById('signup-submit-btn');
        signupBtn.disabled = true;
        signupBtn.textContent = 'Creating Account...';
        try {
          const { data, error } = await supabase.auth.signUp({
            email: signupData.email,
            password: signupData.password,
            options: { data: { name: signupData.name, phone: signupData.phone } }
          });
          if (error) throw error;
          if (data?.session) {
            UI.showToast('Registration successful!', 'success');
            window.location.hash = '#home';
          } else {
            UI.showToast('Account created! Check your email to confirm registration.', 'info');
            routeAuth();
          }
        } catch (err) {
          UI.showToast(err.message, 'error');
          signupBtn.disabled = false;
          signupBtn.textContent = 'Create Account';
        }
      },
      // Forgot Password handler
      async (email) => {
        const btn = document.getElementById('forgot-submit-btn');
        if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
        try {
          const redirectTo = window.location.origin + '/#reset-password';
          const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
          if (error) throw error;
          UI.showToast('Password reset link sent! Check your email inbox.', 'success');
          if (btn) { btn.disabled = false; btn.textContent = 'Send Reset Link'; }
        } catch (err) {
          UI.showToast(err.message, 'error');
          if (btn) { btn.disabled = false; btn.textContent = 'Send Reset Link'; }
        }
      }
    );
  }
});
