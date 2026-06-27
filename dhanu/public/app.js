// Global State Management
let packagesData = [];
let reviewsData = [];
let currentCurrency = 'USD'; // 'USD' or 'INR'
let wishlist = JSON.parse(localStorage.getItem('travel_wishlist')) || [];
const CONVERSION_RATE = 83.0; // Fixed rate for calculation consistency ($1 = ₹83)

// DOM Elements Selection
const packagesGrid = document.getElementById('packagesGrid');
const staysGrid = document.getElementById('staysGrid');
const currencyToggle = document.getElementById('currencyToggle');
const wishlistCount = document.getElementById('wishlistCount');
const wishlistItemsContainer = document.getElementById('wishlistItemsContainer');
const openWishlistBtn = document.getElementById('openWishlistBtn');
const closeWishlistBtn = document.getElementById('closeWishlistBtn');
const wishlistDrawer = document.getElementById('wishlistDrawer');
const wishlistOverlay = document.getElementById('wishlistOverlay');
const categoryTabs = document.querySelectorAll('.category-tab');

// Booking Modal Elements
const bookingModal = document.getElementById('bookingModal');
const closeBookingModalBtn = document.getElementById('closeBookingModalBtn');
const bookingEnquiryForm = document.getElementById('bookingEnquiryForm');
const bookingTotalVal = document.getElementById('bookingTotalVal');
const bookingTravellers = document.getElementById('bookingTravellers');
const bookingInsurance = document.getElementById('bookingInsurance');

// Search Form Inputs
const searchForm = document.getElementById('searchForm');
const searchDestination = document.getElementById('searchDestination');
const searchCategory = document.getElementById('searchCategory');
const searchBudget = document.getElementById('searchBudget');
const searchSeason = document.getElementById('searchSeason');
const applySearchBtn = document.getElementById('applySearchBtn');

// Itinerary Planner Inputs
const plannerForm = document.getElementById('plannerForm');
const planDestination = document.getElementById('planDestination');
const planDuration = document.getElementById('planDuration');
const planAccomodation = document.getElementById('planAccomodation');
const planActivity = document.getElementById('planActivity');
const calcHotelPrice = document.getElementById('calcHotelPrice');
const calcActivityPrice = document.getElementById('calcActivityPrice');
const calcTotalPrice = document.getElementById('calcTotalPrice');
const generateItineraryBtn = document.getElementById('generateItineraryBtn');
const itineraryPlaceholder = document.getElementById('itineraryPlaceholder');
const itineraryResults = document.getElementById('itineraryResults');
const itineraryTimeline = document.getElementById('itineraryTimeline');
const itineraryOutputTitle = document.getElementById('itineraryOutputTitle');
const itineraryOutputSubtitle = document.getElementById('itineraryOutputSubtitle');
const printItineraryBtn = document.getElementById('printItineraryBtn');
const bookItineraryBtn = document.getElementById('bookItineraryBtn');

// Review Form Inputs
const reviewForm = document.getElementById('reviewForm');
const starRatingInput = document.getElementById('starRatingInput');
const reviewRatingVal = document.getElementById('reviewRatingVal');
const reviewPackageId = document.getElementById('reviewPackageId');
const reviewAuthorName = document.getElementById('reviewAuthorName');
const reviewCommentText = document.getElementById('reviewCommentText');
const reviewsContainer = document.getElementById('reviewsContainer');

// Contact Form Inputs
const contactForm = document.getElementById('contactForm');
const contactDestination = document.getElementById('contactDestination');

// Toast Notification
const globalToast = document.getElementById('globalToast');
const toastIcon = document.getElementById('toastIcon');
const toastMessage = document.getElementById('toastMessage');

// Initial Setup on DOM Content Loaded
document.addEventListener('DOMContentLoaded', () => {
  fetchPackages();
  fetchReviews();
  updateWishlistCount();
  setupEventListeners();
  
  // Set date minimums for booking travel date to today
  const travelDateInput = document.getElementById('bookingTravelDate');
  if (travelDateInput) {
    const today = new Date().toISOString().split('T')[0];
    travelDateInput.min = today;
  }
});

// Setup Scroll Styles
window.addEventListener('scroll', () => {
  const header = document.getElementById('header');
  if (window.scrollY > 50) {
    header.classList.add('scrolled');
  } else {
    header.classList.remove('scrolled');
  }
});

// Toast Utility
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
// DATA RETRIEVAL (API CALLS)
// -------------------------------------------------------------

async function fetchPackages() {
  try {
    const response = await fetch('/api/packages');
    if (!response.ok) throw new Error('Failed to load package catalog');
    packagesData = await response.json();
    
    // Seed initial outputs
    renderPackages(packagesData);
    renderStays(packagesData);
    seedFormDestinations(packagesData);
    updateBudgetCalculatorEstimates();
  } catch (err) {
    console.error(err);
    showToast('Could not fetch travel packages. Running in mock offline mode.', 'error');
    // Fallback Mock Data if server is unreachable
    packagesData = getFallbackMockPackages();
    renderPackages(packagesData);
    renderStays(packagesData);
    seedFormDestinations(packagesData);
  }
}

async function fetchReviews() {
  try {
    const response = await fetch('/api/reviews');
    if (!response.ok) throw new Error('Failed to fetch user reviews');
    reviewsData = await response.json();
    renderReviews(reviewsData);
  } catch (err) {
    console.error(err);
    reviewsData = getFallbackMockReviews();
    renderReviews(reviewsData);
  }
}

// -------------------------------------------------------------
// EVENT LISTENERS BINDING
// -------------------------------------------------------------
function setupEventListeners() {
  // Currency Toggle Switcher
  currencyToggle.addEventListener('click', (e) => {
    const option = e.target.closest('.currency-option');
    if (!option) return;
    
    document.querySelectorAll('.currency-option').forEach(opt => opt.classList.remove('active'));
    option.classList.add('active');
    
    currentCurrency = option.dataset.currency;
    
    // Rerender products & rates
    renderPackages(getActiveFilteredPackages());
    renderStays(packagesData);
    updateBudgetCalculatorEstimates();
    updateBookingModalEstimates();
    renderWishlistItems();
  });
  
  // Wishlist Drawer Open/Close
  openWishlistBtn.addEventListener('click', () => {
    renderWishlistItems();
    wishlistDrawer.classList.add('active');
    wishlistOverlay.classList.add('active');
  });
  
  closeWishlistBtn.addEventListener('click', () => {
    wishlistDrawer.classList.remove('active');
    wishlistOverlay.classList.remove('active');
  });
  
  wishlistOverlay.addEventListener('click', () => {
    wishlistDrawer.classList.remove('active');
    wishlistOverlay.classList.remove('active');
  });
  
  // Category tabs filter click
  categoryTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      categoryTabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      
      const filtered = getActiveFilteredPackages();
      renderPackages(filtered);
    });
  });
  
  // Filter Apply
  applySearchBtn.addEventListener('click', () => {
    const filtered = getActiveFilteredPackages();
    renderPackages(filtered);
    showToast(`Found ${filtered.length} match(es) for your search.`, 'info');
    document.getElementById('packages').scrollIntoView({ behavior: 'smooth' });
  });
  
  // Budget/Itinerary Event Listeners
  planDestination.addEventListener('change', updateBudgetCalculatorEstimates);
  planDuration.addEventListener('change', updateBudgetCalculatorEstimates);
  planAccomodation.addEventListener('change', updateBudgetCalculatorEstimates);
  planActivity.addEventListener('change', updateBudgetCalculatorEstimates);
  
  generateItineraryBtn.addEventListener('click', generateItineraryPlan);
  printItineraryBtn.addEventListener('click', () => window.print());
  
  bookItineraryBtn.addEventListener('click', () => {
    const selectedPkgId = planDestination.value;
    const pkg = packagesData.find(p => p.id === selectedPkgId);
    if (pkg) {
      openBookingModal(pkg.id);
    }
  });

  // Insurance plan buttons in page
  document.querySelectorAll('.select-insurance-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.type;
      showToast(`Selected insurance cover: "${type}". This has been applied to booking checkout.`, 'success');
      bookingInsurance.value = type;
      // Scroll to booking or open packages
      document.getElementById('packages').scrollIntoView({ behavior: 'smooth' });
    });
  });
  
  // Modal operations
  closeBookingModalBtn.addEventListener('click', () => {
    bookingModal.classList.remove('active');
  });
  
  // Click outside booking modal close
  bookingModal.addEventListener('click', (e) => {
    if (e.target === bookingModal) {
      bookingModal.classList.remove('active');
    }
  });
  
  // Booking submit action
  bookingEnquiryForm.addEventListener('submit', submitBookingEnquiry);
  
  // Star rating input selectors
  const stars = starRatingInput.querySelectorAll('span');
  stars.forEach(star => {
    star.addEventListener('click', () => {
      const selectedRating = parseInt(star.dataset.star, 10);
      reviewRatingVal.value = selectedRating;
      
      stars.forEach(s => {
        if (parseInt(s.dataset.star, 10) <= selectedRating) {
          s.classList.add('active');
        } else {
          s.classList.remove('active');
        }
      });
    });
  });
  
  // Review posting submit
  reviewForm.addEventListener('submit', submitCustomerReview);
  
  // Wishlist Action Booking Enquiry
  document.getElementById('bookWishlistAllBtn').addEventListener('click', () => {
    if (wishlist.length === 0) {
      showToast('Your wishlist is empty!', 'error');
      return;
    }
    wishlistDrawer.classList.remove('active');
    wishlistOverlay.classList.remove('active');
    
    // Pre-populate contact destination or open booking for first item
    const firstId = wishlist[0];
    const pkg = packagesData.find(p => p.id === firstId);
    if (pkg) {
      openBookingModal(pkg.id);
    }
  });
  
  // Modal Form pricing recalculations
  bookingTravellers.addEventListener('input', updateBookingModalEstimates);
  bookingInsurance.addEventListener('change', updateBookingModalEstimates);
}

// -------------------------------------------------------------
// FILTERING LOGIC
// -------------------------------------------------------------
function getActiveFilteredPackages() {
  let filtered = [...packagesData];
  
  // 1. Get Category Tab (from UI)
  const activeTab = document.querySelector('.category-tab.active');
  const activeCat = activeTab ? activeTab.dataset.category : 'All';
  if (activeCat !== 'All') {
    filtered = filtered.filter(p => p.category === activeCat);
  }
  
  // 2. Select Box Category secondary filter
  const selectCat = searchCategory.value;
  if (selectCat !== 'All') {
    filtered = filtered.filter(p => p.category === selectCat);
  }
  
  // 3. Search Query text
  const query = searchDestination.value.trim().toLowerCase();
  if (query) {
    filtered = filtered.filter(p => 
      p.destination.toLowerCase().includes(query) ||
      p.country.toLowerCase().includes(query) ||
      p.description.toLowerCase().includes(query) ||
      p.activities.some(act => act.toLowerCase().includes(query))
    );
  }
  
  // 4. Budget constraints
  const budgetTier = searchBudget.value;
  if (budgetTier !== 'Any') {
    filtered = filtered.filter(p => {
      const priceUSD = p.priceUSD;
      if (budgetTier === 'Low') return priceUSD < 700;
      if (budgetTier === 'Medium') return priceUSD >= 700 && priceUSD <= 1200;
      if (budgetTier === 'High') return priceUSD > 1200;
      return true;
    });
  }
  
  // 5. Best Season constraints
  const season = searchSeason.value;
  if (season !== 'Any') {
    filtered = filtered.filter(p => {
      const time = p.bestTime.toLowerCase();
      if (season === 'spring') return time.includes('march') || time.includes('april') || time.includes('may') || time.includes('spring');
      if (season === 'summer') return time.includes('june') || time.includes('july') || time.includes('august') || time.includes('summer');
      if (season === 'autumn') return time.includes('september') || time.includes('october') || time.includes('november') || time.includes('autumn');
      if (season === 'winter') return time.includes('december') || time.includes('january') || time.includes('february') || time.includes('winter');
      return true;
    });
  }
  
  return filtered;
}

// -------------------------------------------------------------
// RENDERING FUNCTIONS
// -------------------------------------------------------------

function renderPackages(packages) {
  packagesGrid.innerHTML = '';
  
  if (packages.length === 0) {
    packagesGrid.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 4rem 1rem; color: var(--text-muted);">
        <p style="font-size: 1.2rem;">🔍 No packages match your filter choices.</p>
        <p style="font-size: 0.9rem; margin-top: 0.5rem;">Try adjusting price limits or looking up broad location names.</p>
      </div>
    `;
    return;
  }
  
  packages.forEach(pkg => {
    const displayPrice = formatPrice(pkg.priceUSD, pkg.priceINR);
    const displayHotelPrice = formatPrice(pkg.hotelPriceUSD, pkg.hotelPriceINR);
    const isWishlisted = wishlist.includes(pkg.id);
    
    const cardHtml = `
      <div class="package-card-container">
        <article class="package-card">
          <div class="card-img-wrapper">
            <img src="${pkg.image}" alt="${pkg.destination}, ${pkg.country}">
            <span class="card-badge">${pkg.category}</span>
            <button class="card-wishlist-toggle ${isWishlisted ? 'active' : ''}" 
                    onclick="toggleWishlistItem('${pkg.id}')" 
                    title="Toggle Favorite">
              <svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
            </button>
          </div>
          
          <div class="card-content">
            <div class="card-destination">
              <h3>${pkg.destination}</h3>
              <div class="meta-item">
                ⭐ <span>${pkg.rating}</span>
              </div>
            </div>
            
            <div class="card-location">
              <svg viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>
              <span>${pkg.country}</span>
            </div>
            
            <div class="card-meta">
              <div class="meta-item">
                ⏱️ <span>${pkg.duration}</span>
              </div>
              <div class="meta-item">
                📅 <span>${pkg.bestTime}</span>
              </div>
            </div>
            
            <p class="card-description">${pkg.description}</p>
            
            <div class="card-hotel-info">
              <div class="hotel-title">
                🏢 Stay: ${pkg.hotel}
              </div>
              <div class="hotel-price">
                Rate: <strong>${displayHotelPrice}</strong> / night
              </div>
            </div>
            
            <div class="card-activities">
              ${pkg.activities.map(act => `<span class="activity-badge">${act}</span>`).join('')}
            </div>
            
            <div class="card-footer">
              <div class="card-price-group">
                <span class="price-label">Starting Price</span>
                <span class="price-val">${displayPrice}</span>
              </div>
              <button class="btn btn-primary" onclick="openBookingModal('${pkg.id}')">Book Now</button>
            </div>
          </div>
        </article>
      </div>
    `;
    packagesGrid.insertAdjacentHTML('beforeend', cardHtml);
  });
}

function renderStays(packages) {
  staysGrid.innerHTML = '';
  
  // Extract hotel info from package data
  packages.slice(0, 4).forEach(pkg => {
    const displayHotelPrice = formatPrice(pkg.hotelPriceUSD, pkg.hotelPriceINR);
    
    const stayHtml = `
      <article class="stay-card">
        <div class="stay-img">
          <img src="${pkg.image}" alt="${pkg.hotel}">
          <span class="stay-rating">⭐ ${pkg.rating}</span>
        </div>
        <div class="stay-body">
          <h3>${pkg.hotel}</h3>
          <p class="stay-loc">📍 Near ${pkg.destination}, ${pkg.country}</p>
          <div class="stay-features">
            <span class="stay-feat">Free Wifi</span>
            <span class="stay-feat">Swimming Pool</span>
            <span class="stay-feat">Air Conditioning</span>
          </div>
          <div class="stay-footer">
            <div class="stay-price-info">
              <span>${displayHotelPrice}</span> / night
            </div>
            <button class="btn btn-outline" style="padding: 0.4rem 1rem; font-size: 0.8rem;" onclick="openBookingModal('${pkg.id}')">Reserve Stay</button>
          </div>
        </div>
      </article>
    `;
    staysGrid.insertAdjacentHTML('beforeend', stayHtml);
  });
}

function renderReviews(reviews) {
  reviewsContainer.innerHTML = '';
  reviews.slice(0, 3).forEach(rev => {
    const matchedPkg = packagesData.find(p => p.id === rev.packageId);
    const destinationLabel = matchedPkg ? `${matchedPkg.destination}, ${matchedPkg.country}` : 'Adventure Trail';
    
    // Generate Stars HTML
    let starsHtml = '';
    for (let i = 1; i <= 5; i++) {
      starsHtml += `<svg viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>`;
    }
    
    const reviewCardHtml = `
      <article class="review-card">
        <div class="review-stars" style="--rating-stars: ${rev.rating}">
          ${starsHtml}
        </div>
        <p class="review-text">"${rev.comment}"</p>
        <div class="review-author">
          <div class="review-avatar">
            ${rev.customerName.charAt(0)}
          </div>
          <div class="author-info">
            <h4>${rev.customerName}</h4>
            <p>Verified Traveler • ${destinationLabel}</p>
          </div>
        </div>
      </article>
    `;
    reviewsContainer.insertAdjacentHTML('beforeend', reviewCardHtml);
  });
}

function seedFormDestinations(packages) {
  // Clear choices
  planDestination.innerHTML = '';
  reviewPackageId.innerHTML = '';
  contactDestination.innerHTML = '';
  
  packages.forEach(pkg => {
    const optionText = `${pkg.destination} (${pkg.country})`;
    
    planDestination.insertAdjacentHTML('beforeend', `<option value="${pkg.id}">${optionText}</option>`);
    reviewPackageId.insertAdjacentHTML('beforeend', `<option value="${pkg.id}">${optionText}</option>`);
    contactDestination.insertAdjacentHTML('beforeend', `<option value="${pkg.id}">${optionText}</option>`);
  });
}

// -------------------------------------------------------------
// WISHLIST OPERATIONS
// -------------------------------------------------------------
function toggleWishlistItem(packageId) {
  const index = wishlist.indexOf(packageId);
  
  if (index === -1) {
    wishlist.push(packageId);
    showToast('Added to your Wishlist!', 'success');
  } else {
    wishlist.splice(index, 1);
    showToast('Removed from your Wishlist.', 'info');
  }
  
  localStorage.setItem('travel_wishlist', JSON.stringify(wishlist));
  updateWishlistCount();
  
  // Rerender packages to show state updates
  renderPackages(getActiveFilteredPackages());
  renderWishlistItems();
}

function updateWishlistCount() {
  wishlistCount.textContent = wishlist.length;
}

function renderWishlistItems() {
  wishlistItemsContainer.innerHTML = '';
  
  if (wishlist.length === 0) {
    wishlistItemsContainer.innerHTML = `
      <div style="text-align:center; padding-top:4rem; color:var(--text-muted);">
        <p>No items added to favorites yet.</p>
        <p style="font-size:0.8rem; margin-top:0.5rem;">Click the heart icon on any package to save here!</p>
      </div>
    `;
    return;
  }
  
  wishlist.forEach(id => {
    const pkg = packagesData.find(p => p.id === id);
    if (!pkg) return;
    
    const displayPrice = formatPrice(pkg.priceUSD, pkg.priceINR);
    
    const itemHtml = `
      <div class="wishlist-item">
        <img src="${pkg.image}" alt="${pkg.destination}">
        <div class="wishlist-item-details">
          <h4>${pkg.destination}</h4>
          <p>${displayPrice}</p>
        </div>
        <button class="wishlist-remove-btn" onclick="toggleWishlistItem('${pkg.id}')" title="Remove">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
        </button>
      </div>
    `;
    wishlistItemsContainer.insertAdjacentHTML('beforeend', itemHtml);
  });
}

// -------------------------------------------------------------
// BUDGET & ITINERARY CALCULATOR MODULE
// -------------------------------------------------------------
function updateBudgetCalculatorEstimates() {
  if (packagesData.length === 0) return;
  
  const selectedPkgId = planDestination.value;
  const pkg = packagesData.find(p => p.id === selectedPkgId);
  if (!pkg) return;
  
  const days = parseInt(planDuration.value, 10);
  
  // Get accommodation prices based on selection
  const selectedAccomodationOption = planAccomodation.options[planAccomodation.selectedIndex];
  const hotelRateUSD = parseFloat(selectedAccomodationOption.dataset.priceUsd);
  const hotelRateINR = parseFloat(selectedAccomodationOption.dataset.priceInr);
  
  // Get activity prices based on selection
  const selectedActivityOption = planActivity.options[planActivity.selectedIndex];
  const activityRateUSD = parseFloat(selectedActivityOption.dataset.priceUsd);
  const activityRateINR = parseFloat(selectedActivityOption.dataset.priceInr);
  
  // Total Days Calculation
  const nights = days - 1;
  const totalHotelUSD = hotelRateUSD * nights;
  const totalHotelINR = hotelRateINR * nights;
  
  const totalActivityUSD = activityRateUSD * days;
  const totalActivityINR = activityRateINR * days;
  
  const grossUSD = totalHotelUSD + totalActivityUSD + pkg.priceUSD;
  const grossINR = totalHotelINR + totalActivityINR + pkg.priceINR;
  
  if (currentCurrency === 'USD') {
    calcHotelPrice.textContent = `$${totalHotelUSD.toFixed(0)}`;
    calcActivityPrice.textContent = `$${totalActivityUSD.toFixed(0)}`;
    calcTotalPrice.textContent = `$${grossUSD.toFixed(0)} USD`;
  } else {
    calcHotelPrice.textContent = `₹${totalHotelINR.toLocaleString('en-IN')}`;
    calcActivityPrice.textContent = `₹${totalActivityINR.toLocaleString('en-IN')}`;
    calcTotalPrice.textContent = `₹${grossINR.toLocaleString('en-IN')} INR`;
  }
}

function generateItineraryPlan() {
  const selectedPkgId = planDestination.value;
  const pkg = packagesData.find(p => p.id === selectedPkgId);
  if (!pkg) return;
  
  const days = parseInt(planDuration.value, 10);
  
  itineraryPlaceholder.style.display = 'none';
  itineraryResults.style.display = 'flex';
  
  itineraryOutputTitle.textContent = `${pkg.destination}, ${pkg.country}`;
  itineraryOutputSubtitle.textContent = `${days} Days Custom Adventure Schedule`;
  
  // Mock Schedule Generator
  itineraryTimeline.innerHTML = '';
  
  const scheduleThemes = [
    { title: "Arrival & Orientation", desc: "Arrival at city center, check-in to accommodation, and scenic neighborhood evening tour." },
    { title: "Cultural Highlights & Landmarks", desc: "Guided walking tour through historic hotspots, museum visits, and gourmet local dining." },
    { title: "Adventure Expeditions", desc: "Full day excursion to wilderness reserves, hiking trails, or beach activities." },
    { title: "Hidden Treasures & Craft Shopping", desc: "Explore local artisan markets, attend a cooking workshop, and enjoy sunset observation decks." },
    { title: "Grand Finale Gala", desc: "Enjoy extreme paragliding or snorkeling, private luxury boat cruise, and beach BBQ." },
    { title: "Nature Retreat Hike", desc: "Morning meditation, mountain valley forest walk, and waterfall photography sessions." },
    { title: "Leisure Rest & Departure", desc: "Souvenir shopping, local coffee tasting sessions, and airport transfers." }
  ];
  
  for (let d = 1; d <= days; d++) {
    let themeIndex = (d - 1) % scheduleThemes.length;
    // For last day, override with departure
    if (d === days) {
      themeIndex = scheduleThemes.length - 1;
    }
    const theme = scheduleThemes[themeIndex];
    
    const stepHtml = `
      <div class="timeline-step">
        <div class="timeline-bullet">${d}</div>
        <div class="timeline-content">
          <h4>Day ${d}: ${theme.title}</h4>
          <p>${theme.desc}</p>
        </div>
      </div>
    `;
    itineraryTimeline.insertAdjacentHTML('beforeend', stepHtml);
  }
  
  showToast('Customized itinerary generated successfully!', 'success');
}

// -------------------------------------------------------------
// BOOKING ENQUIRY MODAL OPERATIONS
// -------------------------------------------------------------
function openBookingModal(packageId) {
  const pkg = packagesData.find(p => p.id === packageId);
  if (!pkg) return;
  
  document.getElementById('bookingPackageId').value = pkg.id;
  document.getElementById('bookingPackageName').value = `${pkg.destination}, ${pkg.country}`;
  document.getElementById('bookingBaseUSD').value = pkg.priceUSD;
  document.getElementById('bookingBaseINR').value = pkg.priceINR;
  
  document.getElementById('modalPackageTitle').textContent = `Book Trip: ${pkg.destination}, ${pkg.country}`;
  document.getElementById('modalPackageSubtitle').textContent = `${pkg.duration} Package Base Configuration`;
  
  // Set default values
  bookingTravellers.value = 1;
  bookingInsurance.value = 'Basic';
  
  updateBookingModalEstimates();
  
  bookingModal.classList.add('active');
}

function updateBookingModalEstimates() {
  const baseUSD = parseFloat(document.getElementById('bookingBaseUSD').value) || 0;
  const baseINR = parseFloat(document.getElementById('bookingBaseINR').value) || 0;
  
  const travellers = parseInt(bookingTravellers.value, 10) || 1;
  const insuranceType = bookingInsurance.value;
  
  let insuranceUSD = 0;
  let insuranceINR = 0;
  
  if (insuranceType === 'Extreme Sport Cover') {
    insuranceUSD = 49 * travellers;
    insuranceINR = 49 * CONVERSION_RATE * travellers;
  } else if (insuranceType === 'Elite Family Shield') {
    // Group charges
    insuranceUSD = 89;
    insuranceINR = 89 * CONVERSION_RATE;
  }
  
  const totalUSD = (baseUSD * travellers) + insuranceUSD;
  const totalINR = (baseINR * travellers) + insuranceINR;
  
  if (currentCurrency === 'USD') {
    bookingTotalVal.textContent = `$${totalUSD.toFixed(0)} USD`;
  } else {
    bookingTotalVal.textContent = `₹${totalINR.toLocaleString('en-IN')} INR`;
  }
}

async function submitBookingEnquiry(e) {
  e.preventDefault();
  
  const packageId = document.getElementById('bookingPackageId').value;
  const packageName = document.getElementById('bookingPackageName').value;
  const baseUSD = parseFloat(document.getElementById('bookingBaseUSD').value) || 0;
  const baseINR = parseFloat(document.getElementById('bookingBaseINR').value) || 0;
  const customerName = document.getElementById('bookingCustomerName').value;
  const customerEmail = document.getElementById('bookingCustomerEmail').value;
  const customerPhone = document.getElementById('bookingCustomerPhone').value;
  const travelDate = document.getElementById('bookingTravelDate').value;
  const travellers = parseInt(bookingTravellers.value, 10) || 1;
  const insuranceType = bookingInsurance.value;
  
  let insuranceUSD = 0;
  let insuranceINR = 0;
  if (insuranceType === 'Extreme Sport Cover') {
    insuranceUSD = 49 * travellers;
    insuranceINR = 49 * CONVERSION_RATE * travellers;
  } else if (insuranceType === 'Elite Family Shield') {
    insuranceUSD = 89;
    insuranceINR = 89 * CONVERSION_RATE;
  }
  
  const totalPriceUSD = (baseUSD * travellers) + insuranceUSD;
  const totalPriceINR = (baseINR * travellers) + insuranceINR;
  
  const payload = {
    packageId,
    packageName,
    customerName,
    customerEmail,
    customerPhone,
    travelDate,
    travellers,
    totalPriceUSD,
    totalPriceINR,
    insuranceType
  };
  
  try {
    const response = await fetch('/api/bookings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Server error saving booking');
    
    showToast('Your booking enquiry was submitted successfully! Redirecting...', 'success');
    bookingModal.classList.remove('active');
    bookingEnquiryForm.reset();
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Error processing booking. Try again.', 'error');
  }
}

// -------------------------------------------------------------
// GENERAL INQUIRY SUBMITTER
// -------------------------------------------------------------
async function submitGeneralEnquiry() {
  const name = document.getElementById('contactName').value;
  const email = document.getElementById('contactEmail').value;
  const selectDest = document.getElementById('contactDestination');
  const packageId = selectDest.value;
  const packageName = selectDest.options[selectDest.selectedIndex].text;
  const message = document.getElementById('contactMessage').value;
  
  // Submit via booking API with generic values
  const payload = {
    packageId,
    packageName,
    customerName: name,
    customerEmail: email,
    customerPhone: 'N/A (Enquiry)',
    travelDate: new Date().toISOString().split('T')[0],
    travellers: 1,
    totalPriceUSD: 0,
    totalPriceINR: 0,
    insuranceType: 'Basic Message: ' + message
  };
  
  try {
    const response = await fetch('/api/bookings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    
    if (!response.ok) throw new Error('Enquiry submission failed');
    
    showToast('Your general enquiry message was logged! Our team will email you.', 'success');
    contactForm.reset();
  } catch (err) {
    console.error(err);
    showToast('Error sending message. Try again later.', 'error');
  }
}

// -------------------------------------------------------------
// REVIEW FORM ACTIONS
// -------------------------------------------------------------
async function submitCustomerReview(e) {
  e.preventDefault();
  
  const packageId = reviewPackageId.value;
  const customerName = reviewAuthorName.value;
  const rating = parseInt(reviewRatingVal.value, 10);
  const comment = reviewCommentText.value;
  
  const payload = { packageId, customerName, rating, comment };
  
  try {
    const response = await fetch('/api/reviews', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });
    
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Server error posting feedback');
    
    showToast('Thank you! Your feedback review was published.', 'success');
    reviewForm.reset();
    
    // Reset rating stars to 5
    const stars = starRatingInput.querySelectorAll('span');
    stars.forEach(s => s.classList.add('active'));
    reviewRatingVal.value = 5;
    
    // Refetch reviews to show immediately
    fetchReviews();
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Error posting review.', 'error');
  }
}

// -------------------------------------------------------------
// HELPERS
// -------------------------------------------------------------
function formatPrice(usd, inr) {
  if (currentCurrency === 'USD') {
    return `$${usd.toFixed(0)} USD`;
  } else {
    return `₹${inr.toLocaleString('en-IN')} INR`;
  }
}

// -------------------------------------------------------------
// FALLBACK DATA (IF SERVER NOT RUNNING)
// -------------------------------------------------------------
function getFallbackMockPackages() {
  return [
    {
      id: "paris-france",
      destination: "Paris",
      country: "France",
      category: "Family Trip",
      duration: "6 Days / 5 Nights",
      priceUSD: 1200,
      priceINR: 99000,
      bestTime: "April to October",
      description: "Experience the romantic charm of the City of Light, including iconic art galleries, exquisite cuisine, and historical wonders.",
      hotel: "Hotel Lumiere Paris",
      hotelPriceUSD: 150,
      hotelPriceINR: 12000,
      activities: ["Eiffel Tower Tour", "Louvre Museum Visit", "Seine River Cruise", "Disneyland Paris Ticket"],
      rating: 4.8,
      image: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=800&q=80"
    },
    {
      id: "bali-indonesia",
      destination: "Bali",
      country: "Indonesia",
      category: "Solo Trip",
      duration: "7 Days / 6 Nights",
      priceUSD: 650,
      priceINR: 54000,
      bestTime: "April to October",
      description: "Escape to a tropical paradise featuring pristine beaches, lush rice terraces, active volcanoes, and ancient spirituality.",
      hotel: "Ubud Sanctuary Resort",
      hotelPriceUSD: 60,
      hotelPriceINR: 5000,
      activities: ["Scuba Diving Lesson", "Ubud Temple Tour", "Sacred Monkey Forest Walk", "Mount Batur Volcano Hike"],
      rating: 4.7,
      image: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=80"
    }
  ];
}

function getFallbackMockReviews() {
  return [
    {
      id: "rev-1",
      packageId: "paris-france",
      customerName: "Sarah Miller",
      rating: 5,
      comment: "Paris was absolutely dreamlike! The Eiffel Tower visit and hotel Lumiere exceeded all our expectations.",
      createdAt: new Date().toISOString()
    }
  ];
}
