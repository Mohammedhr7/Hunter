// Application State
const AppState = {
  currentUser: null,
  currentSection: 'upload',
  uploadedImage: null,
  analysisResults: null,
  archives: [],
  settings: {
    confidenceThreshold: 75,
    maxResults: 5,
    privacy: {
      socialSearch: true,
      emailDiscovery: true,
      archiveHistory: true
    }
  },
  serverUploadDone: false // prevents duplicate uploads
};

// Backend base URL (same origin by default)
const API_BASE = '';

// Mock Data
const MOCK_FEATURES = [
  {
    title: "AI-Powered Recognition",
    description: "Advanced facial recognition with 95% accuracy using cutting-edge machine learning algorithms",
    icon: "🤖"
  },
  {
    title: "Social Discovery",
    description: "Find Instagram, Facebook, LinkedIn profiles and contact information across platforms",
    icon: "🔍"
  },
  {
    title: "Secure Archive",
    description: "Encrypted storage with privacy controls and GDPR compliance for your analysis history",
    icon: "🔐"
  },
  {
    title: "Easy Upload",
    description: "Drag-and-drop interface with metadata tagging and batch processing capabilities",
    icon: "📤"
  }
];

const MOCK_PROFILES = [
  {
    instagram: "@alex_johnson_2024",
    facebook: "Alex Johnson",
    email: "alex.johnson@email.com",
    linkedin: "Alex Johnson - Software Engineer",
    confidence: 92
  },
  {
    instagram: "@sarah_marketing",
    facebook: "Sarah Chen",
    email: "sarah.chen@company.com",
    linkedin: "Sarah Chen - Marketing Manager",
    confidence: 87
  },
  {
    instagram: "@mike_designer",
    facebook: "Michael Rodriguez",
    email: "mike.rodriguez@studio.com",
    linkedin: "Michael Rodriguez - UX Designer",
    confidence: 94
  },
  {
    instagram: "@jenny_dev",
    facebook: "Jennifer Walsh",
    email: "j.walsh@techcorp.com",
    linkedin: "Jennifer Walsh - Full Stack Developer",
    confidence: 89
  }
];

const SOCIAL_PLATFORMS = {
  instagram: { icon: "📷", color: "#E4405F" },
  facebook: { icon: "👥", color: "#1877F2" },
  twitter: { icon: "🐦", color: "#1DA1F2" },
  linkedin: { icon: "💼", color: "#0A66C2" },
  email: { icon: "✉️", color: "#6B7280" }
};

// Utility Functions
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function formatDate(date) {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  }).format(date);
}

function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Storage Functions
function saveToStorage(key, data) {
  try {
    const storageData = JSON.stringify(data);
    // Using in-memory storage since localStorage is not available
    window.appStorage = window.appStorage || {};
    window.appStorage[key] = storageData;
  } catch (error) {
    console.error('Storage save error:', error);
  }
}

function loadFromStorage(key) {
  try {
    const storageData = window.appStorage && window.appStorage[key];
    return storageData ? JSON.parse(storageData) : null;
  } catch (error) {
    console.error('Storage load error:', error);
    return null;
  }
}

// Toast Notifications
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  const icon = {
    success: '✅',
    error: '❌',
    info: 'ℹ️',
    warning: '⚠️'
  }[type] || 'ℹ️';
  
  toast.innerHTML = `
    <span class="toast-icon">${icon}</span>
    <span class="toast-message">${message}</span>
    <button class="toast-close" onclick="this.parentElement.remove()">&times;</button>
  `;
  
  container.appendChild(toast);
  
  setTimeout(() => {
    if (toast.parentElement) {
      toast.remove();
    }
  }, 5000);
}

// Page Navigation Functions
function showLanding() {
  document.querySelectorAll('.page').forEach(page => {
    page.classList.remove('active');
  });
  document.getElementById('landing-page').classList.add('active');
}

function showSignUp() {
  document.querySelectorAll('.page').forEach(page => {
    page.classList.remove('active');
  });
  document.getElementById('signup-page').classList.add('active');
}

function showSignIn() {
  document.querySelectorAll('.page').forEach(page => {
    page.classList.remove('active');
  });
  document.getElementById('signin-page').classList.add('active');
}

function showDashboard() {
  document.querySelectorAll('.page').forEach(page => {
    page.classList.remove('active');
  });
  document.getElementById('dashboard').classList.add('active');
  updateUserProfile();
  loadArchive();
  loadSettings();
}

function showDemo() {
  showToast('Demo feature coming soon!', 'info');
}

// Section Navigation
function showSection(sectionName) {
  AppState.currentSection = sectionName;
  
  // Update nav items
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.remove('active');
  });
  
  const activeNavItem = document.querySelector(`[onclick="showSection('${sectionName}')"]`);
  if (activeNavItem) {
    activeNavItem.classList.add('active');
  }
  
  // Update sections
  document.querySelectorAll('.section').forEach(section => {
    section.classList.remove('active');
  });
  
  const targetSection = document.getElementById(`${sectionName}-section`);
  if (targetSection) {
    targetSection.classList.add('active');
  }
}

// Authentication Functions
function validateEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

function validatePassword(password) {
  return password.length >= 6;
}

function validateUsername(username) {
  return username.length >= 3 && /^[a-zA-Z0-9_]+$/.test(username);
}

function showFieldError(fieldId, message) {
  const errorElement = document.getElementById(fieldId + '-error');
  if (errorElement) {
    errorElement.textContent = message;
    errorElement.classList.add('show');
  }
}

function hideFieldError(fieldId) {
  const errorElement = document.getElementById(fieldId + '-error');
  if (errorElement) {
    errorElement.classList.remove('show');
  }
}

async function handleSignUp(event) {
  event.preventDefault();
  
  const email = document.getElementById('signup-email').value.trim();
  const username = document.getElementById('signup-username').value.trim();
  const firstName = document.getElementById('signup-firstname').value.trim();
  const lastName = document.getElementById('signup-lastname').value.trim();
  const password = document.getElementById('signup-password').value;
  const confirmPassword = document.getElementById('signup-confirm').value;
  
  // Clear previous errors
  ['signup-email', 'signup-username', 'signup-password', 'signup-confirm', 'signup-firstname', 'signup-lastname'].forEach(hideFieldError);
  
  let hasErrors = false;
  
  // Validate email
  if (!email) {
    showFieldError('signup-email', 'Email is required');
    hasErrors = true;
  } else if (!validateEmail(email)) {
    showFieldError('signup-email', 'Please enter a valid email address');
    hasErrors = true;
  }
  
  // Validate username
  if (!username) {
    showFieldError('signup-username', 'Username is required');
    hasErrors = true;
  } else if (!validateUsername(username)) {
    showFieldError('signup-username', 'Username must be at least 3 characters and contain only letters, numbers, and underscores');
    hasErrors = true;
  }

  if (!firstName) {
    showFieldError('signup-firstname', 'First name is required');
    hasErrors = true;
  }

  if (!lastName) {
    showFieldError('signup-lastname', 'Last name is required');
    hasErrors = true;
  }
  
  // Validate password
  if (!password) {
    showFieldError('signup-password', 'Password is required');
    hasErrors = true;
  } else if (!validatePassword(password)) {
    showFieldError('signup-password', 'Password must be at least 6 characters long');
    hasErrors = true;
  }
  
  // Validate confirm password
  if (!confirmPassword) {
    showFieldError('signup-confirm', 'Please confirm your password');
    hasErrors = true;
  } else if (password !== confirmPassword) {
    showFieldError('signup-confirm', 'Passwords do not match');
    hasErrors = true;
  }
  
  if (hasErrors) return;
  
  // Show loading state
  const submitBtn = document.querySelector('#signup-form button[type="submit"]');
  const btnText = document.getElementById('signup-btn-text');
  const spinner = document.getElementById('signup-spinner');
  
  btnText.classList.add('hidden');
  spinner.classList.remove('hidden');
  submitBtn.disabled = true;
  
  try {
    // Call backend signup (no DB, append to CSV)
    const resp = await fetch(`${API_BASE}/api/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, username, firstName, lastName })
    });
    const data = await resp.json();

    const newUser = {
      id: data.userId || generateId(),
      email,
      username,
      firstName,
      lastName,
      password,
      createdAt: new Date().toISOString()
    };
    
    // Save minimally client-side for session
    const existingUsers = loadFromStorage('users') || [];
    existingUsers.push(newUser);
    saveToStorage('users', existingUsers);
    
    AppState.currentUser = newUser;
    saveToStorage('currentUser', newUser);
    
    // Initialize user data
    saveToStorage(`archives_${newUser.id}`, []);
    saveToStorage(`settings_${newUser.id}`, AppState.settings);
    
    document.getElementById('signup-form').reset();
    showToast('Account created successfully! Welcome to FaceID Pro.', 'success');
    showDashboard();
  } catch (e) {
    console.error(e);
    showToast('Signup failed. Please try again.', 'error');
  } finally {
    btnText.classList.remove('hidden');
    spinner.classList.add('hidden');
    submitBtn.disabled = false;
  }
}

function handleSignIn(event) {
  event.preventDefault();
  
  const emailOrUsername = document.getElementById('signin-email').value.trim();
  const password = document.getElementById('signin-password').value;
  
  // Clear previous errors
  ['signin-email', 'signin-password'].forEach(hideFieldError);
  
  let hasErrors = false;
  
  if (!emailOrUsername) {
    showFieldError('signin-email', 'Email or username is required');
    hasErrors = true;
  }
  
  if (!password) {
    showFieldError('signin-password', 'Password is required');
    hasErrors = true;
  }
  
  if (hasErrors) return;
  
  // Show loading state
  const submitBtn = document.querySelector('#signin-form button[type="submit"]');
  const btnText = document.getElementById('signin-btn-text');
  const spinner = document.getElementById('signin-spinner');
  
  btnText.classList.add('hidden');
  spinner.classList.remove('hidden');
  submitBtn.disabled = true;
  
  setTimeout(() => {
    const users = loadFromStorage('users') || [];
    const user = users.find(u => 
      (u.email.toLowerCase() === emailOrUsername.toLowerCase() || 
       u.username.toLowerCase() === emailOrUsername.toLowerCase()) &&
      u.password === password
    );
    
    if (!user) {
      showFieldError('signin-password', 'Invalid email/username or password');
      btnText.classList.remove('hidden');
      spinner.classList.add('hidden');
      submitBtn.disabled = false;
      return;
    }
    
    AppState.currentUser = user;
    saveToStorage('currentUser', user);
    
    AppState.archives = loadFromStorage(`archives_${user.id}`) || [];
    AppState.settings = loadFromStorage(`settings_${user.id}`) || AppState.settings;
    
    document.getElementById('signin-form').reset();
    
    btnText.classList.remove('hidden');
    spinner.classList.add('hidden');
    submitBtn.disabled = false;
    
    showToast(`Welcome back, ${user.username}!`, 'success');
    showDashboard();
  }, 800);
}

function signOut() {
  AppState.currentUser = null;
  AppState.uploadedImage = null;
  AppState.analysisResults = null;
  AppState.serverUploadDone = false;
  saveToStorage('currentUser', null);
  showToast('Signed out successfully', 'info');
  showLanding();
}

function updateUserProfile() {
  if (!AppState.currentUser) return;
  
  document.getElementById('user-name').textContent = AppState.currentUser.username;
  document.getElementById('user-email').textContent = AppState.currentUser.email;
}

// Upload Functions
function initializeUpload() {
  const uploadZone = document.getElementById('upload-zone');
  const fileInput = document.getElementById('file-input');
  
  // File input change handler
  fileInput.addEventListener('change', handleFileSelect);
  
  // Drag and drop handlers (gated by disclaimer)
  uploadZone.addEventListener('click', () => chooseFile());
  uploadZone.addEventListener('dragover', function(event){
    if (!disclaimerAccepted) {
      event.preventDefault();
      uploadZone.classList.add('dragover');
      return;
    }
    handleDragOver(event);
  });
  uploadZone.addEventListener('dragleave', function(event){
    if (!disclaimerAccepted) {
      event.preventDefault();
      uploadZone.classList.remove('dragover');
      return;
    }
    handleDragLeave(event);
  });
  uploadZone.addEventListener('drop', function(event){
    if (!disclaimerAccepted) {
      event.preventDefault();
      showToast('Please agree to the disclaimer before uploading.', 'warning');
      return;
    }
    handleDrop(event);
  });
}

function chooseFile() {
  if (!disclaimerAccepted) {
    openDisclaimer();
    return;
  }
  document.getElementById('file-input').click();
}

function handleDragOver(event) {
  event.preventDefault();
  event.currentTarget.classList.add('dragover');
}

function handleDragLeave(event) {
  event.preventDefault();
  event.currentTarget.classList.remove('dragover');
}

function handleDrop(event) {
  event.preventDefault();
  event.currentTarget.classList.remove('dragover');
  
  const files = event.dataTransfer.files;
  if (files.length > 0 && files[0].type.startsWith('image/')) {
    handleImageFile(files[0]);
  } else {
    showToast('Please drop a valid image file', 'error');
  }
}

function handleFileSelect(event) {
  const file = event.target.files[0];
  if (file && file.type.startsWith('image/')) {
    handleImageFile(file);
  } else {
    showToast('Please select a valid image file', 'error');
  }
}

function handleImageFile(file) {
  const reader = new FileReader();
  
  reader.onload = function(e) {
    AppState.uploadedImage = {
      file: file,
      name: file.name,
      size: file.size,
      type: file.type,
      dataUrl: e.target.result,
      uploadedAt: new Date()
    };
    
    AppState.serverUploadDone = false;
    displayImagePreview();
    showToast('Image uploaded successfully', 'success');
  };
  
  reader.readAsDataURL(file);
}

function displayImagePreview() {
  if (!AppState.uploadedImage) return;
  
  const previewSection = document.getElementById('image-preview');
  const previewImage = document.getElementById('preview-image');
  const imageDetails = document.getElementById('image-details');
  const imageNameInput = document.getElementById('image-name');
  
  previewImage.src = AppState.uploadedImage.dataUrl;
  imageNameInput.value = AppState.uploadedImage.name.replace(/\.[^/.]+$/, '');
  
  imageDetails.innerHTML = `
    <div><strong>File:</strong> ${AppState.uploadedImage.name}</div>
    <div><strong>Size:</strong> ${formatFileSize(AppState.uploadedImage.size)}</div>
    <div><strong>Type:</strong> ${AppState.uploadedImage.type}</div>
    <div><strong>Uploaded:</strong> ${formatDate(AppState.uploadedImage.uploadedAt)}</div>
  `;
  
  previewSection.classList.remove('hidden');
  document.getElementById('upload-area').style.display = 'none';
}

async function uploadCurrentImageRecordToServer() {
  if (!AppState.currentUser || !AppState.analysisResults || !AppState.uploadedImage) return;
  if (AppState.serverUploadDone) return; // already uploaded
  try {
    const form = new FormData();
    form.append('userId', AppState.currentUser.id);
    form.append('email', AppState.currentUser.email);
    form.append('username', AppState.currentUser.username);
    form.append('firstName', AppState.currentUser.firstName || document.getElementById('profile-firstname')?.value || '');
    form.append('lastName', AppState.currentUser.lastName || document.getElementById('profile-lastname')?.value || '');
    form.append('imageName', AppState.analysisResults.imageName);
    form.append('location', AppState.analysisResults.location || '');
    form.append('description', AppState.analysisResults.description || '');
    form.append('file', AppState.uploadedImage.file, AppState.uploadedImage.file.name);

    await fetch(`${API_BASE}/api/upload`, { method: 'POST', body: form });
    AppState.serverUploadDone = true;
    showToast('Image written to server uploads and CSV', 'success');
  } catch (e) {
    console.error(e);
    showToast('Failed to write image to server. You can still save locally.', 'warning');
  }
}

// Analysis Functions
function analyzeImage() {
  if (!AppState.uploadedImage) {
    showToast('Please upload an image first', 'error');
    return;
  }
  
  const imageName = document.getElementById('image-name').value.trim();
  const location = document.getElementById('image-location').value.trim();
  const description = document.getElementById('image-description').value.trim();
  
  if (!imageName) {
    showToast('Please enter an image name', 'error');
    return;
  }
  
  // Show loading state
  const analyzeBtn = document.querySelector('button[onclick="analyzeImage()"]');
  const btnText = document.getElementById('analyze-btn-text');
  const spinner = document.getElementById('analyze-spinner');
  
  btnText.classList.add('hidden');
  spinner.classList.remove('hidden');
  analyzeBtn.disabled = true;
  
  // Simulate AI analysis
  setTimeout(async () => {
    const numberOfFaces = Math.floor(Math.random() * 4) + 1;
    const results = [];
    
    for (let i = 0; i < numberOfFaces; i++) {
      const profile = MOCK_PROFILES[Math.floor(Math.random() * MOCK_PROFILES.length)];
      results.push({
        faceNumber: i + 1,
        confidence: profile.confidence,
        boundingBox: {
          x: Math.random() * 0.5,
          y: Math.random() * 0.5,
          width: 0.2 + Math.random() * 0.3,
          height: 0.2 + Math.random() * 0.3
        },
        profiles: {
          instagram: profile.instagram,
          facebook: profile.facebook,
          email: profile.email,
          linkedin: profile.linkedin
        }
      });
    }
    
    AppState.analysisResults = {
      id: generateId(),
      imageName,
      location,
      description,
      analyzedAt: new Date(),
      facesDetected: numberOfFaces,
      results: results,
      image: AppState.uploadedImage
    };
    
    displayAnalysisResults();

    // Immediately upload file + metadata to server so image shows in uploads/
    await uploadCurrentImageRecordToServer();
    
    // Reset button state
    btnText.classList.remove('hidden');
    spinner.classList.add('hidden');
    analyzeBtn.disabled = false;
    
    showToast(`Analysis complete! Found ${numberOfFaces} face${numberOfFaces > 1 ? 's' : ''}`, 'success');
  }, 1200);
}

function displayAnalysisResults() {
  if (!AppState.analysisResults) return;
  
  const resultsSection = document.getElementById('analysis-results');
  const resultsContent = document.getElementById('results-content');
  
  const { facesDetected, results } = AppState.analysisResults;
  
  let html = `
    <div class="face-detection-summary">
      <div class="detection-stats">
        <div class="stat-item">
          <span class="stat-value">${facesDetected}</span>
          <div class="stat-label">Faces Detected</div>
        </div>
        <div class="stat-item">
          <span class="stat-value">${results.reduce((acc, r) => acc + Object.keys(r.profiles).length, 0)}</span>
          <div class="stat-label">Social Profiles</div>
        </div>
        <div class="stat-item">
          <span class="stat-value">${Math.round(results.reduce((acc, r) => acc + r.confidence, 0) / results.length)}%</span>
          <div class="stat-label">Avg Confidence</div>
        </div>
      </div>
    </div>
    
    <div class="results-grid">
  `;
  
  results.forEach(result => {
    html += `
      <div class="face-result">
        <div class="face-header">
          <div class="face-number">${result.faceNumber}</div>
          <div class="confidence-score">${result.confidence}% confidence</div>
        </div>
        <div class="social-profiles">
    `;
    
    Object.entries(result.profiles).forEach(([platform, profile]) => {
      const platformInfo = SOCIAL_PLATFORMS[platform] || { icon: '🔗', color: '#6B7280' };
      html += `
        <div class="profile-item">
          <span class="platform-icon">${platformInfo.icon}</span>
          <a href="#" class="profile-link">${profile}</a>
        </div>
      `;
    });
    
    html += `
        </div>
      </div>
    `;
  });
  
  html += '</div>';
  
  resultsContent.innerHTML = html;
  resultsSection.classList.remove('hidden');
}

// Archive Functions
async function saveToArchive() {
  if (!AppState.analysisResults || !AppState.currentUser) {
    showToast('No analysis results to save', 'error');
    return;
  }
  
  const archiveItem = {
    ...AppState.analysisResults,
    userId: AppState.currentUser.id,
    savedAt: new Date()
  };
  
  AppState.archives.push(archiveItem);
  saveToStorage(`archives_${AppState.currentUser.id}`, AppState.archives);

  // If it wasn't uploaded during analyze (fallback), try now
  if (!AppState.serverUploadDone) {
    await uploadCurrentImageRecordToServer();
  }
  
  showToast('Analysis saved to archive successfully', 'success');
  
  // Reset upload state
  resetUploadState();
}

function resetUploadState() {
  AppState.uploadedImage = null;
  AppState.analysisResults = null;
  AppState.serverUploadDone = false;
  
  document.getElementById('image-preview').classList.add('hidden');
  document.getElementById('analysis-results').classList.add('hidden');
  document.getElementById('upload-area').style.display = 'block';
  document.getElementById('file-input').value = '';
  document.getElementById('metadata-form').reset();
}

function loadArchive() {
  if (!AppState.currentUser) return;
  
  AppState.archives = loadFromStorage(`archives_${AppState.currentUser.id}`) || [];
  displayArchive();
}

function displayArchive() {
  const archiveGrid = document.getElementById('archive-grid');
  const emptyState = document.getElementById('archive-empty');
  
  if (AppState.archives.length === 0) {
    archiveGrid.style.display = 'none';
    emptyState.classList.remove('hidden');
    return;
  }
  
  archiveGrid.style.display = 'grid';
  emptyState.classList.add('hidden');
  
  archiveGrid.innerHTML = AppState.archives.map(item => `
    <div class="archive-card" onclick="viewArchiveItem('${item.id}')">
      <div class="archive-thumbnail">🖼️</div>
      <div class="archive-content">
        <div class="archive-title">${item.imageName}</div>
        <div class="archive-meta">
          ${item.location ? `📍 ${item.location} • ` : ''}${formatDate(new Date(item.analyzedAt))}
        </div>
        <div class="archive-stats">
          <span>👥 ${item.facesDetected} faces</span>
          <span>🔗 ${item.results.reduce((acc, r) => acc + Object.keys(r.profiles).length, 0)} profiles</span>
        </div>
        <div class="archive-actions">
          <button class="icon-btn" onclick="event.stopPropagation(); viewArchiveItem('${item.id}')" title="View Details">👁️</button>
          <button class="icon-btn danger" onclick="event.stopPropagation(); deleteArchiveItem('${item.id}')" title="Delete">🗑️</button>
        </div>
      </div>
    </div>
  `).join('');
}

function searchArchive() {
  const searchTerm = document.getElementById('archive-search').value.toLowerCase().trim();
  
  if (!searchTerm) {
    displayArchive();
    return;
  }
  
  const filteredArchives = AppState.archives.filter(item => 
    item.imageName.toLowerCase().includes(searchTerm) ||
    (item.location && item.location.toLowerCase().includes(searchTerm)) ||
    formatDate(new Date(item.analyzedAt)).toLowerCase().includes(searchTerm)
  );
  
  const archiveGrid = document.getElementById('archive-grid');
  const emptyState = document.getElementById('archive-empty');
  
  if (filteredArchives.length === 0) {
    archiveGrid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1;">
        <div class="empty-icon">🔍</div>
        <h3>No Results Found</h3>
        <p>No archives match your search criteria</p>
        <button class="btn btn--outline" onclick="document.getElementById('archive-search').value=''; searchArchive();">Clear Search</button>
      </div>
    `;
    return;
  }
  
  archiveGrid.innerHTML = filteredArchives.map(item => `
    <div class="archive-card" onclick="viewArchiveItem('${item.id}')">
      <div class="archive-thumbnail">🖼️</div>
      <div class="archive-content">
        <div class="archive-title">${item.imageName}</div>
        <div class="archive-meta">
          ${item.location ? `📍 ${item.location} • ` : ''}${formatDate(new Date(item.analyzedAt))}
        </div>
        <div class="archive-stats">
          <span>👥 ${item.facesDetected} faces</span>
          <span>🔗 ${item.results.reduce((acc, r) => acc + Object.keys(r.profiles).length, 0)} profiles</span>
        </div>
        <div class="archive-actions">
          <button class="icon-btn" onclick="event.stopPropagation(); viewArchiveItem('${item.id}')" title="View Details">👁️</button>
          <button class="icon-btn danger" onclick="event.stopPropagation(); deleteArchiveItem('${item.id}')" title="Delete">🗑️</button>
        </div>
      </div>
    </div>
  `).join('');
}

function viewArchiveItem(itemId) {
  const item = AppState.archives.find(a => a.id === itemId);
  if (!item) return;
  
  const modal = document.getElementById('archive-modal');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  
  modalTitle.textContent = item.imageName;
  
  let modalContent = `
    <div class="preview-container" style="margin-bottom: 24px;">
      <img src="${item.image.dataUrl}" alt="${item.imageName}" style="max-width: 200px; max-height: 200px; border-radius: 8px; object-fit: cover; border: 1px solid var(--color-card-border);">
      <div class="preview-info">
        <h4>Analysis Details</h4>
        <div class="image-details">
          <div><strong>Location:</strong> ${item.location || 'Not specified'}</div>
          <div><strong>Description:</strong> ${item.description || 'No description'}</div>
          <div><strong>Analyzed:</strong> ${formatDate(new Date(item.analyzedAt))}</div>
          <div><strong>File Size:</strong> ${formatFileSize(item.image.size)}</div>
        </div>
      </div>
    </div>
    
    <div class="face-detection-summary" style="margin-bottom: 24px;">
      <div class="detection-stats">
        <div class="stat-item">
          <span class="stat-value">${item.facesDetected}</span>
          <div class="stat-label">Faces Detected</div>
        </div>
        <div class="stat-item">
          <span class="stat-value">${item.results.reduce((acc, r) => acc + Object.keys(r.profiles).length, 0)}</span>
          <div class="stat-label">Social Profiles</div>
        </div>
        <div class="stat-item">
          <span class="stat-value">${Math.round(item.results.reduce((acc, r) => acc + r.confidence, 0) / item.results.length)}%</span>
          <div class="stat-label">Avg Confidence</div>
        </div>
      </div>
    </div>
    
    <div class="results-grid">
  `;
  
  item.results.forEach(result => {
    modalContent += `
      <div class="face-result">
        <div class="face-header">
          <div class="face-number">${result.faceNumber}</div>
          <div class="confidence-score">${result.confidence}% confidence</div>
        </div>
        <div class="social-profiles">
    `;
    
    Object.entries(result.profiles).forEach(([platform, profile]) => {
      const platformInfo = SOCIAL_PLATFORMS[platform] || { icon: '🔗', color: '#6B7280' };
      modalContent += `
        <div class="profile-item">
          <span class="platform-icon">${platformInfo.icon}</span>
          <span class="profile-link">${profile}</span>
        </div>
      `;
    });
    
    modalContent += `
        </div>
      </div>
    `;
  });
  
  modalContent += '</div>';
  
  modalBody.innerHTML = modalContent;
  modal.classList.remove('hidden');
}

function deleteArchiveItem(itemId) {
  if (!confirm('Are you sure you want to delete this analysis?')) {
    return;
  }
  
  AppState.archives = AppState.archives.filter(item => item.id !== itemId);
  saveToStorage(`archives_${AppState.currentUser.id}`, AppState.archives);
  displayArchive();
  showToast('Analysis deleted successfully', 'info');
}

function closeModal() {
  document.getElementById('archive-modal').classList.add('hidden');
}

// Disclaimer gating
let disclaimerAccepted = false;
function openDisclaimer() {
  document.getElementById('disclaimer-agree').checked = false;
  document.getElementById('disclaimer-modal').classList.remove('hidden');
}
function closeDisclaimer() {
  document.getElementById('disclaimer-modal').classList.add('hidden');
}
function confirmDisclaimer() {
  const agreed = document.getElementById('disclaimer-agree').checked;
  if (!agreed) {
    showToast('You must agree to proceed', 'error');
    return;
  }
  disclaimerAccepted = true;
  closeDisclaimer();
  // After acceptance, immediately open file chooser
  document.getElementById('file-input').click();
}

// Settings Functions
function loadSettings() {
  if (!AppState.currentUser) return;
  
  const userSettings = loadFromStorage(`settings_${AppState.currentUser.id}`) || AppState.settings;
  AppState.settings = { ...AppState.settings, ...userSettings };
  
  // Update profile form
  document.getElementById('profile-username').value = AppState.currentUser.username;
  document.getElementById('profile-email').value = AppState.currentUser.email;
  
  // Update privacy settings
  document.getElementById('privacy-social').checked = AppState.settings.privacy.socialSearch;
  document.getElementById('privacy-email').checked = AppState.settings.privacy.emailDiscovery;
  document.getElementById('privacy-archive').checked = AppState.settings.privacy.archiveHistory;
  
  // Update analysis preferences
  document.getElementById('confidence-threshold').value = AppState.settings.confidenceThreshold;
  document.getElementById('confidence-value').textContent = AppState.settings.confidenceThreshold + '%';
  document.getElementById('max-results').value = AppState.settings.maxResults;
  document.getElementById('results-value').textContent = AppState.settings.maxResults;
}

function handleProfileUpdate(event) {
  event.preventDefault();
  
  const username = document.getElementById('profile-username').value.trim();
  const email = document.getElementById('profile-email').value.trim();
  
  if (!validateUsername(username)) {
    showToast('Username must be at least 3 characters and contain only letters, numbers, and underscores', 'error');
    return;
  }
  
  if (!validateEmail(email)) {
    showToast('Please enter a valid email address', 'error');
    return;
  }
  
  // Check if username/email already exists for other users
  const users = loadFromStorage('users') || [];
  const conflictUser = users.find(u => 
    u.id !== AppState.currentUser.id && 
    (u.username.toLowerCase() === username.toLowerCase() || u.email.toLowerCase() === email.toLowerCase())
  );
  
  if (conflictUser) {
    showToast('Username or email already exists', 'error');
    return;
  }
  
  // Update user data
  AppState.currentUser.username = username;
  AppState.currentUser.email = email;
  
  // Update in storage
  const userIndex = users.findIndex(u => u.id === AppState.currentUser.id);
  if (userIndex !== -1) {
    users[userIndex] = AppState.currentUser;
    saveToStorage('users', users);
    saveToStorage('currentUser', AppState.currentUser);
  }
  
  updateUserProfile();
  showToast('Profile updated successfully', 'success');
}

// Initialize App
function initializeApp() {
  // Check for existing session
  const currentUser = loadFromStorage('currentUser');
  if (currentUser) {
    AppState.currentUser = currentUser;
    AppState.archives = loadFromStorage(`archives_${currentUser.id}`) || [];
    AppState.settings = loadFromStorage(`settings_${currentUser.id}`) || AppState.settings;
    showDashboard();
  } else {
    showLanding();
  }
  
  // Load features on landing page
  const featuresGrid = document.getElementById('features-grid');
  if (featuresGrid) {
    featuresGrid.innerHTML = MOCK_FEATURES.map(feature => `
      <div class="feature-card">
        <span class="feature-icon">${feature.icon}</span>
        <h3 class="feature-title">${feature.title}</h3>
        <p class="feature-description">${feature.description}</p>
      </div>
    `).join('');
  }
  
  // Initialize upload functionality
  initializeUpload();
  
  // Add event listeners
  document.getElementById('signup-form').addEventListener('submit', handleSignUp);
  document.getElementById('signin-form').addEventListener('submit', handleSignIn);
  document.getElementById('profile-form').addEventListener('submit', handleProfileUpdate);
  document.getElementById('archive-search').addEventListener('input', searchArchive);
  
  // Modal close on outside click
  document.getElementById('archive-modal').addEventListener('click', function(e) {
    if (e.target === this) {
      closeModal();
    }
  });
  
  // Settings sliders
  const confidenceSlider = document.getElementById('confidence-threshold');
  const maxResultsSlider = document.getElementById('max-results');
  
  confidenceSlider.addEventListener('input', function() {
    document.getElementById('confidence-value').textContent = this.value + '%';
    AppState.settings.confidenceThreshold = parseInt(this.value);
    saveToStorage(`settings_${AppState.currentUser?.id}`, AppState.settings);
  });
  
  maxResultsSlider.addEventListener('input', function() {
    document.getElementById('results-value').textContent = this.value;
    AppState.settings.maxResults = parseInt(this.value);
    saveToStorage(`settings_${AppState.currentUser?.id}`, AppState.settings);
  });
  
  // Privacy settings
  document.getElementById('privacy-social').addEventListener('change', function() {
    AppState.settings.privacy.socialSearch = this.checked;
    saveToStorage(`settings_${AppState.currentUser?.id}`, AppState.settings);
  });
  
  document.getElementById('privacy-email').addEventListener('change', function() {
    AppState.settings.privacy.emailDiscovery = this.checked;
    saveToStorage(`settings_${AppState.currentUser?.id}`, AppState.settings);
  });
  
  document.getElementById('privacy-archive').addEventListener('change', function() {
    AppState.settings.privacy.archiveHistory = this.checked;
    saveToStorage(`settings_${AppState.currentUser?.id}`, AppState.settings);
  });
}

// Make functions globally available
window.showLanding = showLanding;
window.showSignUp = showSignUp;
window.showSignIn = showSignIn;
window.showDemo = showDemo;
window.showSection = showSection;
window.signOut = signOut;
window.analyzeImage = analyzeImage;
window.saveToArchive = saveToArchive;
window.viewArchiveItem = viewArchiveItem;
window.deleteArchiveItem = deleteArchiveItem;
window.closeModal = closeModal;
window.searchArchive = searchArchive;
window.openDisclaimer = openDisclaimer;
window.closeDisclaimer = closeDisclaimer;
window.confirmDisclaimer = confirmDisclaimer;
window.chooseFile = chooseFile;

// Start the app when DOM is loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeApp);
} else {
  initializeApp();
}