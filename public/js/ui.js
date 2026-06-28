// FoundIt Client UI Render Engine
const UI = (() => {
  
  // Reinitialize Lucide icons in the DOM
  function refreshIcons() {
    if (typeof lucide !== 'undefined' && lucide.createIcons) {
      lucide.createIcons();
    }
  }

  // TOAST NOTIFICATIONS SYSTEM
  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconName = 'check-circle';
    if (type === 'error') iconName = 'alert-circle';
    if (type === 'info') iconName = 'info';

    toast.innerHTML = `
      <div class="toast-icon"><i data-lucide="${iconName}"></i></div>
      <div class="toast-message">${message}</div>
    `;

    container.appendChild(toast);
    refreshIcons();

    // Fade out and remove toast
    setTimeout(() => {
      toast.classList.add('removing');
      toast.addEventListener('animationend', () => {
        toast.remove();
      });
    }, 3000);
  }

  // SKELETON LOADER SCREEN
  function renderSkeletonGrid(container, count = 4) {
    let skeletons = '';
    for (let i = 0; i < count; i++) {
      skeletons += `
        <div class="skeleton-card">
          <div class="skeleton-image skeleton-shimmer"></div>
          <div class="skeleton-text-lg skeleton-shimmer"></div>
          <div class="skeleton-text-md skeleton-shimmer"></div>
          <div class="skeleton-text-sm skeleton-shimmer"></div>
        </div>
      `;
    }
    container.innerHTML = `<div class="items-grid">${skeletons}</div>`;
  }

  // EMPTY STATE SYSTEM
  function renderEmptyState(container, title, message) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">
          <i data-lucide="package-open"></i>
        </div>
        <h4 class="empty-state-title">${title}</h4>
        <p class="empty-state-text">${message}</p>
      </div>
    `;
    refreshIcons();
  }

  // FORMAT DATE HELPER
  function formatDate(dateString) {
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
  }

  // RENDER SEARCH AND CATEGORY HERO FOR HOME PAGE
  function renderHomeHero(searchVal = '', selectedCategory = '') {
    const categories = ['Bags', 'Keys', 'Electronics', 'Wallets', 'Books', 'ID Cards', 'Others'];
    
    return `
      <section class="hero-section">
        <p class="hero-tagline">Lost something? Someone might have found it.</p>
        <h1 class="hero-title">FoundIt</h1>
        <div class="search-wrapper">
          <div class="search-icon"><i data-lucide="search"></i></div>
          <input 
            type="text" 
            id="home-search-input" 
            class="search-input" 
            placeholder="Search items, categories, locations..." 
            value="${escapeHtml(searchVal)}"
          >
        </div>
        <div class="categories-container" id="category-chips">
          <button class="category-chip ${!selectedCategory ? 'active' : ''}" data-category="">All Categories</button>
          ${categories.map(cat => `
            <button class="category-chip ${selectedCategory === cat ? 'active' : ''}" data-category="${cat}">${cat}</button>
          `).join('')}
        </div>
      </section>
    `;
  }

  // ITEM CARD COMPONENT
  function renderItemCard(item) {
    const badgeClass = item.status === 'Returned' 
      ? 'badge-returned' 
      : item.type === 'Lost' ? 'badge-lost' : 'badge-found';
    
    const badgeText = item.status === 'Returned' ? 'Returned' : item.type;

    return `
      <article class="item-card">
        <div class="card-image-wrapper">
          <span class="card-badge ${badgeClass}">${badgeText}</span>
          ${item.image_url ? `
            <img src="${item.image_url}" alt="${escapeHtml(item.title)}" class="card-image" loading="lazy">
          ` : `
            <div class="no-image-placeholder">
              <i data-lucide="image"></i>
              <span>No image provided</span>
            </div>
          `}
        </div>
        <div class="card-body">
          <span class="card-meta">${escapeHtml(item.category)}</span>
          <h3 class="card-title" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</h3>
          <div class="card-info-item">
            <i data-lucide="map-pin"></i>
            <span>${escapeHtml(item.location)}</span>
          </div>
          <div class="card-info-item">
            <i data-lucide="calendar"></i>
            <span>${formatDate(item.created_at)}</span>
          </div>
          <div class="card-footer">
            <a href="#item/${item.id}" class="btn-card-action">View Details</a>
          </div>
        </div>
      </article>
    `;
  }

  // 1. HOME SCREEN VIEW
  function renderHomeScreen(container, items, filters, onCategorySelect, onSearchChange) {
    const isSearching = !!(filters.search || filters.category);
    
    let html = renderHomeHero(filters.search, filters.category);
    
    if (items.length === 0) {
      html += `<div id="home-items-container">`;
      html += `</div>`;
      container.innerHTML = html;
      
      const itemsContainer = document.getElementById('home-items-container');
      renderEmptyState(
        itemsContainer, 
        'No items match your criteria', 
        'Looks like no items have been reported matching this search or category yet.'
      );
    } else if (isSearching) {
      // Unified listing for active searches
      html += `
        <h2 class="home-section-title">Search Results <span>${items.length}</span></h2>
        <div class="items-grid">
          ${items.map(item => renderItemCard(item)).join('')}
        </div>
      `;
      container.innerHTML = html;
    } else {
      // Standard homepage: separated Lost & Found listings
      const lostItems = items.filter(i => i.type === 'Lost').slice(0, 8);
      const foundItems = items.filter(i => i.type === 'Found').slice(0, 8);
      
      html += `
        <div class="home-listings-split">
          <div class="lost-column">
            <h2 class="home-section-title">Recent Lost Items <span>${lostItems.length}</span></h2>
            ${lostItems.length === 0 ? `
              <div class="empty-state" style="margin: 0 0 32px 0;">
                <p class="empty-state-text">No lost items reported recently.</p>
              </div>
            ` : `
              <div class="items-grid">
                ${lostItems.map(item => renderItemCard(item)).join('')}
              </div>
            `}
          </div>

          <div class="found-column">
            <h2 class="home-section-title">Recent Found Items <span>${foundItems.length}</span></h2>
            ${foundItems.length === 0 ? `
              <div class="empty-state" style="margin: 0 0 32px 0;">
                <p class="empty-state-text">No found items reported recently.</p>
              </div>
            ` : `
              <div class="items-grid">
                ${foundItems.map(item => renderItemCard(item)).join('')}
              </div>
            `}
          </div>
        </div>
      `;
      container.innerHTML = html;
    }

    refreshIcons();

    // Hook search event
    const searchInput = document.getElementById('home-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        onSearchChange(e.target.value);
      });
      // Maintain focus at the end of text during instant search typing
      searchInput.focus();
      const valLen = searchInput.value.length;
      searchInput.setSelectionRange(valLen, valLen);
    }

    // Hook category chip clicks
    const categoryChips = document.getElementById('category-chips');
    if (categoryChips) {
      categoryChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.category-chip');
        if (chip) {
          const category = chip.getAttribute('data-category');
          onCategorySelect(category);
        }
      });
    }
  }

  // 2. REPORT ITEM FORM VIEW
  function renderReportScreen(container, item = null) {
    const isEdit = !!item;
    const itemType = item ? item.type : 'Lost';
    const categories = ['Bags', 'Keys', 'Electronics', 'Wallets', 'Books', 'ID Cards', 'Others'];

    container.innerHTML = `
      <div class="card-form">
        <div class="form-header">
          <h2 class="form-title">${isEdit ? 'Edit Post' : 'Report Item'}</h2>
          <p class="form-description">
            ${isEdit ? 'Update details of your reported item.' : 'Fill out the details below to list a lost or found item.'}
          </p>
        </div>

        <form id="report-item-form">
          <div class="form-toggle-wrapper">
            <button type="button" class="form-toggle-btn ${itemType === 'Lost' ? 'active' : ''}" data-type="Lost">Lost</button>
            <button type="button" class="form-toggle-btn ${itemType === 'Found' ? 'active' : ''}" data-type="Found">Found</button>
          </div>
          <input type="hidden" id="report-type" value="${itemType}">

          <div class="form-group">
            <label for="report-title">Item Name</label>
            <input type="text" id="report-title" class="form-input" required placeholder="e.g. iPhone 13 Pro Max" value="${item ? escapeHtml(item.title) : ''}">
          </div>

          <div class="form-group">
            <label for="report-category">Category</label>
            <select id="report-category" class="form-input" required>
              <option value="" disabled ${!item ? 'selected' : ''}>Select category...</option>
              ${categories.map(cat => `
                <option value="${cat}" ${item && item.category === cat ? 'selected' : ''}>${cat}</option>
              `).join('')}
            </select>
          </div>

          <div class="form-group">
            <label for="report-description">Description</label>
            <textarea id="report-description" class="form-input" rows="4" required placeholder="Provide details like color, brand, unique markings..." style="resize:vertical;">${item ? escapeHtml(item.description) : ''}</textarea>
          </div>

          <div class="form-group">
            <label for="report-location">Location</label>
            <input type="text" id="report-location" class="form-input" required placeholder="e.g. Science Block Room 204 or Student Center Cafeteria" value="${item ? escapeHtml(item.location) : ''}">
          </div>

          <div class="form-group">
            <label for="report-file">Upload Image</label>
            <div class="file-upload-zone" id="upload-zone">
              <div class="file-upload-icon"><i data-lucide="cloud-lightning"></i></div>
              <p class="file-upload-text"><span>Click to upload</span> or drag and drop image file</p>
              <input type="file" id="report-file" accept="image/*" class="hidden">
            </div>
            
            <div id="file-preview-container" class="file-preview ${item && item.image_url ? '' : 'hidden'}">
              <img id="file-preview-img" src="${item ? item.image_url : ''}" alt="Preview">
              <button type="button" class="remove-file-btn" id="remove-preview-btn"><i data-lucide="x"></i></button>
            </div>
          </div>

          <button type="submit" class="btn btn-primary btn-block" style="margin-top: 24px;" id="report-submit-btn">
            ${isEdit ? 'Save Changes' : 'Submit Report'}
          </button>
        </form>
      </div>
    `;

    refreshIcons();
  }

  // 3. ITEM DETAILS VIEW
  function renderItemDetailsScreen(container, item, currentUserId, onClaimClick, onReturnClick) {
    const isOwner = currentUserId === item.user_id;
    const isReturned = item.status === 'Returned';
    const isApproved = !!item.approvedClaim;
    const hasPendingClaim = !!item.myPendingClaim;
    const isApprovedClaimant = isApproved && currentUserId === item.approvedClaim.claimant_id;

    const badgeClass = isReturned 
      ? 'badge-returned' 
      : item.type === 'Lost' ? 'badge-lost' : 'badge-found';
    const badgeText = isReturned ? 'Returned' : item.type;

    container.innerHTML = `
      <div>
        <a href="#home" class="back-link"><i data-lucide="arrow-left"></i> Back to feed</a>
        
        <div class="detail-layout">
          <div class="detail-gallery">
            ${item.image_url ? `
              <img src="${item.image_url}" alt="${escapeHtml(item.title)}">
            ` : `
              <div class="detail-gallery-placeholder">
                <i data-lucide="image"></i>
                <span>No image provided for this item</span>
              </div>
            `}
          </div>

          <div class="detail-info">
            <div class="detail-header">
              <div class="detail-meta">
                <span class="detail-category">${escapeHtml(item.category)}</span>
                <span class="card-badge ${badgeClass}">${badgeText}</span>
              </div>
              <h1 class="detail-title">${escapeHtml(item.title)}</h1>
            </div>

            <p class="detail-description">${escapeHtml(item.description)}</p>

            <div class="detail-location-date">
              <div class="detail-row">
                <i data-lucide="map-pin"></i>
                <span>Location: <strong>${escapeHtml(item.location)}</strong></span>
              </div>
              <div class="detail-row">
                <i data-lucide="calendar"></i>
                <span>Reported on: <strong>${formatDate(item.created_at)}</strong></span>
              </div>
            </div>

            <div class="owner-card">
              <img src="${item.owner.avatar_url}" alt="${escapeHtml(item.owner.name)}" class="owner-avatar">
              <div class="owner-details">
                <span class="owner-name">${escapeHtml(item.owner.name)}</span>
                <span class="owner-role">Item Poster</span>
              </div>
            </div>

            <div id="details-action-container">
              ${isReturned ? `
                <div class="btn btn-secondary btn-block" style="cursor: default; background-color: var(--success-light); border-color: rgba(16, 185, 129, 0.2); color: var(--success);">
                  <i data-lucide="check-circle-2"></i> This item has been returned to its owner.
                </div>
              ` : isOwner ? `
                <button class="btn btn-primary btn-block" id="mark-returned-btn">
                  <i data-lucide="check"></i> Mark as Returned
                </button>
              ` : !currentUserId ? `
                <a href="#auth" class="btn btn-accent btn-block">
                  Log in to Claim
                </a>
              ` : hasPendingClaim ? `
                <div class="btn btn-secondary btn-block" style="cursor: default; color: var(--text-muted);">
                  <i data-lucide="clock"></i> Claim Request Pending Approval
                </div>
              ` : isApproved ? `
                <div class="btn btn-secondary btn-block" style="cursor: default; color: var(--text-muted);">
                  This item has already been claimed
                </div>
              ` : `
                <button class="btn btn-accent btn-block" id="claim-btn">
                  ${item.type === 'Lost' ? 'I Found This' : 'I Think This Is Mine'}
                </button>
              `}
            </div>

            <!-- Contact Reveal Section — only shown when approved and user is owner OR approved claimant -->
            ${isApproved && item.approvedClaim ? `
              <div class="contact-reveal-box" style="margin-top: 20px;">
                <div class="contact-reveal-title">
                  <i data-lucide="unlock"></i>
                  <span>Contact Details Unlocked</span>
                </div>

                ${isOwner ? `
                  <p style="font-size:13px; color:var(--text-muted); margin-bottom:16px;">
                    ✅ You approved this claim. Contact the claimant to arrange a safe handover.
                  </p>
                ` : isApprovedClaimant ? `
                  <p style="font-size:13px; color:var(--text-muted); margin-bottom:16px;">
                    ✅ Your claim has been approved. Contact the poster to arrange item pickup.
                  </p>
                ` : ''}

                <div class="contact-details-grid">
                  <!-- Poster / Owner Side -->
                  <div class="contact-side-card">
                    <div class="contact-side-title">
                      <i data-lucide="user" style="width:13px;height:13px;"></i> Poster Details
                    </div>
                    <div class="contact-field"><span class="contact-info-label">Name:</span> <strong>${escapeHtml(item.owner.name)}</strong></div>
                    ${item.owner.email ? `
                      <div class="contact-field">
                        <span class="contact-info-label">Email:</span>
                        <a href="mailto:${escapeHtml(item.owner.email)}" class="contact-link">${escapeHtml(item.owner.email)}</a>
                        <button class="copy-btn" data-copy="${escapeHtml(item.owner.email)}" title="Copy email">
                          <i data-lucide="copy" style="width:12px;height:12px;"></i>
                        </button>
                      </div>
                    ` : '<div class="contact-field"><span class="contact-info-label">Email:</span> <span style="color:var(--text-muted);">Not provided</span></div>'}
                    ${item.owner.phone ? `
                      <div class="contact-field">
                        <span class="contact-info-label">Phone:</span>
                        <a href="tel:${escapeHtml(item.owner.phone)}" class="contact-link">${escapeHtml(item.owner.phone)}</a>
                        <button class="copy-btn" data-copy="${escapeHtml(item.owner.phone)}" title="Copy phone">
                          <i data-lucide="copy" style="width:12px;height:12px;"></i>
                        </button>
                      </div>
                    ` : '<div class="contact-field"><span class="contact-info-label">Phone:</span> <span style="color:var(--text-muted);">Not provided</span></div>'}
                  </div>

                  <!-- Claimant Side -->
                  <div class="contact-side-card">
                    <div class="contact-side-title">
                      <i data-lucide="user-check" style="width:13px;height:13px;"></i> Claimant Details
                    </div>
                    <div class="contact-field"><span class="contact-info-label">Name:</span> <strong>${escapeHtml(item.approvedClaim.claimant.name)}</strong></div>
                    ${item.approvedClaim.claimant.email ? `
                      <div class="contact-field">
                        <span class="contact-info-label">Email:</span>
                        <a href="mailto:${escapeHtml(item.approvedClaim.claimant.email)}" class="contact-link">${escapeHtml(item.approvedClaim.claimant.email)}</a>
                        <button class="copy-btn" data-copy="${escapeHtml(item.approvedClaim.claimant.email)}" title="Copy email">
                          <i data-lucide="copy" style="width:12px;height:12px;"></i>
                        </button>
                      </div>
                    ` : '<div class="contact-field"><span class="contact-info-label">Email:</span> <span style="color:var(--text-muted);">Not provided</span></div>'}
                    ${item.approvedClaim.claimant.phone ? `
                      <div class="contact-field">
                        <span class="contact-info-label">Phone:</span>
                        <a href="tel:${escapeHtml(item.approvedClaim.claimant.phone)}" class="contact-link">${escapeHtml(item.approvedClaim.claimant.phone)}</a>
                        <button class="copy-btn" data-copy="${escapeHtml(item.approvedClaim.claimant.phone)}" title="Copy phone">
                          <i data-lucide="copy" style="width:12px;height:12px;"></i>
                        </button>
                      </div>
                    ` : '<div class="contact-field"><span class="contact-info-label">Phone:</span> <span style="color:var(--text-muted);">Not provided</span></div>'}
                  </div>
                </div>

                ${isOwner && !isReturned ? `
                  <button class="btn btn-primary btn-block" id="mark-returned-btn" style="margin-top:16px;">
                    <i data-lucide="check-circle-2"></i> Mark as Returned
                  </button>
                ` : isReturned ? `
                  <div style="margin-top:12px; text-align:center; color:var(--success); font-weight:600; font-size:14px;">
                    <i data-lucide="check-circle-2" style="width:16px;height:16px;vertical-align:middle;"></i> This item has been returned to its owner.
                  </div>
                ` : ''}
              </div>
            ` : ''}
          </div>
        </div>
      </div>
    `;

    refreshIcons();

    // Hook claim button click
    const claimBtn = document.getElementById('claim-btn');
    if (claimBtn) {
      claimBtn.addEventListener('click', onClaimClick);
    }

    // Hook return button click
    const returnBtn = document.getElementById('mark-returned-btn');
    if (returnBtn) {
      returnBtn.addEventListener('click', onReturnClick);
    }

    // Hook copy buttons
    document.querySelectorAll('.copy-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const text = btn.getAttribute('data-copy');
        navigator.clipboard.writeText(text).then(() => {
          const icon = btn.querySelector('i');
          if (icon) { icon.setAttribute('data-lucide', 'check'); refreshIcons(); }
          setTimeout(() => {
            if (icon) { icon.setAttribute('data-lucide', 'copy'); refreshIcons(); }
          }, 1500);
        }).catch(() => {
          // Fallback for environments without clipboard API
          const ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        });
      });
    });
  }

  // 4. MY POSTS SCREEN VIEW
  function renderMyPostsScreen(container, posts, onApprove, onReject, onDelete, onMarkReturned) {
    if (posts.length === 0) {
      container.innerHTML = `<h2 class="my-posts-title mb-4">My Posts</h2><div id="my-posts-empty"></div>`;
      const emptyContainer = document.getElementById('my-posts-empty');
      renderEmptyState(
        emptyContainer,
        'No items reported yet',
        'Looks like you haven\'t reported any lost or found items yet.'
      );
      return;
    }

    container.innerHTML = `
      <div class="my-posts-header">
        <h2 class="my-posts-title">My Posts</h2>
        <p class="form-description">Manage items you reported and review claiming requests.</p>
      </div>

      <div id="posts-list">
        ${posts.map(post => {
          const isReturned = post.status === 'Returned';
          const approvedClaim = post.claims.find(c => c.status === 'Approved');
          const hasClaims = post.claims.length > 0;
          const badgeClass = isReturned 
            ? 'badge-returned' 
            : post.type === 'Lost' ? 'badge-lost' : 'badge-found';

          return `
            <div class="my-post-card-container">
              <div class="my-post-main">
                ${post.image_url ? `
                  <img src="${post.image_url}" alt="${escapeHtml(post.title)}" class="my-post-image">
                ` : `
                  <div class="my-post-image" style="display:flex; align-items:center; justify-content:center; background:#f1f5f9; color:#94a3b8;">
                    <i data-lucide="image"></i>
                  </div>
                `}
                
                <div class="my-post-info">
                  <div class="my-post-meta">
                    <span class="card-badge ${badgeClass}" style="position:static; padding:1px 6px; font-size:10px;">${isReturned ? 'Returned' : post.type}</span>
                    <span style="font-size:12px; color:var(--text-light);">${escapeHtml(post.category)}</span>
                  </div>
                  <h3 class="my-post-title">${escapeHtml(post.title)}</h3>
                  <div class="my-post-details">
                    <span><i data-lucide="map-pin" style="width:12px; height:12px; vertical-align:text-bottom;"></i> ${escapeHtml(post.location)}</span>
                    <span><i data-lucide="calendar" style="width:12px; height:12px; vertical-align:text-bottom;"></i> ${formatDate(post.created_at)}</span>
                  </div>
                </div>

                <div class="my-post-actions">
                  <div class="post-action-buttons">
                    <a href="#report?edit=${post.id}" class="icon-btn" title="Edit item"><i data-lucide="edit"></i></a>
                    <button class="icon-btn icon-btn-danger delete-post-btn" data-id="${post.id}" title="Delete item"><i data-lucide="trash-2"></i></button>
                  </div>
                  ${!isReturned ? `
                    <button class="btn btn-secondary btn-sm mark-returned-btn" data-id="${post.id}">
                      Mark as Returned
                    </button>
                  ` : `
                    <span class="status-badge-inline" style="background-color: var(--success-light); color: var(--success);">Returned</span>
                  `}
                </div>
              </div>

              <!-- Claims Sub-list inside each Post Card -->
              ${hasClaims ? `
                <div class="my-post-claims">
                  <h4 class="my-post-claims-title">Claim Requests (${post.claims.length})</h4>
                  <div class="claims-subgrid">
                    ${post.claims.map(claim => {
                      const isClaimApproved = claim.status === 'Approved';
                      const isClaimPending = claim.status === 'Pending';
                      
                      return `
                        <div class="claim-card">
                          <div class="claim-header">
                            <div class="claimant-profile">
                              <img src="${claim.claimant.avatar_url}" alt="${escapeHtml(claim.claimant.name)}" class="claimant-avatar">
                              <div class="claimant-meta">
                                <span class="claimant-name">${escapeHtml(claim.claimant.name)}</span>
                                <span class="claimant-email">${isClaimApproved ? escapeHtml(claim.claimant.email) : 'Email hidden'}</span>
                              </div>
                            </div>
                            <span class="claim-date">${formatDate(claim.created_at)}</span>
                          </div>
                          
                          <p class="claim-body">"${escapeHtml(claim.message)}"</p>
                          
                          <div class="claim-actions">
                            ${isClaimPending && !isReturned && !approvedClaim ? `
                              <button class="btn btn-secondary btn-sm claim-reject-btn" data-id="${claim.id}">Reject</button>
                              <button class="btn btn-primary btn-sm claim-approve-btn" data-id="${claim.id}">Approve</button>
                            ` : isClaimApproved ? `
                              <div style="display:flex; flex-direction:column; width:100%; gap:8px;">
                                <span class="status-badge-inline" style="background-color: var(--success-light); color: var(--success); align-self:flex-start;">✅ Approved</span>
                                <div class="contact-reveal-box" style="margin-top:0; padding:12px; font-size:13px;">
                                  <div style="display:flex; align-items:center; gap:6px; margin-bottom:8px; font-weight:600; color:var(--success);">
                                    <i data-lucide="unlock" style="width:14px; height:14px;"></i> Contact Details Unlocked
                                  </div>
                                  <div style="display:flex; flex-direction:column; gap:4px;">
                                    <div><span style="color:var(--text-muted); font-size:12px;">Name:</span> <strong>${escapeHtml(claim.claimant.name)}</strong></div>
                                    <div><span style="color:var(--text-muted); font-size:12px;">Email:</span> <a href="mailto:${escapeHtml(claim.claimant.email)}" style="color:var(--primary);">${escapeHtml(claim.claimant.email)}</a></div>
                                    <div><span style="color:var(--text-muted); font-size:12px;">Phone:</span> ${claim.claimant.phone ? `<a href="tel:${escapeHtml(claim.claimant.phone)}" style="color:var(--primary);">${escapeHtml(claim.claimant.phone)}</a>` : '<span style="color:var(--text-muted);">Not provided</span>'}</div>
                                  </div>
                                </div>
                              </div>
                            ` : `
                              <span class="status-badge-inline" style="background-color: var(--bg-subtle); color: var(--text-light);">${claim.status}</span>
                            `}
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              ` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;

    refreshIcons();

    // Hook claim approves
    document.querySelectorAll('.claim-approve-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = btn.getAttribute('data-id');
        onApprove(id);
      });
    });

    // Hook claim rejects
    document.querySelectorAll('.claim-reject-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = btn.getAttribute('data-id');
        onReject(id);
      });
    });

    // Hook post deletes
    document.querySelectorAll('.delete-post-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = btn.getAttribute('data-id');
        onDelete(id);
      });
    });

    // Hook mark returned
    document.querySelectorAll('.mark-returned-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = btn.getAttribute('data-id');
        onMarkReturned(id);
      });
    });
  }

  // 5. PROFILE SCREEN VIEW
  function renderProfileScreen(container, profile, onLogout, onSaveProfile) {
    container.innerHTML = `
      <div class="profile-card">
        <div class="profile-avatar-wrapper">
          <img src="${profile.avatar_url}" alt="${escapeHtml(profile.name)}" class="profile-avatar" id="profile-avatar-img">
        </div>
        
        <div id="profile-view-state">
          <h2 class="profile-name" id="profile-name-text">${escapeHtml(profile.name)}</h2>
          <p class="profile-email">${escapeHtml(profile.email)}</p>

          <div class="profile-stats">
            <div class="stat-item">
              <span class="stat-value">${profile.totalPosts}</span>
              <span class="stat-label">Total Posts</span>
            </div>
          </div>

          <div class="form-group" style="text-align: left;" id="profile-phone-display-group">
            <label>Phone Number</label>
            <input type="text" class="form-input read-only-input" readonly value="${escapeHtml(profile.phone) || 'Not provided'}">
          </div>

          <div style="display:flex; gap:12px; margin-top:24px;">
            <button class="btn btn-secondary btn-block" id="logout-btn"><i data-lucide="log-out"></i> Log Out</button>
            <button class="btn btn-primary btn-block" id="edit-profile-btn"><i data-lucide="edit"></i> Edit Profile</button>
          </div>
        </div>

        <form id="profile-edit-form" class="hidden" style="text-align: left;">
          <div class="form-group">
            <label for="edit-name">Display Name</label>
            <input type="text" id="edit-name" class="form-input" required value="${escapeHtml(profile.name)}">
          </div>
          <div class="form-group">
            <label for="edit-phone">Phone Number (Optional)</label>
            <input type="text" id="edit-phone" class="form-input" placeholder="e.g. +1 555-0199" value="${escapeHtml(profile.phone)}">
          </div>
          <div class="form-group">
            <label for="edit-avatar">Avatar URL</label>
            <input type="url" id="edit-avatar" class="form-input" placeholder="Custom URL or empty for default" value="${escapeHtml(profile.avatar_url)}">
          </div>

          <div style="display:flex; gap:12px; margin-top:24px;">
            <button type="button" class="btn btn-secondary btn-block" id="cancel-edit-btn">Cancel</button>
            <button type="submit" class="btn btn-primary btn-block" id="save-profile-btn">Save Changes</button>
          </div>
        </form>
      </div>
    `;

    refreshIcons();

    // Hook Logout
    document.getElementById('logout-btn').addEventListener('click', onLogout);

    // Edit switch buttons
    const editBtn = document.getElementById('edit-profile-btn');
    const cancelBtn = document.getElementById('cancel-edit-btn');
    const viewState = document.getElementById('profile-view-state');
    const editForm = document.getElementById('profile-edit-form');

    editBtn.addEventListener('click', () => {
      viewState.classList.add('hidden');
      editForm.classList.remove('hidden');
    });

    cancelBtn.addEventListener('click', () => {
      editForm.classList.add('hidden');
      viewState.classList.remove('hidden');
    });

    editForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const updatedData = {
        name: document.getElementById('edit-name').value,
        phone: document.getElementById('edit-phone').value,
        avatar_url: document.getElementById('edit-avatar').value
      };
      onSaveProfile(updatedData);
    });
  }

  // 5b. MY CLAIMS SCREEN
  function renderMyClaimsScreen(container, claims) {
    const statusColor = { Approved: 'var(--success)', Pending: 'var(--warning, #f59e0b)', Rejected: 'var(--error)' };
    const statusBg   = { Approved: 'var(--success-light)', Pending: '#fef3c7', Rejected: 'var(--error-light, #fee2e2)' };

    const cards = (claims || []).map(claim => {
      const item = claim.item || {};
      const poster = claim.poster || {};
      const isApproved = claim.status === 'Approved';
      const isRejected = claim.status === 'Rejected';
      const badgeClass = item.type === 'Lost' ? 'badge-lost' : 'badge-found';

      return `
        <div class="my-post-card-container" style="border-left: 4px solid ${statusColor[claim.status] || '#ccc'}; margin-bottom: 20px;">
          <div class="my-post-main">
            ${item.image_url ? `
              <img src="${item.image_url}" alt="${escapeHtml(item.title)}" class="my-post-image">
            ` : `
              <div class="my-post-image" style="display:flex; align-items:center; justify-content:center; background:#f1f5f9; color:#94a3b8;">
                <i data-lucide="image" style="width:24px; height:24px;"></i>
              </div>
            `}
            
            <div class="my-post-info" style="flex:1; min-width:0;">
              <div class="my-post-meta">
                <span class="card-badge ${badgeClass}" style="position:static; padding:1px 6px; font-size:10px;">${item.type || ''}</span>
                <span style="font-size:12px; color:var(--text-light);">${escapeHtml(item.category || '')}</span>
              </div>
              <h3 class="my-post-title" style="margin: 4px 0 6px 0;">
                <a href="#item/${item.id}" style="color:inherit; text-decoration:none; font-weight:600;">
                  ${escapeHtml(item.title || 'Unknown Item')}
                </a>
              </h3>
              <div class="my-post-details">
                <span style="margin-right:12px;"><i data-lucide="map-pin" style="width:12px; height:12px; vertical-align:text-bottom;"></i> ${escapeHtml(item.location || '')}</span>
                <span><i data-lucide="calendar" style="width:12px; height:12px; vertical-align:text-bottom;"></i> Claimed: ${formatDate(claim.created_at)}</span>
              </div>
              <p style="font-size:13px; color:var(--text-muted); margin-top:8px; font-style:italic; line-height: 1.4;">
                <span style="font-weight:600; font-style:normal; color:var(--text-main);">Your message:</span> "${escapeHtml(claim.message || '')}"
              </p>
            </div>

            <div class="my-post-actions" style="align-items: flex-end; min-width: 100px;">
              <span class="status-badge-inline" style="background:${statusBg[claim.status] || '#eee'}; color:${statusColor[claim.status] || '#555'}; white-space:nowrap; padding: 4px 10px; font-weight:600; border-radius:12px;">
                ${claim.status}
              </span>
            </div>
          </div>

          ${isApproved ? `
            <div class="contact-reveal-box" style="margin: 16px; margin-top: 0; padding: 14px; background: var(--success-light); border: 1px solid rgba(16, 185, 129, 0.2); border-radius: var(--radius-md);">
              <div style="display:flex; align-items:center; gap:6px; margin-bottom:12px; font-weight:600; color:var(--success); font-size:14px;">
                <i data-lucide="unlock" style="width:15px;height:15px;"></i> 
                Your claim was approved! Here are the poster's contact details:
              </div>
              
              <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:12px;">
                <div class="contact-side-card" style="background:rgba(255,255,255,0.6); padding:10px 12px; border-radius:6px; border:1px solid rgba(16,185,129,0.15);">
                  <div style="font-size:11px; color:var(--text-muted); margin-bottom:2px;">Poster Name</div>
                  <strong style="font-size:13px; color:var(--text);">${escapeHtml(poster.name || 'N/A')}</strong>
                </div>
                
                <div class="contact-side-card" style="background:rgba(255,255,255,0.6); padding:10px 12px; border-radius:6px; border:1px solid rgba(16,185,129,0.15); display:flex; align-items:center; justify-content:space-between; gap:6px;">
                  <div style="flex:1; min-width:0;">
                    <div style="font-size:11px; color:var(--text-muted); margin-bottom:2px;">Email</div>
                    ${poster.email ? `<a href="mailto:${escapeHtml(poster.email)}" class="contact-link" style="font-size:13px; font-weight:600; text-overflow:ellipsis; display:block; overflow:hidden; white-space:nowrap;">${escapeHtml(poster.email)}</a>` : '<span style="font-size:13px; color:var(--text-muted);">Not provided</span>'}
                  </div>
                  ${poster.email ? `
                    <button class="copy-btn" data-copy="${escapeHtml(poster.email)}" title="Copy email" style="margin-left:0; padding:2px 4px;">
                      <i data-lucide="copy" style="width:12px;height:12px;"></i>
                    </button>
                  ` : ''}
                </div>

                <div class="contact-side-card" style="background:rgba(255,255,255,0.6); padding:10px 12px; border-radius:6px; border:1px solid rgba(16,185,129,0.15); display:flex; align-items:center; justify-content:space-between; gap:6px;">
                  <div style="flex:1; min-width:0;">
                    <div style="font-size:11px; color:var(--text-muted); margin-bottom:2px;">Phone</div>
                    ${poster.phone ? `<a href="tel:${escapeHtml(poster.phone)}" class="contact-link" style="font-size:13px; font-weight:600;">${escapeHtml(poster.phone)}</a>` : '<span style="font-size:13px; color:var(--text-muted);">Not provided</span>'}
                  </div>
                  ${poster.phone ? `
                    <button class="copy-btn" data-copy="${escapeHtml(poster.phone)}" title="Copy phone" style="margin-left:0; padding:2px 4px;">
                      <i data-lucide="copy" style="width:12px;height:12px;"></i>
                    </button>
                  ` : ''}
                </div>
              </div>
            </div>
          ` : isRejected ? `
            <div style="margin:16px; margin-top:0; padding:10px 12px; background:var(--error-light, #fee2e2); border-radius:8px; font-size:13px; color:var(--error); border:1px solid rgba(239,68,68,0.15);">
              <i data-lucide="x-circle" style="width:13px;height:13px;vertical-align:middle; margin-right:4px;"></i>
              Your claim was not approved. You may try claiming again.
            </div>
          ` : `
            <div style="margin:16px; margin-top:0; padding:10px 12px; background:#fef3c7; border-radius:8px; font-size:13px; color:#92400e; border:1px solid rgba(245,158,11,0.15);">
              <i data-lucide="clock" style="width:13px;height:13px;vertical-align:middle; margin-right:4px;"></i>
              Waiting for the poster to review your claim request...
            </div>
          `}
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title">My Claims</h1>
        <p class="page-subtitle">Track the status of items you've claimed</p>
      </div>
      <div id="claims-list">
        ${claims && claims.length > 0 ? cards : `
          <div class="empty-state">
            <i data-lucide="inbox" class="empty-icon"></i>
            <h3>No claims yet</h3>
            <p>Browse items and click "I Think This Is Mine" to submit a claim.</p>
            <a href="#home" class="btn btn-primary" style="margin-top:12px;">Browse Items</a>
          </div>
        `}
      </div>
    `;

    refreshIcons();

    // Hook copy buttons in My Claims screen
    container.querySelectorAll('.copy-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const text = btn.getAttribute('data-copy');
        navigator.clipboard.writeText(text).then(() => {
          const icon = btn.querySelector('i');
          if (icon) { icon.setAttribute('data-lucide', 'check'); refreshIcons(); }
          setTimeout(() => {
            if (icon) { icon.setAttribute('data-lucide', 'copy'); refreshIcons(); }
          }, 1500);
        }).catch(() => {
          // Fallback
          const ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        });
      });
    });
  }

  // 6. AUTHENTICATION VIEW (LOG IN / SIGN UP / FORGOT PASSWORD)
  function renderAuthScreen(container, onLoginSubmit, onSignupSubmit, onForgotPassword) {
    container.innerHTML = `
      <div class="auth-container">
        <!-- Log In View -->
        <div id="login-form-view">
          <div class="auth-header">
            <h2 class="auth-title">Log In</h2>
            <p class="auth-subtitle">Access your account to report and claim items</p>
          </div>
          <form id="login-form">
            <div class="form-group">
              <label for="login-email">Email Address</label>
              <input type="email" id="login-email" class="form-input" required placeholder="name@domain.com">
            </div>
            <div class="form-group">
              <label for="login-password">Password</label>
              <input type="password" id="login-password" class="form-input" required placeholder="••••••••">
            </div>
            <button type="submit" class="btn btn-primary btn-block" style="margin-top: 16px;" id="login-submit-btn">
              Log In
            </button>
          </form>
          <p class="auth-switch" style="margin-top:10px;">
            <a href="#" class="auth-switch-link" id="switch-to-forgot" style="font-size:13px; color:var(--text-muted);">Forgot Password?</a>
          </p>
          <p class="auth-switch">
            Don't have an account? 
            <a href="#" class="auth-switch-link" id="switch-to-signup">Sign Up</a>
          </p>
        </div>

        <!-- Sign Up View -->
        <div id="signup-form-view" class="hidden">
          <div class="auth-header">
            <h2 class="auth-title">Create Account</h2>
            <p class="auth-subtitle">Register to begin posting lost and found updates</p>
          </div>
          <form id="signup-form">
            <div class="form-group">
              <label for="signup-name">Display Name</label>
              <input type="text" id="signup-name" class="form-input" required placeholder="e.g. John Doe">
            </div>
            <div class="form-group">
              <label for="signup-email">Email Address</label>
              <input type="email" id="signup-email" class="form-input" required placeholder="name@domain.com">
            </div>
            <div class="form-group">
              <label for="signup-phone">Phone Number (Optional)</label>
              <input type="text" id="signup-phone" class="form-input" placeholder="e.g. +1 555-0199">
            </div>
            <div class="form-group">
              <label for="signup-password">Password</label>
              <input type="password" id="signup-password" class="form-input" required placeholder="Min 6 characters">
            </div>
            <button type="submit" class="btn btn-primary btn-block" style="margin-top: 16px;" id="signup-submit-btn">
              Create Account
            </button>
          </form>
          <p class="auth-switch">
            Already have an account? 
            <a href="#" class="auth-switch-link" id="switch-to-login">Log In</a>
          </p>
        </div>

        <!-- Forgot Password View -->
        <div id="forgot-form-view" class="hidden">
          <div class="auth-header">
            <h2 class="auth-title">Reset Password</h2>
            <p class="auth-subtitle">Enter your email and we'll send you a reset link</p>
          </div>
          <form id="forgot-form">
            <div class="form-group">
              <label for="forgot-email">Email Address</label>
              <input type="email" id="forgot-email" class="form-input" required placeholder="name@domain.com">
            </div>
            <button type="submit" class="btn btn-primary btn-block" style="margin-top: 16px;" id="forgot-submit-btn">
              Send Reset Link
            </button>
          </form>
          <p class="auth-switch">
            <a href="#" class="auth-switch-link" id="switch-to-login-from-forgot">Back to Log In</a>
          </p>
        </div>
      </div>
    `;

    refreshIcons();

    // Hook View switching
    const loginView = document.getElementById('login-form-view');
    const signupView = document.getElementById('signup-form-view');
    const forgotView = document.getElementById('forgot-form-view');
    const toSignup = document.getElementById('switch-to-signup');
    const toLogin = document.getElementById('switch-to-login');
    const toForgot = document.getElementById('switch-to-forgot');
    const toLoginFromForgot = document.getElementById('switch-to-login-from-forgot');

    toSignup.addEventListener('click', (e) => {
      e.preventDefault();
      loginView.classList.add('hidden');
      signupView.classList.remove('hidden');
    });

    toLogin.addEventListener('click', (e) => {
      e.preventDefault();
      signupView.classList.add('hidden');
      loginView.classList.remove('hidden');
    });

    toForgot.addEventListener('click', (e) => {
      e.preventDefault();
      loginView.classList.add('hidden');
      forgotView.classList.remove('hidden');
    });

    toLoginFromForgot.addEventListener('click', (e) => {
      e.preventDefault();
      forgotView.classList.add('hidden');
      loginView.classList.remove('hidden');
    });

    // Hook forms submission
    document.getElementById('login-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email').value;
      const pass = document.getElementById('login-password').value;
      onLoginSubmit(email, pass);
    });

    document.getElementById('signup-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('signup-name').value;
      const email = document.getElementById('signup-email').value;
      const phone = document.getElementById('signup-phone').value;
      const pass = document.getElementById('signup-password').value;
      onSignupSubmit({ name, email, phone, password: pass });
    });

    document.getElementById('forgot-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('forgot-email').value;
      onForgotPassword(email);
    });
  }

  // 7. RESET PASSWORD VIEW
  function renderResetPasswordScreen(container, onResetSubmit) {
    container.innerHTML = `
      <div class="auth-container">
        <div class="auth-header">
          <h2 class="auth-title">Set New Password</h2>
          <p class="auth-subtitle">Enter your new password below</p>
        </div>
        <form id="reset-password-form">
          <div class="form-group">
            <label for="new-password">New Password</label>
            <input type="password" id="new-password" class="form-input" required placeholder="Min 6 characters">
          </div>
          <div class="form-group">
            <label for="confirm-password">Confirm Password</label>
            <input type="password" id="confirm-password" class="form-input" required placeholder="Re-enter your new password">
          </div>
          <button type="submit" class="btn btn-primary btn-block" style="margin-top: 16px;" id="reset-submit-btn">
            Update Password
          </button>
        </form>
      </div>
    `;

    refreshIcons();

    document.getElementById('reset-password-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const newPass = document.getElementById('new-password').value;
      const confirmPass = document.getElementById('confirm-password').value;
      if (newPass !== confirmPass) {
        UI.showToast('Passwords do not match.', 'error');
        return;
      }
      if (newPass.length < 6) {
        UI.showToast('Password must be at least 6 characters.', 'error');
        return;
      }
      onResetSubmit(newPass);
    });
  }

  // UTILITY HELPER FOR ESCAPING USER INJECTED STRINGS
  function escapeHtml(unsafe) {
    if (!unsafe) return '';
    return unsafe
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  return {
    showToast,
    renderSkeletonGrid,
    renderEmptyState,
    renderHomeScreen,
    renderReportScreen,
    renderItemDetailsScreen,
    renderMyPostsScreen,
    renderMyClaimsScreen,
    renderProfileScreen,
    renderAuthScreen,
    renderResetPasswordScreen,
    refreshIcons,
    escapeHtml
  };
})();
