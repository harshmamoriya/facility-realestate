// =========================================
// RESIDENT SERVICE PAGE JAVASCRIPT - COMPLETE API INTEGRATED VERSION
// =========================================

// API Configuration
const API_BASE_URL = '/core';

// State Management
let serviceRequests = [];
let filteredRequests = [];
let currentPage = 1;
const itemsPerPage = 10;

// Form state for date/time picker
let selectedDate = null;
let selectedTime = null;
let availableTimeSlots = [];

// DOM Elements
const createServiceBtn = document.getElementById('createServiceBtn');
const createServiceModal = document.getElementById('createServiceModal');
const viewDetailsModal = document.getElementById('viewDetailsModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const cancelModalBtn = document.getElementById('cancelModalBtn');
const closeDetailsModalBtn = document.getElementById('closeDetailsModalBtn');
const createServiceForm = document.getElementById('createServiceForm');
const searchInput = document.getElementById('searchInput');
const statusFilter = document.getElementById('statusFilter');
const sortBy = document.getElementById('sortBy');
const serviceCategorySelect = document.getElementById('serviceCategory');
const serviceTypeSelect = document.getElementById('serviceType');

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
    loadServiceCategories();
    loadServiceRequests();
});

// Event Listeners
function initializeEventListeners() {
    // Modal controls
    createServiceBtn.addEventListener('click', openCreateModal);
    closeModalBtn.addEventListener('click', closeCreateModal);
    cancelModalBtn.addEventListener('click', closeCreateModal);
    closeDetailsModalBtn.addEventListener('click', closeDetailsModal);
    
    // Close modal on outside click
    createServiceModal.addEventListener('click', function(e) {
        if (e.target === createServiceModal) {
            closeCreateModal();
        }
    });
    
    viewDetailsModal.addEventListener('click', function(e) {
        if (e.target === viewDetailsModal) {
            closeDetailsModal();
        }
    });
    
    // Form submission
    createServiceForm.addEventListener('submit', handleCreateService);
    
    // Category change
    serviceCategorySelect.addEventListener('change', loadServices);
    
    // Search and filters
    searchInput.addEventListener('input', debounce(filterRequests, 300));
    statusFilter.addEventListener('change', filterRequests);
    sortBy.addEventListener('change', sortRequests);
}

// Modal Functions
function openCreateModal() {
    createServiceModal.classList.add('active');
    document.body.style.overflow = 'hidden';
    initializeDateTimePicker();
}

function closeCreateModal() {
    createServiceModal.classList.remove('active');
    document.body.style.overflow = '';
    createServiceForm.reset();
    serviceTypeSelect.disabled = true;
    selectedDate = null;
    selectedTime = null;
    
    // Reset date/time picker UI
    const timeSlotsContainer = document.getElementById('timeSlotsContainer');
    const selectedDisplay = document.getElementById('selectedDateTimeDisplay');
    
    if (timeSlotsContainer) {
        timeSlotsContainer.style.display = 'none';
    }
    if (selectedDisplay) {
        selectedDisplay.classList.remove('show');
    }
    
    // Clear selections
    document.querySelectorAll('.RESser-calendar-date').forEach(el => {
        el.classList.remove('selected');
    });
    document.querySelectorAll('.RESser-time-slot').forEach(el => {
        el.classList.remove('selected');
    });
}

function closeDetailsModal() {
    viewDetailsModal.classList.remove('active');
    document.body.style.overflow = '';
}

// =========================================
// API INTEGRATION FUNCTIONS
// =========================================

// Get CSRF Token for Django
function getCookie(name) {
    let cookieValue = null;
    if (document.cookie && document.cookie !== '') {
        const cookies = document.cookie.split(';');
        for (let i = 0; i < cookies.length; i++) {
            const cookie = cookies[i].trim();
            if (cookie.substring(0, name.length + 1) === (name + '=')) {
                cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                break;
            }
        }
    }
    return cookieValue;
}

// Get Access Token from localStorage
function getAccessToken() {
    return localStorage.getItem('authToken') || 
           getCookie('authToken') || 
           "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0b2tlbl90eXBlIjoiYWNjZXNzIiwiZXhwIjoxNzYxODIyNTE0LCJpYXQiOjE3NjE4MTg5MTQsImp0aSI6IjZmYTg4Y2ZlOTQ2NzQwNGViOTkxNjRjMjNiYTk2YjA3IiwidXNlcl9pZCI6IjMzIn0.A6TNu4CQ6uYwCipHWO--969_JUTzMO53vV2e-bH9xUk";
}

// API Headers
function getHeaders(includeAuth = true) {
    const headers = {
        'Content-Type': 'application/json',
        'X-CSRFToken': getCookie('csrftoken')
    };
    
    if (includeAuth) {
        const token = getAccessToken();
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
    }
    
    return headers;
}

// Load Service Categories from API
async function loadServiceCategories() {
    try {
        const response = await fetch(`${API_BASE_URL}/resident/requests/create/`, {
            method: 'GET',
            headers: getHeaders()
        });
        
        if (!response.ok) {
            throw new Error('Failed to load service categories');
        }
        
        const result = await response.json();
        
        if (result.success && result.data && result.data.categories) {
            const categories = result.data.categories;
            
            serviceCategorySelect.innerHTML = '<option value="">Select Category</option>';
            categories.forEach(category => {
                const option = document.createElement('option');
                option.value = category.id;
                option.textContent = category.name;
                option.dataset.services = JSON.stringify(category.services);
                serviceCategorySelect.appendChild(option);
            });
        } else {
            throw new Error(result.message || 'Failed to load categories');
        }
    } catch (error) {
        console.error('Error loading categories:', error);
        showToast('Failed to load service categories', 'error');
        
        // Fallback to mock data
        loadServiceCategoriesFallback();
    }
}

// Fallback mock data
function loadServiceCategoriesFallback() {
    const categories = [
        { id: 1, name: 'Maintenance', services: [] },
        { id: 2, name: 'Cleaning', services: [] },
        { id: 3, name: 'Security', services: [] },
        { id: 4, name: 'Plumbing', services: [] },
        { id: 5, name: 'Electrical', services: [] },
        { id: 6, name: 'Carpentry', services: [] },
        { id: 7, name: 'Painting', services: [] },
        { id: 8, name: 'Gardening', services: [] }
    ];
    
    serviceCategorySelect.innerHTML = '<option value="">Select Category</option>';
    categories.forEach(category => {
        const option = document.createElement('option');
        option.value = category.id;
        option.textContent = category.name;
        serviceCategorySelect.appendChild(option);
    });
}

// Load Services based on Category
function loadServices() {
    const selectedOption = serviceCategorySelect.options[serviceCategorySelect.selectedIndex];
    
    if (!selectedOption || !selectedOption.value) {
        serviceTypeSelect.disabled = true;
        serviceTypeSelect.innerHTML = '<option value="">Select Service</option>';
        return;
    }
    
    try {
        const servicesData = selectedOption.dataset.services;
        
        if (servicesData) {
            const services = JSON.parse(servicesData);
            
            serviceTypeSelect.innerHTML = '<option value="">Select Service</option>';
            services.forEach(service => {
                const option = document.createElement('option');
                option.value = service.id;
                
                // Format price display
                let priceText = '';
                if (service.pricing_type === 'negotiable' && service.starts_from) {
                    priceText = ` (Starting from ₹${service.price})`;
                } else if (service.price) {
                    priceText = ` (₹${service.price}`;
                    if (service.unit_label) {
                        priceText += ` ${service.unit_label}`;
                    }
                    priceText += ')';
                }
                
                option.textContent = `${service.name}${priceText}`;
                option.dataset.duration = service.duration_minutes;
                serviceTypeSelect.appendChild(option);
            });
            
            serviceTypeSelect.disabled = false;
        }
    } catch (error) {
        console.error('Error loading services:', error);
        showToast('Failed to load services', 'error');
    }
}

// =========================================
// DATE & TIME PICKER FUNCTIONS
// =========================================

function initializeDateTimePicker() {
    renderCalendar();
}

function renderCalendar() {
    const calendarContainer = document.getElementById('calendarContainer');
    
    if (!calendarContainer) return;
    
    const today = new Date();
    const dates = [];
    
    // Generate next 14 days
    for (let i = 0; i < 14; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        dates.push(date);
    }
    
    calendarContainer.innerHTML = dates.map((date, index) => {
        const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
        const dayNumber = date.getDate();
        const isToday = index === 0;
        const dateString = date.toISOString().split('T')[0];
        
        return `
            <div class="RESser-calendar-date ${isToday ? 'today' : ''}" 
                 data-date="${dateString}"
                 onclick="selectDate('${dateString}')">
                <div class="RESser-calendar-day">${dayName}</div>
                <div class="RESser-calendar-number">${dayNumber}</div>
            </div>
        `;
    }).join('');
}

function selectDate(dateString) {
    selectedDate = dateString;
    selectedTime = null;
    
    // Update UI - remove previous selections
    document.querySelectorAll('.RESser-calendar-date').forEach(el => {
        el.classList.remove('selected');
    });
    const selectedDateEl = document.querySelector(`[data-date="${dateString}"]`);
    if (selectedDateEl) {
        selectedDateEl.classList.add('selected');
    }
    
    // Hide selected datetime display when changing date
    const selectedDisplay = document.getElementById('selectedDateTimeDisplay');
    if (selectedDisplay) {
        selectedDisplay.classList.remove('show');
    }
    
    // Load available time slots
    loadTimeSlots(dateString);
}

async function loadTimeSlots(dateString) {
    const timeSlotsContainer = document.getElementById('timeSlotsContainer');
    const timeSlotsGrid = document.getElementById('timeSlotsGrid');
    
    if (!timeSlotsContainer || !timeSlotsGrid) return;
    
    const serviceId = serviceTypeSelect.value;
    
    if (!serviceId) {
        showToast('Please select a service first', 'error');
        return;
    }
    
    timeSlotsContainer.style.display = 'block';
    timeSlotsGrid.innerHTML = '<div style="grid-column: 1/-1; text-align: center; padding: 2rem; color: #6b7280;">Loading available time slots...</div>';
    
    try {
        // Call API to get available slots
        const response = await fetch(`${API_BASE_URL}/resident/available-slots/?service_id=${serviceId}&date=${dateString}`, {
            method: 'GET',
            headers: getHeaders()
        });
        
        if (!response.ok) {
            throw new Error('Failed to load time slots');
        }
        
        const result = await response.json();
        
        if (result.success && result.data && result.data.available_slots) {
            availableTimeSlots = result.data.available_slots.map(slot => ({
                time12hr: formatTimeTo12Hour(slot.time),
                time24hr: slot.time,
                available: slot.is_available
            }));
        } else {
            // Fallback to generated slots
            availableTimeSlots = generateTimeSlotsWithAvailability();
        }
        
        renderTimeSlots();
    } catch (error) {
        console.error('Error loading time slots:', error);
        
        // Fallback to generated slots
        availableTimeSlots = generateTimeSlotsWithAvailability();
        renderTimeSlots();
    }
}

function generateTimeSlotsWithAvailability() {
    const slots = [];
    // Generate slots from 9 AM to 10 PM (22:00)
    for (let hour = 9; hour <= 22; hour++) {
        const time12hr = hour > 12 ? `${hour - 12}:00 PM` : (hour === 12 ? '12:00 PM' : `${hour}:00 AM`);
        const time24hr = `${hour.toString().padStart(2, '0')}:00`;
        slots.push({ 
            time12hr, 
            time24hr,
            available: Math.random() > 0.3 // 70% availability
        });
    }
    return slots;
}

function formatTimeTo12Hour(time24) {
    const [hours, minutes] = time24.split(':');
    const hour = parseInt(hours);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
}

function renderTimeSlots() {
    const timeSlotsGrid = document.getElementById('timeSlotsGrid');
    
    if (!timeSlotsGrid) return;
    
    timeSlotsGrid.innerHTML = availableTimeSlots.map(slot => `
        <button type="button" 
                class="RESser-time-slot ${slot.available ? 'available' : 'unavailable'}"
                ${!slot.available ? 'disabled' : ''}
                onclick="${slot.available ? `selectTimeSlot('${slot.time24hr}', '${slot.time12hr}')` : ''}"
                data-time="${slot.time24hr}">
            ${slot.time12hr}
        </button>
    `).join('');
}

function selectTimeSlot(time24hr, time12hr) {
    selectedTime = time24hr;
    
    // Update UI - remove previous selections
    document.querySelectorAll('.RESser-time-slot').forEach(el => {
        el.classList.remove('selected');
    });
    const selectedTimeEl = document.querySelector(`[data-time="${time24hr}"]`);
    if (selectedTimeEl) {
        selectedTimeEl.classList.add('selected');
    }
    
    // Update selected datetime display
    const dateObj = new Date(selectedDate);
    const formattedDate = dateObj.toLocaleDateString('en-US', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    });
    
    const selectedDateTime = document.getElementById('selectedDateTime');
    const selectedDisplay = document.getElementById('selectedDateTimeDisplay');
    
    if (selectedDateTime) {
        selectedDateTime.textContent = `${formattedDate} at ${time12hr}`;
    }
    if (selectedDisplay) {
        selectedDisplay.classList.add('show');
    }
}

// =========================================
// SERVICE REQUESTS MANAGEMENT
// =========================================

// Load Service Requests from API
async function loadServiceRequests() {
    try {
        const response = await fetch(`${API_BASE_URL}/resident/requests/create/`, {
            method: 'GET',
            headers: getHeaders()
        });
        
        if (!response.ok) {
            throw new Error('Failed to load service requests');
        }
        
        const result = await response.json();
        console.log('Full API Response:', result);
        console.log('Result type:', typeof result);
        console.log('Result.data:', result.data);
        console.log('Result.data type:', typeof result.data);
        
        if (result.success && result.data) {
            console.log('Assigning to serviceRequests:', result.data.requests || result.data);
            serviceRequests = result.data.requests 
   || result.data.complaints 
   || [];

            console.log('After assignment - serviceRequests:', serviceRequests);
            console.log('Is it an array?', Array.isArray(serviceRequests));
        }
        
        updateStats();
        displayOpenRequests();
        filterRequests();
    } catch (error) {
        console.error('Error loading service requests:', error);
        showToast('Failed to load service requests', 'error');
        serviceRequests = [];
        updateStats();
        displayOpenRequests();
        filterRequests();
    }
}

// Update Statistics
function updateStats() {
    const pendingCount = serviceRequests.filter(r => r.status === 'pending').length;
    const completedCount = serviceRequests.filter(r => r.status === 'completed').length;
    
    const pendingCountEl = document.getElementById('pendingCount');
    const completedCountEl = document.getElementById('completedCount');
    
    if (pendingCountEl) pendingCountEl.textContent = pendingCount;
    if (completedCountEl) completedCountEl.textContent = completedCount;
}

// Display Open Requests
function displayOpenRequests() {
    const openRequests = serviceRequests.filter(r => 
        r.status === 'pending' || r.status === 'assigned' || r.status === 'in_progress'
    );
    
    const grid = document.getElementById('openRequestsGrid');
    const badge = document.getElementById('openRequestsBadge');
    
    if (!grid) return;
    
    if (badge) {
        badge.textContent = openRequests.length;
    }
    
    if (openRequests.length === 0) {
        grid.innerHTML = `
            <div class="RESser-empty-state">
                <i class="fas fa-inbox"></i>
                <p>No open requests</p>
            </div>
        `;
        return;
    }
    
    grid.innerHTML = openRequests.map(request => `
        <div class="RESser-request-card" onclick="viewRequestDetails('${request.id}')">
            <div class="RESser-request-header">
            <span class="RESser-request-id">#${request.request_number || request.id}</span>
            <span class="RESser-request-status RESser-status-${(request.status || 'unknown').replace('_', '')}">${(request.status || 'unknown').replace('_', ' ')}</span>
            <h4 class="RESser-request-service">${request.service_name || request.service?.name || 'N/A'}</h4>
            <p class="RESser-request-category">
                <i class="fas fa-tag"></i>
                ${request.category || request.service?.category || 'N/A'}
            </p>
            <p class="RESser-request-date">
                <i class="fas fa-calendar"></i>
                ${formatDate(request.created_at || request.date)}
            </p>
        </div>
    `).join('');
}

// Filter Requests
function filterRequests() {
    const searchTerm = searchInput.value.toLowerCase();
    const statusValue = statusFilter.value;
    
    filteredRequests = serviceRequests.filter(request => {
        const requestNumber = request.request_number || request.id || '';
        const serviceName = request.service_name || request.service?.name || '';
        const category = request.category || request.service?.category || '';
        
        const matchesSearch = 
            requestNumber.toString().toLowerCase().includes(searchTerm) ||
            serviceName.toLowerCase().includes(searchTerm) ||
            category.toLowerCase().includes(searchTerm);
        
        const matchesStatus = !statusValue || request.status === statusValue;
        
        return matchesSearch && matchesStatus;
    });
    
    sortRequests();
}

// Sort Requests
function sortRequests() {
    const sortValue = sortBy.value;
    
    switch(sortValue) {
        case 'date_desc':
            filteredRequests.sort((a, b) => new Date(b.created_at || b.date) - new Date(a.created_at || a.date));
            break;
        case 'date_asc':
            filteredRequests.sort((a, b) => new Date(a.created_at || a.date) - new Date(b.created_at || b.date));
            break;
        case 'status':
            filteredRequests.sort((a, b) => a.status.localeCompare(b.status));
            break;
    }
    
    currentPage = 1;
    displayTable();
    displayPagination();
}

// Display Table
function displayTable() {
    const tbody = document.getElementById('historyTableBody');
    
    if (!tbody) return;
    
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const pageData = filteredRequests.slice(startIndex, endIndex);
    
    if (pageData.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="RESser-table-empty">
                    <i class="fas fa-database"></i>
                    <p>No request history found</p>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = pageData.map(request => `
        <tr>
            <td><strong>#${request.request_number || request.id}</strong></td>
            <td>${request.service_name || request.service?.name || 'N/A'}</td>
            <td>${request.category || request.service?.category || 'N/A'}</td>
            <td>${formatDate(request.created_at || request.date)}</td>
           <span class="RESser-request-status RESser-status-${(request.status || 'unknown').replace('_', '')}">${(request.status || 'unknown').replace('_', ' ')}</span>
            <td>${request.vendor || request.assigned_vendor?.user?.username || 'Unassigned'}</td>
            <td>
                <button class="RESser-action-btn" onclick="viewRequestDetails('${request.id}')">
                    <i class="fas fa-eye"></i> View
                </button>
            </td>
        </tr>
    `).join('');
}

// Display Pagination
function displayPagination() {
    const pagination = document.getElementById('pagination');
    
    if (!pagination) return;
    
    const totalPages = Math.ceil(filteredRequests.length / itemsPerPage);
    
    if (totalPages <= 1) {
        pagination.innerHTML = '';
        return;
    }
    
    let html = `
        <button onclick="changePage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>
            <i class="fas fa-chevron-left"></i>
        </button>
    `;
    
    for (let i = 1; i <= totalPages; i++) {
        if (
            i === 1 || 
            i === totalPages || 
            (i >= currentPage - 1 && i <= currentPage + 1)
        ) {
            html += `
                <button onclick="changePage(${i})" ${i === currentPage ? 'class="active"' : ''}>
                    ${i}
                </button>
            `;
        } else if (i === currentPage - 2 || i === currentPage + 2) {
            html += '<span>...</span>';
        }
    }
    
    html += `
        <button onclick="changePage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>
            <i class="fas fa-chevron-right"></i>
        </button>
    `;
    
    pagination.innerHTML = html;
}

// Change Page
function changePage(page) {
    const totalPages = Math.ceil(filteredRequests.length / itemsPerPage);
    
    if (page < 1 || page > totalPages) return;
    
    currentPage = page;
    displayTable();
    displayPagination();
    
    // Scroll to table
    const tableWrapper = document.querySelector('.RESser-table-wrapper');
    if (tableWrapper) {
        tableWrapper.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'start' 
        });
    }
}

// View Request Details
async function viewRequestDetails(requestId) {
    try {
        // Try to fetch fresh details from API
        const response = await fetch(`${API_BASE_URL}/resident/service-requests/${requestId}/`, {
            method: 'GET',
            headers: getHeaders()
        });
        
        let request;
        if (response.ok) {
            const result = await response.json();
            request = result.data || result;
        } else {
            // Fallback to local data
            request = serviceRequests.find(r => r.id == requestId);
        }
        
        if (!request) {
            showToast('Request not found', 'error');
            return;
        }
        
        displayRequestDetails(request);
    } catch (error) {
        console.error('Error fetching request details:', error);
        
        // Fallback to local data
        const request = serviceRequests.find(r => r.id == requestId);
        if (request) {
            displayRequestDetails(request);
        } else {
            showToast('Failed to load request details', 'error');
        }
    }
}

function displayRequestDetails(request) {
    const detailsContent = document.getElementById('requestDetailsContent');
    
    if (!detailsContent) return;
    
    detailsContent.innerHTML = `
        <div class="RESser-detail-grid">
            <div class="RESser-detail-item">
                <div class="RESser-detail-label">Request ID</div>
                <div class="RESser-detail-value">#${request.request_number || request.id}</div>
            </div>
            <div class="RESser-detail-item">
                <div class="RESser-detail-label">Status</div>
                <div class="RESser-detail-value">
                    <span class="RESser-request-status RESser-status-${(request.status || 'unknown').replace('_', '')}">${(request.status || 'unknown').replace('_', ' ')}</span>
                </div>
            </div>
            <div class="RESser-detail-item">
                <div class="RESser-detail-label">Service</div>
                <div class="RESser-detail-value">${request.service_name || request.service?.name || 'N/A'}</div>
            </div>
            <div class="RESser-detail-item">
                <div class="RESser-detail-label">Category</div>
                <div class="RESser-detail-value">${request.category || request.service?.category || 'N/A'}</div>
            </div>
            <div class="RESser-detail-item">
                <div class="RESser-detail-label">Date Requested</div>
                <div class="RESser-detail-value">${formatDate(request.created_at || request.date)}</div>
            </div>
            <div class="RESser-detail-item">
                <div class="RESser-detail-label">Preferred Date</div>
                <div class="RESser-detail-value">${formatDate(request.preferred_date)}</div>
            </div>
            <div class="RESser-detail-item">
                <div class="RESser-detail-label">Preferred Time</div>
                <div class="RESser-detail-value">${request.preferred_time_slot || request.scheduled_time || 'N/A'}</div>
            </div>
            <div class="RESser-detail-item">
                <div class="RESser-detail-label">Vendor</div>
                <div class="RESser-detail-value">${request.vendor || request.assigned_vendor?.user?.username || 'Not Assigned'}</div>
            </div>
            <div class="RESser-detail-item RESser-detail-full">
                <div class="RESser-detail-label">Description</div>
                <div class="RESser-detail-value">${request.description || 'N/A'}</div>
            </div>
            ${request.location_details ? `
                <div class="RESser-detail-item RESser-detail-full">
                    <div class="RESser-detail-label">Location Details</div>
                    <div class="RESser-detail-value">${request.location_details}</div>
                </div>
            ` : ''}
            ${request.special_instructions ? `
                <div class="RESser-detail-item RESser-detail-full">
                    <div class="RESser-detail-label">Special Instructions</div>
                    <div class="RESser-detail-value">${request.special_instructions}</div>
                </div>
            ` : ''}
        </div>
        ${request.status === 'pending' || request.status === 'assigned' ? `
            <div class="RESser-modal-actions">
                <button class="RESser-btn-secondary" onclick="cancelRequest('${request.id}')">
                    <i class="fas fa-times-circle"></i> Cancel Request
                </button>
            </div>
        ` : ''}
    `;
    
    viewDetailsModal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

// Handle Create Service - INTEGRATED WITH API
async function handleCreateService(e) {
    e.preventDefault();
    
    // Validate date and time selection
    if (!selectedDate || !selectedTime) {
        showToast('Please select preferred date and time', 'error');
        return;
    }
    
    // Prepare form data according to API requirements
    const formData = {
        service_id: serviceTypeSelect.value,
        description: document.getElementById('serviceDescription').value,
        priority: 'low', // Default priority, you can add a selector if needed
        preferred_date: selectedDate,
        preferred_time: selectedTime,
        location_details: '', // Add field if needed
        special_instructions: '' // Add field if needed
    };
    
    // Show loading state
    const submitBtn = createServiceForm.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Creating...`;
    
    try {
        const response = await fetch(`${API_BASE_URL}/resident/requests/create/`, {
            method: 'POST',
            headers: getHeaders(),
            body: JSON.stringify(formData)
        });
        
        const result = await response.json();
        
        if (!response.ok || !result.success) {
            throw new Error(result.message || result.error?.details || 'Failed to create service request');
        }
        
        // Success
        showToast(result.message || 'Service request created successfully!', 'success');
        closeCreateModal();
        
        // Reload service requests
        await loadServiceRequests();
        
    } catch (error) {
        console.error('Error creating service request:', error);
        showToast(error.message || 'Failed to create service request', 'error');
    } finally {
        // Reset button state
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}
// =========================================
// UTILITY FUNCTIONS
// =========================================

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    if (isNaN(date)) return 'N/A';
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return date.toLocaleDateString('en-US', options);
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `RESser-toast ${type}`;
    toast.innerHTML = `
        <i class="RESser-toast-icon fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i>
        <span class="RESser-toast-message">${message}</span>
    `;
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'toastSlideOut 0.3s ease';
        setTimeout(() => {
            document.body.removeChild(toast);
        }, 300);
    }, 3000);
}
