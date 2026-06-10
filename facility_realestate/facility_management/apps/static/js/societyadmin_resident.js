// =========================================
// SOCIETY ADMIN RESIDENTS PAGE - JAVASCRIPT
// =========================================

// API Configuration
const API_BASE_URL = '/core';

// State Management
let residents = [];
let filteredResidents = [];
let currentPage = 1;
const itemsPerPage = 10;
let isEditMode = false;
let currentResidentId = null;

// DOM Elements
const createResidentBtn = document.getElementById('createResidentBtn');
const residentModal = document.getElementById('residentModal');
const viewDetailsModal = document.getElementById('viewDetailsModal');
const closeModalBtn = document.getElementById('closeModalBtn');
const cancelModalBtn = document.getElementById('cancelModalBtn');
const closeDetailsModalBtn = document.getElementById('closeDetailsModalBtn');
const residentForm = document.getElementById('residentForm');
const searchInput = document.getElementById('searchInput');
const ownershipFilter = document.getElementById('ownershipFilter');
const towerFilter = document.getElementById('towerFilter');
const sortBy = document.getElementById('sortBy');

// Initialize
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
    loadResidents();
});

// =========================================
// EVENT LISTENERS
// =========================================
function showConfirmDialog(title, message, onConfirm) {
    const existing = document.getElementById('custom-confirm-dialog');
    if (existing) existing.remove();
    
    const dialog = document.createElement('div');
    dialog.id = 'custom-confirm-dialog';
    dialog.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10001;
        animation: fadeIn 0.2s ease;
    `;
    
    const dialogBox = document.createElement('div');
    dialogBox.style.cssText = `
        background: white;
        border-radius: 12px;
        padding: 24px;
        max-width: 450px;
        width: 90%;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
        animation: slideInDown 0.3s ease;
    `;
    
    dialogBox.innerHTML = `
        <div style="display: flex; align-items: center; gap: 16px; margin-bottom: 16px;">
            <div style="width: 48px; height: 48px; border-radius: 50%; background: #fef2f2; display: flex; align-items: center; justify-content: center;">
                <i class="fas fa-exclamation-triangle" style="color: #dc2626; font-size: 24px;"></i>
            </div>
            <h3 style="margin: 0; font-size: 20px; font-weight: 600; color: #1f2937;">${title}</h3>
        </div>
        <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin-bottom: 24px;">${message}</p>
        <div style="display: flex; justify-content: flex-end; gap: 12px;">
            <button id="confirm-cancel-btn" style="
                padding: 10px 24px;
                border: 1px solid #d1d5db;
                background: white;
                color: #6b7280;
                border-radius: 6px;
                font-size: 14px;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.2s;
            ">Cancel</button>
            <button id="confirm-action-btn" style="
                padding: 10px 24px;
                border: none;
                background: #dc2626;
                color: white;
                border-radius: 6px;
                font-size: 14px;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.2s;
            ">Confirm</button>
        </div>
    `;
    
    dialog.appendChild(dialogBox);
    document.body.appendChild(dialog);
    
    const cancelBtn = dialogBox.querySelector('#confirm-cancel-btn');
    const actionBtn = dialogBox.querySelector('#confirm-action-btn');
    
    actionBtn.addEventListener('mouseenter', () => actionBtn.style.background = '#b91c1c');
    actionBtn.addEventListener('mouseleave', () => actionBtn.style.background = '#dc2626');
    cancelBtn.addEventListener('mouseenter', () => cancelBtn.style.background = '#f3f4f6');
    cancelBtn.addEventListener('mouseleave', () => cancelBtn.style.background = 'white');
    
    cancelBtn.addEventListener('click', () => dialog.remove());
    actionBtn.addEventListener('click', () => {
        dialog.remove();
        onConfirm();
    });
    
    dialog.addEventListener('click', (e) => {
        if (e.target === dialog) dialog.remove();
    });
}
function showErrorDialog(title, message) {
    // Remove any existing dialog
    const existing = document.getElementById('custom-error-dialog');
    if (existing) existing.remove();
    
    // Create dialog overlay
    const dialog = document.createElement('div');
    dialog.id = 'custom-error-dialog';
    dialog.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10001;
        animation: fadeIn 0.2s ease;
    `;
    
    // Create dialog box
    const dialogBox = document.createElement('div');
    dialogBox.style.cssText = `
        background: white;
        border-radius: 12px;
        padding: 24px;
        max-width: 450px;
        width: 90%;
        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
        animation: slideInDown 0.3s ease;
    `;
    
    dialogBox.innerHTML = `
        <div style="display: flex; align-items: center; gap: 16px; margin-bottom: 16px;">
            <div style="width: 48px; height: 48px; border-radius: 50%; background: #fef2f2; display: flex; align-items: center; justify-content: center;">
                <i class="fas fa-times-circle" style="color: #dc2626; font-size: 24px;"></i>
            </div>
            <h3 style="margin: 0; font-size: 20px; font-weight: 600; color: #1f2937;">${title}</h3>
        </div>
        <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin-bottom: 24px;">${message}</p>
        <div style="display: flex; justify-content: flex-end;">
            <button id="error-ok-btn" style="
                padding: 10px 24px;
                border: none;
                background: #dc2626;
                color: white;
                border-radius: 6px;
                font-size: 14px;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.2s;
            ">OK</button>
        </div>
    `;
    
    dialog.appendChild(dialogBox);
    document.body.appendChild(dialog);
    
    // Add hover effect
    const okBtn = dialogBox.querySelector('#error-ok-btn');
    okBtn.addEventListener('mouseenter', () => {
        okBtn.style.background = '#b91c1c';
    });
    okBtn.addEventListener('mouseleave', () => {
        okBtn.style.background = '#dc2626';
    });
    
    // Handle OK button click
    okBtn.addEventListener('click', () => {
        dialog.remove();
    });
    
    // Close on backdrop click
    dialog.addEventListener('click', (e) => {
        if (e.target === dialog) {
            dialog.remove();
        }
    });
}
// Show notification function
function showNotification(message, type = 'info') {
    const existing = document.querySelector('.ser-notification');
    if (existing) existing.remove();
    
    const notification = document.createElement('div');
    notification.className = `ser-notification ser-notification-${type}`;
    
    const icon = type === 'success' ? 'check-circle' : 
                 type === 'error' ? 'exclamation-circle' : 'info-circle';
    
    notification.innerHTML = `
        <i class="fas fa-${icon}"></i>
        <span>${message}</span>
    `;
    
    Object.assign(notification.style, {
        position: 'fixed',
        top: '20px',
        right: '20px',
        padding: '16px 24px',
        background: type === 'success' ? '#48bb78' : 
                   type === 'error' ? '#f56565' : '#4299e1',
        color: 'white',
        borderRadius: '8px',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
        zIndex: '10000',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        fontSize: '14px',
        fontWeight: '500',
        animation: 'slideInRight 0.3s ease'
    });
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}
// Show loading spinner
function showLoading(show = true) {
    let loader = document.getElementById('services-loader');
    
    if (show && !loader) {
        loader = document.createElement('div');
        loader.id = 'services-loader';
        loader.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: white;
            padding: 30px;
            border-radius: 12px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.15);
            z-index: 9999;
            text-align: center;
        `;
        loader.innerHTML = `
            <i class="fas fa-spinner fa-spin" style="font-size: 32px; color: #4299e1;"></i>
            <p style="margin-top: 15px; color: #4a5568;">Loading...</p>
        `;
        document.body.appendChild(loader);
    } else if (!show && loader) {
        loader.remove();
    }
}
function initializeEventListeners() {
    // Modal controls
    createResidentBtn?.addEventListener('click', () => openResidentModal(false));
    closeModalBtn?.addEventListener('click', closeResidentModal);
    cancelModalBtn?.addEventListener('click', closeResidentModal);
    closeDetailsModalBtn?.addEventListener('click', closeDetailsModal);
    
    // Close modal on outside click
    residentModal?.addEventListener('click', function(e) {
        if (e.target === residentModal) {
            closeResidentModal();
        }
    });
    
    viewDetailsModal?.addEventListener('click', function(e) {
        if (e.target === viewDetailsModal) {
            closeDetailsModal();
        }
    });
    
    // Form submission
    residentForm?.addEventListener('submit', handleResidentSubmit);
    
    // Search and filters
    searchInput?.addEventListener('input', debounce(filterResidents, 300));
    ownershipFilter?.addEventListener('change', filterResidents);
    towerFilter?.addEventListener('change', filterResidents);
    sortBy?.addEventListener('change', sortResidents);
}

// =========================================
// MODAL FUNCTIONS
// =========================================

function openResidentModal(editMode = false, residentData = null) {
    isEditMode = editMode;
    const modalTitle = document.getElementById('modalTitle');
    const accountInfoSection = document.getElementById('accountInfoSection');
    const usernameField = document.getElementById('username');
    const passwordField = document.getElementById('password');
    
    if (editMode && residentData) {
        modalTitle.innerHTML = '<i class="fas fa-user-edit"></i> Edit Resident';
        currentResidentId = residentData.id;
        populateForm(residentData);
        
        // Hide account section in edit mode
        if (accountInfoSection) {
            accountInfoSection.style.display = 'none';
        }
        // Remove required attribute for edit mode
        if (usernameField) usernameField.removeAttribute('required');
        if (passwordField) passwordField.removeAttribute('required');
    } else {
        modalTitle.innerHTML = '<i class="fas fa-user-plus"></i> Add New Resident';
        currentResidentId = null;
        residentForm.reset();
        
        // Show account section in create mode
        if (accountInfoSection) {
            accountInfoSection.style.display = 'block';
        }
        // Add required attribute for create mode
        if (usernameField) usernameField.setAttribute('required', 'required');
        if (passwordField) passwordField.setAttribute('required', 'required');
    }
    
    residentModal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeResidentModal() {
    residentModal.classList.remove('active');
    document.body.style.overflow = '';
    residentForm.reset();
    isEditMode = false;
    currentResidentId = null;
}

function closeDetailsModal() {
    viewDetailsModal.classList.remove('active');
    document.body.style.overflow = '';
}

function populateForm(resident) {
    document.getElementById('residentId').value = resident.id;
    document.getElementById('firstName').value = resident.user.first_name || '';
    document.getElementById('lastName').value = resident.user.last_name || '';
    document.getElementById('email').value = resident.user.email || '';
    document.getElementById('phoneNumber').value = resident.user.phone_number || '';
    document.getElementById('flatNumber').value = resident.flat_number || '';
    document.getElementById('tower').value = resident.tower || '';
    document.getElementById('floor').value = resident.floor || '';
    document.getElementById('isOwner').value = resident.is_owner.toString();
    document.getElementById('moveInDate').value = resident.move_in_date || '';
    document.getElementById('emergencyContactName').value = resident.emergency_contact_name || '';
    document.getElementById('emergencyContactPhone').value = resident.emergency_contact_phone || '';
}

// =========================================
// API HELPER FUNCTIONS
// =========================================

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

function getAccessToken() {
    return localStorage.getItem('authToken') || getCookie('authToken')||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0b2tlbl90eXBlIjoiYWNjZXNzIiwiZXhwIjoxNzYxNzM0Mjk4LCJpYXQiOjE3NjE3MzA2OTgsImp0aSI6ImM5OTBkM2IyMzczYjQwOWQ4YTJlODU4MzQ4ZjZjMjA2IiwidXNlcl9pZCI6IjMxIn0.Lee5j-8zUhYwgh658IkmiWC0eblqV0yxfpipYRwBfls";
}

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

// =========================================
// DATA LOADING FUNCTIONS
// =========================================

async function loadResidents() {
    try {
        const response = await fetch(`${API_BASE_URL}/society-admin/residents/`, {
            method: 'GET',
            headers: getHeaders()
        });
        
        if (!response.ok) {
            throw new Error('Failed to load residents');
        }
        
        const result = await response.json();
        
        if (result.success && result.data) {
            residents = result.data;
            updateStats();
            populateTowerFilter();
            filterResidents();
        } else {
            throw new Error(result.message || 'Failed to load residents');
        }
    } catch (error) {
        console.error('Error loading residents:', error);
        showToast('Failed to load residents', 'error');
        residents = [];
        updateStats();
        displayTable();
    }
}

// =========================================
// STATISTICS & UI UPDATES
// =========================================

function updateStats() {
    const totalResidents = residents.length;
    const totalTenants = residents.filter(r => !r.is_owner).length;
    
    const totalResidentsEl = document.getElementById('totalResidentsCount');
    const totalTenantsEl = document.getElementById('totalTenantsCount');
    const badgeEl = document.getElementById('residentsCountBadge');
    
    if (totalResidentsEl) totalResidentsEl.textContent = totalResidents;
    if (totalTenantsEl) totalTenantsEl.textContent = totalTenants;
    if (badgeEl) badgeEl.textContent = totalResidents;
}

function populateTowerFilter() {
    const towers = [...new Set(residents.map(r => r.tower).filter(t => t))];
    
    towerFilter.innerHTML = '<option value="">All Towers</option>';
    towers.forEach(tower => {
        const option = document.createElement('option');
        option.value = tower;
        option.textContent = tower;
        towerFilter.appendChild(option);
    });
}

// =========================================
// FILTERING & SORTING
// =========================================

function filterResidents() {
    const searchTerm = searchInput.value.toLowerCase();
    const ownershipValue = ownershipFilter.value;
    const towerValue = towerFilter.value;
    
    filteredResidents = residents.filter(resident => {
        const fullName = `${resident.user.first_name || ''} ${resident.user.last_name || ''}`.toLowerCase();
        const email = (resident.user.email || '').toLowerCase();
        const flatNumber = (resident.flat_number || '').toLowerCase();
        const username = (resident.user.username || '').toLowerCase();
        
        const matchesSearch = 
            fullName.includes(searchTerm) ||
            email.includes(searchTerm) ||
            flatNumber.includes(searchTerm) ||
            username.includes(searchTerm);
        
        const matchesOwnership = !ownershipValue || 
            resident.is_owner.toString() === ownershipValue;
        
        const matchesTower = !towerValue || resident.tower === towerValue;
        
        return matchesSearch && matchesOwnership && matchesTower;
    });
    
    sortResidents();
}

function sortResidents() {
    const sortValue = sortBy.value;
    
    switch(sortValue) {
        case 'created_at_desc':
            filteredResidents.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            break;
        case 'created_at_asc':
            filteredResidents.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
            break;
        case 'name_asc':
            filteredResidents.sort((a, b) => {
                const nameA = `${a.user.first_name} ${a.user.last_name}`.toLowerCase();
                const nameB = `${b.user.first_name} ${b.user.last_name}`.toLowerCase();
                return nameA.localeCompare(nameB);
            });
            break;
        case 'flat_asc':
            filteredResidents.sort((a, b) => {
                const flatA = a.flat_number || '';
                const flatB = b.flat_number || '';
                return flatA.localeCompare(flatB, undefined, { numeric: true });
            });
            break;
    }
    
    currentPage = 1;
    displayTable();
    displayPagination();
}

// =========================================
// TABLE DISPLAY
// =========================================

function displayTable() {
    const tbody = document.getElementById('residentsTableBody');
    
    if (!tbody) return;
    
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const pageData = filteredResidents.slice(startIndex, endIndex);
    
    if (pageData.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="SAres-table-empty">
                    <i class="fas fa-users"></i>
                    <p>No residents found</p>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = pageData.map(resident => `
        <tr>
            <td>
                <div class="SAres-resident-name">
                    <i class="fas fa-user-circle"></i>
                    <span>${resident.user.first_name || ''} ${resident.user.last_name || ''}</span>
                </div>
            </td>
            <td>
                <div class="SAres-contact-info">
                    <div><i class="fas fa-envelope"></i> ${resident.user.email || 'N/A'}</div>
                    <div><i class="fas fa-phone"></i> ${resident.user.phone_number || 'N/A'}</div>
                </div>
            </td>
            <td><strong>${resident.flat_number || 'N/A'}</strong></td>
            <td>${resident.tower || 'N/A'}</td>
            <td>${resident.floor || 'N/A'}</td>
            <td>
                <span class="SAres-type-badge ${resident.is_owner ? 'owner' : 'tenant'}">
                    ${resident.is_owner ? 'Owner' : 'Tenant'}
                </span>
            </td>
            <td>${formatDate(resident.move_in_date) || 'N/A'}</td>
            <td>
                <div class="SAres-action-buttons">
                    <button class="SAres-action-btn view" onclick="viewResidentDetails(${resident.id})" title="View Details">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="SAres-action-btn edit" onclick='editResident(${JSON.stringify(resident).replace(/'/g, "&apos;")})' title="Edit">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="SAres-action-btn delete" onclick="deleteResident(${resident.id})" title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

// =========================================
// PAGINATION
// =========================================

function displayPagination() {
    const pagination = document.getElementById('pagination');
    
    if (!pagination) return;
    
    const totalPages = Math.ceil(filteredResidents.length / itemsPerPage);
    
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

function changePage(page) {
    const totalPages = Math.ceil(filteredResidents.length / itemsPerPage);
    
    if (page < 1 || page > totalPages) return;
    
    currentPage = page;
    displayTable();
    displayPagination();
    
    // Scroll to table
    const tableWrapper = document.querySelector('.SAres-table-wrapper');
    if (tableWrapper) {
        tableWrapper.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

// =========================================
// CRUD OPERATIONS
// =========================================

async function handleResidentSubmit(e) {
    e.preventDefault();
    
    // Base form data
    const formData = {
        first_name: document.getElementById('firstName').value.trim(),
        last_name: document.getElementById('lastName').value.trim(),
        email: document.getElementById('email').value.trim(),
        phone_number: document.getElementById('phoneNumber').value.trim() || '',
        flat_number: document.getElementById('flatNumber').value.trim(),
        tower: document.getElementById('tower').value.trim() || '',
        floor: document.getElementById('floor').value.trim() || '',
        is_owner: document.getElementById('isOwner').value === 'true',
        move_in_date: document.getElementById('moveInDate').value || null,
        emergency_contact_name: document.getElementById('emergencyContactName').value.trim() || '',
        emergency_contact_phone: document.getElementById('emergencyContactPhone').value.trim() || ''
    };
    
    if (residents.length > 0 && residents[0].society) {
        formData.society = residents[0].society.id;
    }
    
    // Add username and password only for create mode
    if (!isEditMode) {
        formData.username = document.getElementById('username').value.trim();
        formData.password = document.getElementById('password').value;
        
        if (!formData.username) {
            showNotification('Username is required', 'error');
            return;
        }
        
        if (!formData.password || formData.password.length < 8) {
            showNotification('Password must be at least 8 characters', 'error');
            return;
        }
    }
    
    const submitBtn = residentForm.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${isEditMode ? 'Updating...' : 'Creating...'}`;
    
    try {
        const url = isEditMode 
            ? `${API_BASE_URL}/app-admin/residents/${currentResidentId}/update/`
            : `${API_BASE_URL}/app-admin/residents/create/`;
        
        const method = isEditMode ? 'PATCH' : 'POST';
        
        const response = await fetch(url, {
            method: method,
            headers: getHeaders(),
            body: JSON.stringify(formData)
        });
        
        const result = await response.json();
        
        if (!response.ok) {
            // Parse DRF error responses
            let errorMessage = 'Operation failed';
            
            if (result) {
                const errorMessages = [];
                
                // Handle different error response formats
                
                // Format 1: {success: false, error: {...}, message: "..."}
                if (result.error && typeof result.error === 'object') {
                    for (const [field, messages] of Object.entries(result.error)) {
                        if (Array.isArray(messages)) {
                            errorMessages.push(...messages);
                        } else if (typeof messages === 'string') {
                            errorMessages.push(messages);
                        } else if (typeof messages === 'object') {
                            // Nested errors
                            for (const [nestedField, nestedMessages] of Object.entries(messages)) {
                                if (Array.isArray(nestedMessages)) {
                                    errorMessages.push(...nestedMessages);
                                } else {
                                    errorMessages.push(String(nestedMessages));
                                }
                            }
                        }
                    }
                }
                
                // Format 2: Direct field errors {field: ["error"], field2: ["error2"]}
                else if (typeof result === 'object' && !result.success) {
                    for (const [field, messages] of Object.entries(result)) {
                        // Skip non-error fields
                        if (field === 'success' || field === 'message') continue;
                        
                        if (Array.isArray(messages)) {
                            // Add field name for context
                            const fieldName = field.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
                            errorMessages.push(...messages.map(msg => `${fieldName}: ${msg}`));
                        } else if (typeof messages === 'string') {
                            errorMessages.push(messages);
                        } else if (typeof messages === 'object') {
                            // Handle nested object errors
                            errorMessages.push(JSON.stringify(messages));
                        }
                    }
                }
                
                // Format 3: {detail: "error message"}
                if (result.detail) {
                    errorMessages.push(result.detail);
                }
                
                // Format 4: {message: "error message"}
                if (result.message && !result.success) {
                    errorMessages.push(result.message);
                }
                
                // Format 5: {non_field_errors: ["error"]}
                if (result.non_field_errors && Array.isArray(result.non_field_errors)) {
                    errorMessages.push(...result.non_field_errors);
                }
                
                if (errorMessages.length > 0) {
                    errorMessage = errorMessages.join(', ');
                }
            }
            
            throw new Error(errorMessage);
        }
        
        // Success - show message
        const successMessage = result.message || result.detail || `Resident ${isEditMode ? 'updated' : 'created'} successfully!`;
        showNotification(successMessage, 'success');
        closeResidentModal();
        await loadResidents();
        
    } catch (error) {
        console.error('Error saving resident:', error);
        showNotification(error.message || 'Failed to save resident', 'error');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
    }
}

function editResident(resident) {
    openResidentModal(true, resident);
}

async function deleteResident(residentId) {
    showConfirmDialog(
        'Delete Resident',
        'Are you sure you want to delete this resident? This action cannot be undone.',
        async () => {
            try {
                const response = await fetch(`${API_BASE_URL}/app-admin/residents/${residentId}/delete/`, {
                    method: 'DELETE',
                    headers: getHeaders()
                });
                
                if (response.ok || response.status === 204) {
                    showNotification('Resident deleted successfully', 'success');
                    await loadResidents();
                } else {
                    const result = await response.json().catch(() => ({}));
                    throw new Error(result.detail || result.message || 'Failed to delete resident');
                }
                
            } catch (error) {
                console.error('Error deleting resident:', error);
                showNotification(error.message || 'Failed to delete resident', 'error');
            }
        }
    );
}

async function viewResidentDetails(residentId) {
    const resident = residents.find(r => r.id === residentId);
    
    if (!resident) {
        showToast('Resident not found', 'error');
        return;
    }
    
    const detailsContent = document.getElementById('residentDetailsContent');
    
    if (!detailsContent) return;
    
    detailsContent.innerHTML = `
        <div class="SAres-detail-grid">
            <div class="SAres-detail-section">
                <h4 class="SAres-detail-section-title">Personal Information</h4>
                <div class="SAres-detail-item">
                    <div class="SAres-detail-label">Full Name</div>
                    <div class="SAres-detail-value">${resident.user.first_name || ''} ${resident.user.last_name || ''}</div>
                </div>
                <div class="SAres-detail-item">
                    <div class="SAres-detail-label">Username</div>
                    <div class="SAres-detail-value">${resident.user.username || 'N/A'}</div>
                </div>
                <div class="SAres-detail-item">
                    <div class="SAres-detail-label">Email</div>
                    <div class="SAres-detail-value">${resident.user.email || 'N/A'}</div>
                </div>
                <div class="SAres-detail-item">
                    <div class="SAres-detail-label">Phone Number</div>
                    <div class="SAres-detail-value">${resident.user.phone_number || 'N/A'}</div>
                </div>
            </div>

            <div class="SAres-detail-section">
                <h4 class="SAres-detail-section-title">Residence Information</h4>
                <div class="SAres-detail-item">
                    <div class="SAres-detail-label">Flat Number</div>
                    <div class="SAres-detail-value"><strong>${resident.flat_number || 'N/A'}</strong></div>
                </div>
                <div class="SAres-detail-item">
                    <div class="SAres-detail-label">Tower</div>
                    <div class="SAres-detail-value">${resident.tower || 'N/A'}</div>
                </div>
                <div class="SAres-detail-item">
                    <div class="SAres-detail-label">Floor</div>
                    <div class="SAres-detail-value">${resident.floor || 'N/A'}</div>
                </div>
                <div class="SAres-detail-item">
                    <div class="SAres-detail-label">Ownership Type</div>
                    <div class="SAres-detail-value">
                        <span class="SAres-type-badge ${resident.is_owner ? 'owner' : 'tenant'}">
                            ${resident.is_owner ? 'Owner' : 'Tenant'}
                        </span>
                    </div>
                </div>
                <div class="SAres-detail-item">
                    <div class="SAres-detail-label">Move-in Date</div>
                    <div class="SAres-detail-value">${formatDate(resident.move_in_date) || 'N/A'}</div>
                </div>
            </div>

            <div class="SAres-detail-section">
                <h4 class="SAres-detail-section-title">Emergency Contact</h4>
                <div class="SAres-detail-item">
                    <div class="SAres-detail-label">Contact Name</div>
                    <div class="SAres-detail-value">${resident.emergency_contact_name || 'N/A'}</div>
                </div>
                <div class="SAres-detail-item">
                    <div class="SAres-detail-label">Contact Phone</div>
                    <div class="SAres-detail-value">${resident.emergency_contact_phone || 'N/A'}</div>
                </div>
            </div>

            <div class="SAres-detail-section">
                <h4 class="SAres-detail-section-title">Additional Information</h4>
                <div class="SAres-detail-item">
                    <div class="SAres-detail-label">Society</div>
                    <div class="SAres-detail-value">${resident.society.name || 'N/A'}</div>
                </div>
                <div class="SAres-detail-item">
                    <div class="SAres-detail-label">Registered On</div>
                    <div class="SAres-detail-value">${formatDate(resident.created_at)}</div>
                </div>
            </div>
        </div>
        
        <div class="SAres-modal-actions">
            <button class="SAres-btn-secondary" onclick="closeDetailsModal()">
                <i class="fas fa-times"></i> Close
            </button>
            <button class="SAres-btn-primary" onclick='editResident(${JSON.stringify(resident).replace(/'/g, "&apos;")})'>
                <i class="fas fa-edit"></i> Edit Resident
            </button>
        </div>
    `;
    
    viewDetailsModal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

// =========================================
// UTILITY FUNCTIONS
// =========================================

function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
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
    // Remove any existing toasts
    const existingToasts = document.querySelectorAll('.SAres-toast');
    existingToasts.forEach(toast => toast.remove());
    
    const toast = document.createElement('div');
    toast.className = `SAres-toast ${type}`;
    toast.innerHTML = `
        <i class="SAres-toast-icon fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i>
        <span class="SAres-toast-message">${message}</span>
    `;
    
    document.body.appendChild(toast);
    
    // Trigger animation
    setTimeout(() => {
        toast.classList.add('show');
    }, 10);
    
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => {
            if (toast.parentNode) {
                document.body.removeChild(toast);
            }
        }, 300);
    }, 3000);
}