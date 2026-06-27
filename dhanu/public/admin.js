// Admin Panel State
let bookingsData = [];
let currentCurrency = 'USD';
const CONVERSION_RATE = 83.0; // Consistent exchange rate: $1 = ₹83

// DOM Selectors
const adminLoginForm = document.getElementById('adminLoginForm');
const adminUsernameInput = document.getElementById('adminUsername');
const adminPasswordInput = document.getElementById('adminPassword');
const adminLockOverlay = document.getElementById('adminLockOverlay');
const adminBookingsTableBody = document.getElementById('adminBookingsTableBody');
const adminFilterStatus = document.getElementById('adminFilterStatus');
const currencyToggle = document.getElementById('currencyToggle');

// Stats Elements
const statTotalBookings = document.getElementById('statTotalBookings');
const statTotalRevenue = document.getElementById('statTotalRevenue');
const statPendingCount = document.getElementById('statPendingCount');
const statInsuranceCount = document.getElementById('statInsuranceCount');

// Toast Notification
const globalToast = document.getElementById('globalToast');
const toastIcon = document.getElementById('toastIcon');
const toastMessage = document.getElementById('toastMessage');

// Initial load check
document.addEventListener('DOMContentLoaded', () => {
  verifyAdminSession();
  setupAdminListeners();
});

// Toast System helper
function showToast(message, type = 'info') {
  toastMessage.textContent = message;
  if (type === 'success') {
    toastIcon.textContent = '✅';
    globalToast.className = 'toast active success';
  } else if (type === 'error') {
    toastIcon.textContent = '❌';
    globalToast.className = 'toast active error';
  } else {
    toastIcon.textContent = 'ℹ️';
    globalToast.className = 'toast active';
  }
  
  setTimeout(() => {
    globalToast.classList.remove('active');
  }, 4000);
}

// -------------------------------------------------------------
// SESSION AUTHENTICATION GUARD
// -------------------------------------------------------------
async function verifyAdminSession() {
  const token = localStorage.getItem('admin_token');
  if (!token) {
    showLoginOverlay();
    return;
  }
  
  try {
    const response = await fetch('/api/verify', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (response.ok) {
      const data = await response.json();
      if (data.valid) {
        unlockAdminDashboard();
      } else {
        localStorage.removeItem('admin_token');
        showLoginOverlay();
      }
    } else {
      localStorage.removeItem('admin_token');
      showLoginOverlay();
    }
  } catch (err) {
    console.error(err);
    showToast('Offline mode or connection error. Checking stored token...', 'error');
    // For convenience: if offline and token exists, let them pass
    unlockAdminDashboard();
  }
}

function showLoginOverlay() {
  document.body.classList.remove('admin-unlocked');
  adminLockOverlay.style.display = 'flex';
}

function unlockAdminDashboard() {
  document.body.classList.add('admin-unlocked');
  adminLockOverlay.style.display = 'none';
  loadAdminDashboardData();
}

// Admin login API trigger
async function submitAdminLogin() {
  const username = adminUsernameInput.value.trim();
  const password = adminPasswordInput.value;
  
  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ username, password })
    });
    
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Login rejected');
    
    localStorage.setItem('admin_token', result.token);
    showToast('Authenticated successfully! Unlocking...', 'success');
    unlockAdminDashboard();
    adminLoginForm.reset();
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Invalid Username or Password.', 'error');
  }
}

function performAdminLogout() {
  localStorage.removeItem('admin_token');
  showToast('Logged out of Admin Panel.', 'info');
  showLoginOverlay();
}

// -------------------------------------------------------------
// EVENT LISTENERS SETUP
// -------------------------------------------------------------
function setupAdminListeners() {
  // Currency Toggle Selector
  currencyToggle.addEventListener('click', (e) => {
    const option = e.target.closest('.currency-option');
    if (!option) return;
    
    document.querySelectorAll('.currency-option').forEach(opt => opt.classList.remove('active'));
    option.classList.add('active');
    
    currentCurrency = option.dataset.currency;
    
    // Rerender table and update summaries
    renderBookingsTable(bookingsData);
    updateStatistics(bookingsData);
  });
}

// -------------------------------------------------------------
// DASHBOARD DATA LOADER
// -------------------------------------------------------------
async function loadAdminDashboardData() {
  const token = localStorage.getItem('admin_token');
  if (!token) return;
  
  try {
    const response = await fetch('/api/bookings', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    if (!response.ok) {
      if (response.status === 401) {
        showToast('Session expired. Re-authenticate.', 'error');
        performAdminLogout();
        return;
      }
      throw new Error('Failed to read bookings ledger');
    }
    
    bookingsData = await response.json();
    // Sort bookings by creation date descending (newest first)
    bookingsData.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    renderBookingsTable(bookingsData);
    updateStatistics(bookingsData);
  } catch (err) {
    console.error(err);
    showToast('Failed to sync bookings database.', 'error');
  }
}

// -------------------------------------------------------------
// RENDERERS & CALCULATORS
// -------------------------------------------------------------
function renderBookingsTable(bookings) {
  adminBookingsTableBody.innerHTML = '';
  
  const statusFilter = adminFilterStatus.value;
  let filtered = [...bookings];
  
  if (statusFilter !== 'All') {
    filtered = filtered.filter(b => b.status === statusFilter);
  }
  
  if (filtered.length === 0) {
    adminBookingsTableBody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align: center; padding: 4rem 1rem; color: var(--text-muted);">
          No customer records found matching this status tier.
        </td>
      </tr>
    `;
    return;
  }
  
  filtered.forEach(b => {
    const displayPrice = formatPrice(b.totalPriceUSD, b.totalPriceINR);
    const dateFormatted = new Date(b.travelDate).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
    
    const rowHtml = `
      <tr data-booking-id="${b.id}">
        <td style="font-family:monospace; font-weight:700; font-size:0.8rem; color:var(--primary);">${b.id}</td>
        <td>
          <div style="font-weight:700;">${b.customerName}</div>
          <div style="font-size:0.75rem; color:var(--text-muted);">${b.customerEmail}</div>
          <div style="font-size:0.75rem; color:var(--text-muted);">${b.customerPhone}</div>
        </td>
        <td>
          <strong>${b.packageName}</strong>
          <span style="display:block; font-size:0.7rem; color:var(--text-muted);">Pkg ID: ${b.packageId}</span>
        </td>
        <td>${dateFormatted}</td>
        <td style="text-align:center; font-weight:700;">${b.travellers}</td>
        <td style="font-weight:800; color:var(--primary);">${displayPrice}</td>
        <td><span style="font-size:0.75rem; font-weight:600; color:var(--text-muted);">${b.insuranceType}</span></td>
        <td>
          <span class="status-badge ${b.status.toLowerCase()}">${b.status}</span>
        </td>
        <td>
          <div class="action-btn-group">
            ${b.status !== 'Approved' ? `
              <button class="act-btn act-btn-approve" onclick="updateBookingState('${b.id}', 'Approved')" title="Approve Booking">Approve</button>
            ` : ''}
            ${b.status !== 'Rejected' ? `
              <button class="act-btn act-btn-reject" onclick="updateBookingState('${b.id}', 'Rejected')" title="Reject Booking">Reject</button>
            ` : ''}
            <button class="act-btn act-btn-delete" onclick="deleteBookingRecord('${b.id}')" title="Delete Booking Record">Delete</button>
          </div>
        </td>
      </tr>
    `;
    adminBookingsTableBody.insertAdjacentHTML('beforeend', rowHtml);
  });
}

function updateStatistics(bookings) {
  statTotalBookings.textContent = bookings.length;
  
  // Totals calculations
  let totalUSD = 0;
  let totalINR = 0;
  let pendingCount = 0;
  let insuranceCount = 0;
  
  bookings.forEach(b => {
    if (b.status === 'Approved') {
      totalUSD += b.totalPriceUSD;
      totalINR += b.totalPriceINR;
    }
    if (b.status === 'Pending') {
      pendingCount++;
    }
    if (b.insuranceType && b.insuranceType !== 'Basic' && !b.insuranceType.startsWith('Basic Message')) {
      insuranceCount++;
    }
  });
  
  // Format Revenue Display
  if (currentCurrency === 'USD') {
    statTotalRevenue.textContent = `$${totalUSD.toFixed(0)} USD`;
  } else {
    statTotalRevenue.textContent = `₹${totalINR.toLocaleString('en-IN')} INR`;
  }
  
  statPendingCount.textContent = pendingCount;
  statInsuranceCount.textContent = insuranceCount;
}

function filterAdminTableRows() {
  renderBookingsTable(bookingsData);
}

// -------------------------------------------------------------
// ADMIN ACTIONS (API WRITERS)
// -------------------------------------------------------------
async function updateBookingState(bookingId, status) {
  const token = localStorage.getItem('admin_token');
  if (!token) return;
  
  try {
    const response = await fetch('/api/bookings/update', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        bookingId,
        action: 'update_status',
        status
      })
    });
    
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Failed to update status');
    
    showToast(`Booking ${bookingId} has been ${status}!`, 'success');
    loadAdminDashboardData(); // Refresh UI
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Error updating status', 'error');
  }
}

async function deleteBookingRecord(bookingId) {
  if (!confirm(`Are you sure you want to permanently delete booking record ${bookingId}?`)) {
    return;
  }
  
  const token = localStorage.getItem('admin_token');
  if (!token) return;
  
  try {
    const response = await fetch('/api/bookings/update', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        bookingId,
        action: 'delete'
      })
    });
    
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Failed to delete record');
    
    showToast(`Booking record ${bookingId} deleted successfully!`, 'success');
    loadAdminDashboardData(); // Refresh UI
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Error deleting booking', 'error');
  }
}

// Helper to format values
function formatPrice(usd, inr) {
  if (currentCurrency === 'USD') {
    return `$${usd.toFixed(0)}`;
  } else {
    return `₹${inr.toLocaleString('en-IN')}`;
  }
}
