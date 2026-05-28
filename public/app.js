const apiBase = '/api';
const authSection = document.getElementById('auth-section');
const dashboard = document.getElementById('dashboard');
const userNameEl = document.getElementById('user-name');
const postsList = document.getElementById('posts-list');
const loginButton = document.getElementById('login-button');
const registerButton = document.getElementById('register-button');
const logoutButton = document.getElementById('logout-button');
const showLogin = document.getElementById('show-login');
const showRegister = document.getElementById('show-register');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const loginMessage = document.getElementById('login-message');
const registerMessage = document.getElementById('register-message');
const postMessage = document.getElementById('post-message');
const postTitle = document.getElementById('post-title');
const postCoverImage = document.getElementById('post-cover-image');
const postCoverUpload = document.getElementById('post-cover-upload');
const postStatus = document.getElementById('post-status');
const postBody = document.getElementById('post-body');
const postTags = document.getElementById('post-tags');
const createPostButton = document.getElementById('create-post');
const refreshDrafts = document.getElementById('refresh-drafts');
const draftItems = document.getElementById('draft-items');
const searchInput = document.getElementById('search-input');
const paginationControls = document.getElementById('pagination-controls');
const profilePosts = document.getElementById('profile-posts');
const profileDrafts = document.getElementById('profile-drafts');
const profileComments = document.getElementById('profile-comments');
const modalOverlay = document.getElementById('modal-overlay');
const modalClose = document.getElementById('modal-close');
const modalSave = document.getElementById('modal-save');
const modalTitle = document.getElementById('modal-title');
const modalPostTitle = document.getElementById('modal-post-title');
const modalPostCoverImage = document.getElementById('modal-post-cover-image');
const modalPostCoverUpload = document.getElementById('modal-post-cover-upload');
const modalPostStatus = document.getElementById('modal-post-status');
const modalPostTags = document.getElementById('modal-post-tags');
const modalPostBody = document.getElementById('modal-post-body');
const modalCoverPreview = document.getElementById('modal-cover-preview');
const modalMessage = document.getElementById('modal-message');
const themeToggle = document.getElementById('theme-toggle');
const viewModalOverlay = document.getElementById('view-modal-overlay');
const viewModalClose = document.getElementById('view-modal-close');
const viewPostTitle = document.getElementById('view-post-title');
const viewPostMeta = document.getElementById('view-post-meta');
const viewTagList = document.getElementById('view-tag-list');
const viewPostBody = document.getElementById('view-post-body');
const viewCommentList = document.getElementById('view-comment-list');
const viewCommentInput = document.getElementById('view-comment-input');
const viewCommentButton = document.getElementById('view-comment-button');
const viewCommentMessage = document.getElementById('view-comment-message');
const THEME_KEY = 'campus-journal-theme';

const state = {
  user: null,
  search: '',
  page: 1,
  limit: 6,
  selectedPost: null,
};

const postCoverBlobState = { url: null };
const modalCoverBlobState = { url: null };

const debounce = (fn, delay) => {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
};

function getToken() {
  return localStorage.getItem('blogsphere-token');
}

function setToken(token) {
  localStorage.setItem('blogsphere-token', token);
}

function clearToken() {
  localStorage.removeItem('blogsphere-token');
}

function getAuthHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function uploadCoverImage(file) {
  const formData = new FormData();
  formData.append('coverImage', file);

  const response = await fetch(`${apiBase}/upload`, {
    method: 'POST',
    headers: getAuthHeaders(),
    body: formData,
  });

  if (!response.ok) {
    const payload = await response.json();
    throw new Error(payload.message || 'Cover upload failed');
  }

  return (await response.json()).url;
}

function showMessage(element, message, type = 'error') {
  element.textContent = message;
  element.style.color = type === 'error' ? 'var(--danger)' : 'var(--success)';
  if (!message) return;
  setTimeout(() => {
    if (element.textContent === message) element.textContent = '';
  }, 4500);
}

function revokeBlobUrl(blobState) {
  if (blobState.url) {
    URL.revokeObjectURL(blobState.url);
    blobState.url = null;
  }
}

function updateCoverPreview(fileInput, urlInput, previewImage, blobState) {
  revokeBlobUrl(blobState);
  const file = fileInput.files[0];
  let source = '';

  if (file) {
    source = URL.createObjectURL(file);
    blobState.url = source;
  } else if (urlInput.value.trim()) {
    source = urlInput.value.trim();
  }

  if (source) {
    previewImage.src = source;
    previewImage.classList.remove('hidden');
  } else {
    previewImage.src = '';
    previewImage.classList.add('hidden');
  }
}

function clearCoverPreview(previewImage, blobState) {
  revokeBlobUrl(blobState);
  if (previewImage) {
    previewImage.src = '';
    previewImage.classList.add('hidden');
  }
}

function setButtonState(button, loading, label) {
  if (!button) return;
  button.disabled = loading;
  if (label) button.textContent = loading ? `${label}…` : label;
}

function getReadingStats(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return {
    words,
    minutes: Math.max(1, Math.ceil(words / 180)),
  };
}

function applyTheme(theme) {
  document.documentElement.classList.toggle('theme-light', theme === 'light');
  themeToggle.textContent = theme === 'light' ? 'Dark mode' : 'Light mode';
  localStorage.setItem(THEME_KEY, theme);
}

function initTheme() {
  const savedTheme = localStorage.getItem(THEME_KEY) || 'dark';
  applyTheme(savedTheme);
}

function toggleTheme() {
  const nextTheme = document.documentElement.classList.contains('theme-light') ? 'dark' : 'light';
  applyTheme(nextTheme);
}

function toggleAuthTab(showLoginTab) {
  loginForm.classList.toggle('active', showLoginTab);
  registerForm.classList.toggle('active', !showLoginTab);
  showLogin.classList.toggle('active', showLoginTab);
  showRegister.classList.toggle('active', !showLoginTab);
}

showLogin.addEventListener('click', () => toggleAuthTab(true));
showRegister.addEventListener('click', () => toggleAuthTab(false));

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    throw new Error(data.message || 'Request failed');
  }
  return data;
}

function formatDate(dateString) {
  return new Date(dateString).toLocaleString([], {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function renderMarkdown(markdown) {
  const source = String(markdown || '').replace(/\r/g, '');
  if (!source.trim()) {
    return '<p class="muted">Live markdown preview will appear here.</p>';
  }

  const lines = source.split('\n');
  let html = '';
  let inList = false;
  let inOrderedList = false;

  const closeList = () => {
    if (inList) {
      html += '</ul>';
      inList = false;
    }
    if (inOrderedList) {
      html += '</ol>';
      inOrderedList = false;
    }
  };

  const renderInline = (text) => text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[(.+?)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

  lines.forEach((line) => {
    const escaped = escapeHtml(line);
    if (/^\s*#{1,6}\s+/.test(escaped)) {
      closeList();
      const level = Math.min(6, (escaped.match(/^\s*(#{1,6})\s+/) || [])[1].length);
      const content = escaped.replace(/^\s*#{1,6}\s+/, '');
      html += `<h${level}>${renderInline(content)}</h${level}>`;
      return;
    }

    if (/^\s*>\s+/.test(escaped)) {
      closeList();
      const content = escaped.replace(/^\s*>\s+/, '');
      html += `<blockquote>${renderInline(content)}</blockquote>`;
      return;
    }

    if (/^\s*\d+\.\s+/.test(escaped)) {
      if (!inOrderedList) {
        closeList();
        html += '<ol>';
        inOrderedList = true;
      }
      html += `<li>${renderInline(escaped.replace(/^\s*\d+\.\s+/, ''))}</li>`;
      return;
    }

    if (/^\s*[-*+]\s+/.test(escaped)) {
      if (!inList) {
        closeList();
        html += '<ul>';
        inList = true;
      }
      html += `<li>${renderInline(escaped.replace(/^\s*[-*+]\s+/, ''))}</li>`;
      return;
    }

    if (/^\s*([-*_]){3,}\s*$/.test(escaped)) {
      closeList();
      html += '<hr />';
      return;
    }

    closeList();

    if (/^\s*$/.test(escaped)) {
      html += '<p></p>';
    } else {
      html += `<p>${renderInline(escaped)}</p>`;
    }
  });

  closeList();
  return html;
}

function updatePostPreview() {
  const preview = document.getElementById('post-preview');
  if (!preview) return;
  preview.innerHTML = renderMarkdown(postBody.value);
}

function updateModalPreview() {
  const preview = document.getElementById('modal-preview');
  if (!preview) return;
  preview.innerHTML = renderMarkdown(modalPostBody.value);
}

function renderTagChips(posts) {
  const chips = document.getElementById('tag-filter-chips');
  if (!chips) return;
  const uniqueTags = new Set();
  posts.forEach((post) => {
    (post.tags || '').split(',').map((tag) => tag.trim()).filter(Boolean).forEach((tag) => uniqueTags.add(tag));
  });

  if (!uniqueTags.size) {
    chips.innerHTML = '';
    return;
  }

  const tags = [...uniqueTags].sort();
  const activeTag = state.search && tags.includes(state.search) ? state.search : null;

  chips.innerHTML = tags
    .map((tag) => `
      <button type="button" class="chip${tag === activeTag ? ' active' : ''}" data-tag="${escapeHtml(tag)}">
        ${escapeHtml(tag)}
      </button>`)
    .join('');

  if (activeTag) {
    chips.insertAdjacentHTML('beforeend', '<button type="button" class="chip clear-chip" data-clear="true">Clear filter</button>');
  }

  chips.querySelectorAll('.chip').forEach((button) => {
    button.addEventListener('click', () => {
      if (button.dataset.clear) {
        state.search = '';
        searchInput.value = '';
      } else {
        const tag = button.dataset.tag;
        state.search = tag;
        searchInput.value = tag;
      }
      loadPosts(1);
    });
  });
}

async function loadProfile() {
  try {
    const profile = await fetchJson(`${apiBase}/me`, { headers: getAuthHeaders() });
    state.user = profile;
    userNameEl.textContent = profile.name;
    profilePosts.textContent = profile.stats.posts;
    profileDrafts.textContent = profile.stats.drafts || 0;
    profileComments.textContent = profile.stats.comments;
  } catch (error) {
    clearToken();
    initializeApp();
  }
}

async function loadPosts(page = 1) {
  postsList.innerHTML = '<p>Loading posts...</p>';
  try {
    const query = new URLSearchParams({
      page,
      limit: state.limit,
      search: state.search,
    });
    const data = await fetchJson(`${apiBase}/posts?${query}`);
    state.page = data.meta.page;

    if (!data.items.length) {
      postsList.innerHTML = '<p class="message">No posts found. Start by publishing your first article.</p>';
      paginationControls.innerHTML = '';
      return;
    }

    postsList.innerHTML = data.items.map(renderPost).join('');
    attachPostEvents();
    renderTagChips(data.items);
    renderPagination(data.meta);
  } catch (error) {
    postsList.innerHTML = `<p class="message">${escapeHtml(error.message)}</p>`;
  }
}

function renderDrafts(items) {
  if (!draftItems) return;
  if (!items.length) {
    draftItems.innerHTML = '<p class="muted">No drafts yet. Save a post as a draft to keep working on it.</p>';
    return;
  }

  draftItems.innerHTML = items.map((draft) => `
    <div class="draft-item">
      <h3>${escapeHtml(draft.title)}</h3>
      <p>${draft.tags ? escapeHtml(draft.tags) : 'No tags'} · ${formatDate(draft.updated_at)}</p>
      <div class="draft-actions">
        <button class="secondary" type="button" data-draft-action="edit" data-post-id="${draft.id}">Edit</button>
        <button class="secondary" type="button" data-draft-action="publish" data-post-id="${draft.id}">Publish</button>
      </div>
    </div>`).join('');

  draftItems.querySelectorAll('[data-draft-action]').forEach((button) => {
    button.addEventListener('click', async () => {
      const action = button.dataset.draftAction;
      const postId = Number(button.dataset.postId);
      if (action === 'edit') {
        openEditModal(postId);
      }
      if (action === 'publish') {
        const draft = state.drafts.find((item) => item.id === postId);
        if (!draft) return;
        await saveDraftAsPublished(postId, draft);
      }
    });
  });
}

async function loadDrafts() {
  if (!state.user) return;
  try {
    const data = await fetchJson(`${apiBase}/posts/mine?page=1&limit=12`);
    state.drafts = data.items.filter((post) => post.status === 'draft');
    renderDrafts(state.drafts);
  } catch (error) {
    draftItems.innerHTML = `<p class="message">${escapeHtml(error.message)}</p>`;
  }
}

async function saveDraftAsPublished(postId, draft) {
  try {
    await fetchJson(`${apiBase}/posts/${postId}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        title: draft.title,
        body: draft.body,
        tags: draft.tags,
        cover_image: draft.cover_image,
        status: 'published',
      }),
    });
    showToast('Draft published successfully.', 'success');
    loadDrafts();
    loadPosts(state.page);
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function renderPost(post) {
  const createdAt = formatDate(post.created_at);
  const { words, minutes } = getReadingStats(post.body);
  const actions = `
    <div class="button-group">
      <button class="secondary" data-action="view" data-post-id="${post.id}">View</button>
      ${state.user && state.user.id === post.user_id ? `
        <button class="secondary" data-action="edit" data-post-id="${post.id}">Edit</button>
        <button class="secondary" data-action="delete" data-post-id="${post.id}">Delete</button>
      ` : ''}
    </div>
  `;

  const tagsMarkup = post.tags
    ? `<div class="tag-badges">${post.tags.split(',').map((tag) => `<span class="tag-badge">${escapeHtml(tag.trim())}</span>`).join('')}</div>`
    : '';

  const commentList = (post.comments || [])
    .map((comment) => `
      <div class="comment">
        <div class="comment-author">${escapeHtml(comment.author)}</div>
        <div class="comment-meta">${formatDate(comment.created_at)}</div>
        <div>${escapeHtml(comment.body)}</div>
      </div>
    `)
    .join('') || '<p class="small-text">No comments yet. Add one to start the discussion.</p>';

  const coverImageMarkup = post.cover_image
    ? `<img class="post-card-img" src="${escapeHtml(post.cover_image)}" alt="${escapeHtml(post.title)} cover image" />`
    : '';

  const statusLabel = post.status === 'draft'
    ? '<span class="status-pill draft">Draft</span>'
    : '';

  return `
    <article class="post-card card" data-post-id="${post.id}">
      ${coverImageMarkup}
      <div class="post-header">
        <div>
          <div>${statusLabel}</div>
          <h3 class="post-title">${escapeHtml(post.title)}</h3>
          <p class="post-meta">by ${escapeHtml(post.author)} · ${createdAt} · ${minutes} min read · ${words} words · ${post.comment_count || 0} comments</p>
          ${tagsMarkup}
        </div>
        ${actions}
      </div>
      <div class="post-body markdown-body">${renderMarkdown(post.body)}</div>
      <div class="comment-section">
        <div class="comment-list">${commentList}</div>
        <textarea class="comment-textarea" data-comment-input="${post.id}" placeholder="Write a comment..."></textarea>
        <button class="primary comment-button" data-comment-button="${post.id}">Post comment</button>
        <p class="message comment-message" data-comment-message="${post.id}"></p>
      </div>
    </article>`;
}

function attachPostEvents() {
  document.querySelectorAll('[data-comment-button]').forEach((button) => {
    button.addEventListener('click', async () => {
      const postId = button.dataset.commentButton;
      const textarea = document.querySelector(`[data-comment-input="${postId}"]`);
      const messageEl = document.querySelector(`[data-comment-message="${postId}"]`);
      const body = textarea.value.trim();
      if (!body) {
        showMessage(messageEl, 'Comment cannot be empty');
        return;
      }

      try {
        await fetchJson(`${apiBase}/posts/${postId}/comments`, {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({ body }),
        });
        textarea.value = '';
        loadPosts(state.page);
      } catch (error) {
        showMessage(messageEl, error.message);
      }
    });
  });

  document.querySelectorAll('[data-action]').forEach((button) => {
    button.addEventListener('click', async () => {
      const action = button.dataset.action;
      const postId = Number(button.dataset.postId);
      if (action === 'delete') {
        if (!confirm('Delete this post forever?')) return;
        await deletePost(postId);
        return;
      }
      if (action === 'edit') {
        openEditModal(postId);
        return;
      }
      if (action === 'view') {
        openViewModal(postId);
        return;
      }
    });
  });
}

async function openEditModal(postId) {
  try {
    const post = await fetchJson(`${apiBase}/posts/${postId}`);
    state.selectedPost = post;
    modalPostTitle.value = post.title;
    modalPostCoverImage.value = post.cover_image || '';
    modalPostCoverUpload.value = '';
    modalPostTags.value = post.tags || '';
    modalPostStatus.value = post.status || 'published';
    modalPostBody.value = post.body;
    modalTitle.textContent = 'Update blog entry';
    modalOverlay.classList.remove('hidden');
    updateModalPreview();
    updateCoverPreview(modalPostCoverUpload, modalPostCoverImage, modalCoverPreview, modalCoverBlobState);
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function openViewModal(postId) {
  try {
    const post = await fetchJson(`${apiBase}/posts/${postId}`, { headers: getAuthHeaders() });
    state.viewedPost = post;
    viewPostTitle.textContent = post.title;
    viewPostMeta.textContent = `by ${escapeHtml(post.author)} · ${formatDate(post.created_at)} · ${post.comment_count || 0} comments`;
    viewTagList.innerHTML = post.tags
      ? post.tags.split(',').map((tag) => `<span class="tag-badge">${escapeHtml(tag.trim())}</span>`).join('')
      : '';
    viewPostBody.innerHTML = `${post.cover_image ? `<img class="post-card-img" src="${escapeHtml(post.cover_image)}" alt="${escapeHtml(post.title)} cover image" />` : ''}${renderMarkdown(post.body)}`;
    viewCommentList.innerHTML = post.comments.length
      ? post.comments.map((comment) => `
          <div class="comment" data-comment-id="${comment.id}">
            <div class="comment-header">
              <div>
                <div class="comment-author">${escapeHtml(comment.author)}</div>
                <div class="comment-meta">${formatDate(comment.created_at)}</div>
              </div>
              ${state.user && state.user.id === comment.user_id ? `
                <div class="comment-action-group">
                  <button type="button" class="secondary" data-comment-action="edit" data-comment-id="${comment.id}">Edit</button>
                  <button type="button" class="secondary" data-comment-action="delete" data-comment-id="${comment.id}">Delete</button>
                </div>
              ` : ''}
            </div>
            <div class="comment-body">${escapeHtml(comment.body)}</div>
          </div>
        `).join('')
      : '<p class="small-text">No comments yet. Share your thoughts below.</p>';
    viewCommentInput.value = '';
    viewCommentMessage.textContent = '';
    viewModalOverlay.classList.remove('hidden');
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function closeEditModal() {
  modalOverlay.classList.add('hidden');
  modalMessage.textContent = '';
  state.selectedPost = null;
  clearCoverPreview(modalCoverPreview, modalCoverBlobState);
}

function closeViewModal() {
  viewModalOverlay.classList.add('hidden');
  viewCommentMessage.textContent = '';
  state.viewedPost = null;
}

async function submitViewComment() {
  const body = viewCommentInput.value.trim();
  if (!body) {
    showMessage(viewCommentMessage, 'Comment cannot be empty');
    return;
  }

  if (!state.viewedPost) {
    showMessage(viewCommentMessage, 'Unable to submit comment. Please try again.');
    return;
  }

  try {
    await fetchJson(`${apiBase}/posts/${state.viewedPost.id}/comments`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ body }),
    });
    viewCommentInput.value = '';
    openViewModal(state.viewedPost.id);
    loadPosts(state.page);
    showToast('Comment posted successfully.', 'success');
  } catch (error) {
    showMessage(viewCommentMessage, error.message);
  }
}

function closeViewModalOnBackdrop(event) {
  if (event.target === viewModalOverlay) {
    closeViewModal();
  }
}

viewCommentList.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-comment-action]');
  if (!button) return;

  const action = button.dataset.commentAction;
  const commentId = Number(button.dataset.commentId);
  const commentEl = button.closest('.comment');
  if (!action || !commentId || !commentEl || !state.user) return;

  const bodyEl = commentEl.querySelector('.comment-body');
  if (!bodyEl) return;

  if (action === 'delete') {
    if (!confirm('Remove this comment?')) {
      return;
    }

    try {
      await fetchJson(`${apiBase}/comments/${commentId}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      showToast('Comment deleted.', 'success');
      if (state.viewedPost) {
        await openViewModal(state.viewedPost.id);
      }
      loadPosts(state.page);
    } catch (error) {
      showMessage(viewCommentMessage, error.message);
    }
    return;
  }

  if (action === 'edit') {
    if (commentEl.dataset.editing === 'true') return;
    commentEl.dataset.editing = 'true';
    commentEl.dataset.originalBody = bodyEl.textContent;
    const originalText = bodyEl.textContent;
    bodyEl.innerHTML = `
      <textarea class="comment-edit-area">${escapeHtml(originalText)}</textarea>
      <div class="comment-edit-actions">
        <button type="button" class="secondary" data-comment-action="save" data-comment-id="${commentId}">Save</button>
        <button type="button" class="secondary" data-comment-action="cancel" data-comment-id="${commentId}">Cancel</button>
      </div>
    `;
    return;
  }

  if (action === 'cancel') {
    const original = commentEl.dataset.originalBody || '';
    bodyEl.textContent = original;
    delete commentEl.dataset.editing;
    delete commentEl.dataset.originalBody;
    return;
  }

  if (action === 'save') {
    const textarea = bodyEl.querySelector('.comment-edit-area');
    if (!textarea) return;
    const updatedBody = textarea.value.trim();
    if (!updatedBody) {
      showMessage(viewCommentMessage, 'Comment cannot be empty.');
      return;
    }

    try {
      await fetchJson(`${apiBase}/comments/${commentId}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ body: updatedBody }),
      });
      showToast('Comment updated.', 'success');
      if (state.viewedPost) {
        await openViewModal(state.viewedPost.id);
      }
      loadPosts(state.page);
    } catch (error) {
      showMessage(viewCommentMessage, error.message);
    }
  }
});

async function login() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  setButtonState(loginButton, true, 'Login');
  try {
    const data = await fetchJson(`${apiBase}/login`, {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(data.token);
    initializeApp();
  } catch (error) {
    showMessage(loginMessage, error.message);
  } finally {
    setButtonState(loginButton, false, 'Login');
  }
}

async function register() {
  const name = document.getElementById('register-name').value.trim();
  const email = document.getElementById('register-email').value.trim();
  const password = document.getElementById('register-password').value;
  setButtonState(registerButton, true, 'Register');
  try {
    const data = await fetchJson(`${apiBase}/register`, {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    setToken(data.token);
    initializeApp();
  } catch (error) {
    showMessage(registerMessage, error.message);
  } finally {
    setButtonState(registerButton, false, 'Register');
  }
}

async function createPost() {
  const title = postTitle.value.trim();
  const body = postBody.value.trim();
  const tags = postTags.value.trim();
  const cover_image = postCoverImage.value.trim();
  const uploadFile = postCoverUpload.files[0];
  const status = postStatus.value;
  if (!title || !body) {
    showMessage(postMessage, 'Please enter both an article title and body before publishing.');
    return;
  }

  try {
    setButtonState(createPostButton, true, status === 'draft' ? 'Saving draft' : 'Publishing');
    const fileUrl = uploadFile ? await uploadCoverImage(uploadFile) : cover_image;
    await fetchJson(`${apiBase}/posts`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ title, body, tags, cover_image: fileUrl, status }),
    });
    postTitle.value = '';
    postCoverImage.value = '';
    postCoverUpload.value = '';
    postStatus.value = 'published';
    postBody.value = '';
    postTags.value = '';
    updatePostPreview();
    clearCoverPreview(postCoverPreview, postCoverBlobState);
    const message = status === 'draft' ? 'Draft saved successfully' : 'Post published successfully';
    showMessage(postMessage, message, 'success');
    loadPosts(1);
    await loadProfile();
    loadDrafts();
  } catch (error) {
    showMessage(postMessage, error.message);
  } finally {
    setButtonState(createPostButton, false, 'Save post');
  }
}

async function savePostChanges() {
  if (!state.selectedPost) return;
  const title = modalPostTitle.value.trim();
  const cover_image = modalPostCoverImage.value.trim();
  const uploadFile = modalPostCoverUpload.files[0];
  const tags = modalPostTags.value.trim();
  const status = modalPostStatus.value;
  const body = modalPostBody.value.trim();
  if (!title || !body) {
    showMessage(modalMessage, 'Title and body are required');
    return;
  }

  try {
    setButtonState(modalSave, true, 'Saving changes');
    const fileUrl = uploadFile ? await uploadCoverImage(uploadFile) : (cover_image || state.selectedPost.cover_image || '');
    await fetchJson(`${apiBase}/posts/${state.selectedPost.id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({ title, body, tags, cover_image: fileUrl, status }),
    });
    closeEditModal();
    loadPosts(state.page);
    loadDrafts();
    showToast('Post updated successfully.', 'success');
  } catch (error) {
    showMessage(modalMessage, error.message);
  } finally {
    setButtonState(modalSave, false, 'Save changes');
  }
}

function showToast(message, type = 'success') {
  const temp = document.createElement('div');
  temp.className = 'toast';
  temp.textContent = message;
  temp.style.position = 'fixed';
  temp.style.bottom = '22px';
  temp.style.right = '22px';
  temp.style.background = type === 'success' ? '#16a34a' : '#dc2626';
  temp.style.color = 'white';
  temp.style.padding = '14px 18px';
  temp.style.borderRadius = '16px';
  temp.style.boxShadow = '0 20px 60px rgba(16, 42, 67, 0.15)';
  document.body.appendChild(temp);
  setTimeout(() => temp.remove(), 3800);
}

async function deletePost(postId) {
  try {
    await fetchJson(`${apiBase}/posts/${postId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    showToast('Post deleted successfully.', 'success');
    loadPosts(state.page);
    await loadProfile();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function renderPagination(meta) {
  const totalPages = Math.max(1, Math.ceil(meta.total / meta.limit));
  paginationControls.innerHTML = `
    <button class="secondary" data-page="${meta.page - 1}" ${meta.page === 1 ? 'disabled' : ''}>Previous</button>
    <button class="secondary" data-page="${meta.page + 1}" ${meta.page === totalPages ? 'disabled' : ''}>Next</button>
    <span class="post-meta">Page ${meta.page} of ${totalPages}</span>
  `;

  paginationControls.querySelectorAll('button[data-page]').forEach((button) => {
    button.addEventListener('click', () => {
      const page = Number(button.dataset.page);
      if (page >= 1 && page <= totalPages) {
        loadPosts(page);
      }
    });
  });
}

function closeEditModalOnBackdrop(event) {
  if (event.target === modalOverlay) {
    closeEditModal();
  }
}

async function initializeApp() {
  const token = getToken();
  if (!token) {
    authSection.classList.remove('hidden');
    dashboard.classList.add('hidden');
    return;
  }

  try {
    await loadProfile();
    authSection.classList.add('hidden');
    dashboard.classList.remove('hidden');
    loadPosts(1);
    loadDrafts();
  } catch (error) {
    clearToken();
    authSection.classList.remove('hidden');
    dashboard.classList.add('hidden');
  }
}

loginButton.addEventListener('click', login);
registerButton.addEventListener('click', register);
logoutButton.addEventListener('click', async () => {
  try {
    await fetchJson(`${apiBase}/logout`, { method: 'POST' });
  } catch (e) {
    // ignore
  }
  clearToken();
  initializeApp();
});
createPostButton.addEventListener('click', createPost);
postBody.addEventListener('input', updatePostPreview);
modalPostBody.addEventListener('input', updateModalPreview);
modalClose.addEventListener('click', closeEditModal);
modalOverlay.addEventListener('click', closeEditModalOnBackdrop);
modalSave.addEventListener('click', savePostChanges);
postCoverUpload.addEventListener('change', () => updateCoverPreview(postCoverUpload, postCoverImage, postCoverPreview, postCoverBlobState));
postCoverImage.addEventListener('input', () => updateCoverPreview(postCoverUpload, postCoverImage, postCoverPreview, postCoverBlobState));
modalPostCoverUpload.addEventListener('change', () => updateCoverPreview(modalPostCoverUpload, modalPostCoverImage, modalCoverPreview, modalCoverBlobState));
modalPostCoverImage.addEventListener('input', () => updateCoverPreview(modalPostCoverUpload, modalPostCoverImage, modalCoverPreview, modalCoverBlobState));
viewModalClose.addEventListener('click', closeViewModal);
viewModalOverlay.addEventListener('click', closeViewModalOnBackdrop);
viewCommentButton.addEventListener('click', submitViewComment);
refreshDrafts.addEventListener('click', loadDrafts);
themeToggle.addEventListener('click', toggleTheme);
searchInput.addEventListener('input', debounce((event) => {
  state.search = event.target.value.trim();
  loadPosts(1);
}, 300));

initTheme();
initializeApp();
