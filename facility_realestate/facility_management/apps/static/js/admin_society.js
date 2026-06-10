// ============================================
// SOCIETY MANAGEMENT JAVASCRIPT
// ============================================
let allSocieties = [];

// Get CSRF token from cookies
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

// Get auth token
function getAuthToken() {
    return localStorage.getItem('authToken') || getCookie('authToken') || 
           "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0b2tlbl90eXBlIjoiYWNjZXNzIiwiZXhwIjoxNzYxODIyNzI2LCJpYXQiOjE3NjE4MTkxMjYsImp0aSI6IjQ0NzNiY2M5YTI3MTQ3N2Y4MWZmNTk0ZmVkYjdiNzU0IiwidXNlcl9pZCI6IjEifQ.r-j8Bq2G0O6BwDFP1izRQg4y1i9UHmlsbgxiufkvOm4";
}

// Show notification function
function showNotification(message, type = 'info') {
    const existing = document.querySelector('.soc-notification');
    if (existing) existing.remove();
    
    const notification = document.createElement('div');
    notification.className = `soc-notification soc-notification-${type}`;
    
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

// Toggle password visibility
function togglePassword(inputId) {
    const input = document.getElementById(inputId);
    const icon = event.currentTarget.querySelector('i');
    
    if (input.type === 'password') {
        input.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    } else {
        input.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
}

// Format date
function formatDate(dateString) {
    const date = new Date(dateString);
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return date.toLocaleDateString('en-US', options);
}

// Format time
function formatTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: true
    });
}

// Generate next registration number
function generateRegistrationNumber() {
    if (allSocieties.length === 0) {
        return 'REG-001';
    }
    
    // Extract numbers from existing registration numbers
    const regNumbers = allSocieties
        .map(s => s.registration_number)
        .filter(reg => reg && reg.startsWith('REG-'))
        .map(reg => parseInt(reg.replace('REG-', '')))
        .filter(num => !isNaN(num));
    
    const maxNumber = regNumbers.length > 0 ? Math.max(...regNumbers) : 0;
    const nextNumber = maxNumber + 1;
    
    return `REG-${String(nextNumber).padStart(3, '0')}`;
}

// Create society row HTML
function createSocietyRow(society) {
    let adminName = 'No Admin';
    let adminEmail = 'N/A';
    let adminPhone = 'N/A';
    
    if (society.society_admin_info) {
        const admin = society.society_admin_info;
        adminName = admin.full_name && admin.full_name.trim() ? 
                   admin.full_name : 
                   (admin.username || 'No Admin');
        adminEmail = admin.email || 'N/A';
        adminPhone = admin.phone_number || 'N/A';
    }
    
    const location = society.city && society.state ? 
                    `${society.city}, ${society.state}` : 
                    (society.address || 'No location');
    
    return `
        <tr class="soc-row" data-society-id="${society.id}">
            <td class="soc-td">
                <div class="soc-society-info">
                    <div class="soc-society-icon">
                        <i class="fas fa-building"></i>
                    </div>
                    <div class="soc-society-details">
                        <span class="soc-society-name">${society.name}</span>
                        <span class="soc-society-location">
                            <i class="fas fa-map-marker-alt"></i>
                            ${location}
                        </span>
                    </div>
                </div>
            </td>
            <td class="soc-td">
                ${society.website ? 
                    `<a href="${society.website}" target="_blank" class="soc-website-link">
                        <i class="fas fa-external-link-alt"></i>
                        ${society.website.replace(/^https?:\/\//, '')}
                    </a>` : 
                    '<span class="soc-no-website">No website</span>'
                }
            </td>
            <td class="soc-td">
                <div class="soc-contact-info">
                    <span class="soc-contact-item">
                        <i class="fas fa-phone"></i>
                        ${society.phone_number || 'N/A'}
                    </span>
                    <span class="soc-contact-item">
                        <i class="fas fa-envelope"></i>
                        ${society.email || 'N/A'}
                    </span>
                </div>
            </td>
            <td class="soc-td">
                <div class="soc-admin-badge">
                    <div class="soc-admin-avatar">
                        <i class="fas fa-user"></i>
                    </div>
                    <div class="soc-admin-info">
                        <span class="soc-admin-name">${adminName}</span>
                    </div>
                </div>
            </td>
            <td class="soc-td">
                <div class="soc-date-info">
                    <span class="soc-date">${formatDate(society.created_at)}</span>
                    <span class="soc-time">${formatTime(society.created_at)}</span>
                </div>
            </td>
            <td class="soc-td soc-actions">
                <button class="soc-action-btn soc-view-btn" title="View Details" onclick="viewSociety(${society.id})">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="soc-action-btn soc-edit-btn" title="Edit" onclick="editSociety(${society.id})">
                    <i class="fas fa-pen"></i>
                </button>
                <button class="soc-action-btn soc-delete-btn" title="Delete" onclick="deleteSociety(${society.id})">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `;
}

// ============================================
// FILTERING AND SEARCH FUNCTIONALITY
// ============================================

// Debounce function for search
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

// Apply filters and display societies
function applyFiltersAndDisplay() {
    const tbody = document.querySelector('.soc-tbody');
    if (!tbody) return;
    
    const searchTerm = document.getElementById('ASer-searchInput')?.value.toLowerCase() || '';
    const sortBy = document.getElementById('ASer-sortBy')?.value || 'name';
    
    // Filter societies based on search
    let filteredSocieties = allSocieties.filter(society => {
        const name = society.name?.toLowerCase() || '';
        const city = society.city?.toLowerCase() || '';
        const state = society.state?.toLowerCase() || '';
        const address = society.address?.toLowerCase() || '';
        const adminName = society.society_admin_info?.full_name?.toLowerCase() || 
                         society.society_admin_info?.username?.toLowerCase() || '';
        const website = society.website?.toLowerCase() || '';
        const regNum = society.registration_number?.toLowerCase() || '';
        
        return name.includes(searchTerm) || 
               city.includes(searchTerm) || 
               state.includes(searchTerm) ||
               address.includes(searchTerm) ||
               adminName.includes(searchTerm) ||
               website.includes(searchTerm) ||
               regNum.includes(searchTerm);
    });
    
    // Sort societies
    filteredSocieties.sort((a, b) => {
        switch(sortBy) {
            case 'name':
                return (a.name || '').localeCompare(b.name || '');
            case 'created':
                return new Date(b.created_at) - new Date(a.created_at);
            case 'vendors': // Sort by admin availability
                const aHasAdmin = a.society_admin_info ? 1 : 0;
                const bHasAdmin = b.society_admin_info ? 1 : 0;
                return bHasAdmin - aHasAdmin;
            default:
                return 0;
        }
    });
    
    // Display filtered and sorted societies
    tbody.innerHTML = '';
    
    if (filteredSocieties.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 40px;">
                    <i class="fas fa-search" style="font-size: 24px; color: #9ca3af;"></i>
                    <p style="margin-top: 12px; color: #6b7280;">No societies found matching your criteria</p>
                </td>
            </tr>
        `;
    } else {
        filteredSocieties.forEach(society => {
            tbody.innerHTML += createSocietyRow(society);
        });
    }
    
    // Update stats
    updateStats(filteredSocieties);
}

// Update statistics
function updateStats(societies) {
    // Total societies
    const totalElement = document.getElementById('ASer-totalServices');
    if (totalElement) {
        totalElement.textContent = societies.length;
    }
    
    // Unique cities (as categories proxy)
    const uniqueCities = new Set(societies.map(s => s.city).filter(Boolean));
    const categoriesElement = document.getElementById('ASer-totalCategories');
    if (categoriesElement) {
        categoriesElement.textContent = uniqueCities.size;
    }
    
    // Active admins count
    const activeAdmins = societies.filter(s => s.society_admin_info).length;
    const vendorsElement = document.getElementById('ASer-totalVendors');
    if (vendorsElement) {
        vendorsElement.textContent = activeAdmins;
    }
    
    // Average (for display purposes)
    const avgElement = document.getElementById('ASer-avgVendors');
    if (avgElement && societies.length > 0) {
        const avg = (activeAdmins / societies.length).toFixed(1);
        avgElement.textContent = avg;
    }
}

// Setup filter event listeners
function setupFilters() {
    // Search input
    const searchInput = document.getElementById('ASer-searchInput');
    if (searchInput) {
        searchInput.addEventListener('input', debounce(() => {
            applyFiltersAndDisplay();
        }, 300));
    }
    
    // Sort select
    const sortSelect = document.getElementById('ASer-sortBy');
    if (sortSelect) {
        sortSelect.addEventListener('change', () => {
            applyFiltersAndDisplay();
        });
    }
    
    // Category filter (if needed in future)
    const categoryFilter = document.getElementById('ASer-categoryFilter');
    if (categoryFilter) {
        categoryFilter.addEventListener('change', () => {
            applyFiltersAndDisplay();
        });
    }
    
    // Pricing filter (if needed in future)
    const pricingFilter = document.getElementById('ASer-pricingFilter');
    if (pricingFilter) {
        pricingFilter.addEventListener('change', () => {
            applyFiltersAndDisplay();
        });
    }
}

// Load societies from API
async function loadSocieties() {
    const tbody = document.querySelector('.soc-tbody');
    const emptyState = document.querySelector('.soc-empty-state');
    const tableWrapper = document.querySelector('.soc-table-wrapper');
    
    if (!tbody) {
        console.error('Society table body not found');
        return;
    }

    try {
        // Show loading state
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 40px;">
                    <i class="fas fa-spinner fa-spin" style="font-size: 24px; color: #3b82f6;"></i>
                    <p style="margin-top: 12px; color: #6b7280;">Loading societies...</p>
                </td>
            </tr>
        `;

        const token = getAuthToken();
        const response = await fetch('/core/admin/societies/create-with-admin/', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
                'X-CSRFToken': getCookie('csrftoken')
            }
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        console.log('Loaded societies:', data);

        // Handle paginated response - extract results array
        const societies = data.results || data;
        
        // Store all societies for validation and filtering
        allSocieties = societies;

        // Clear loading state
        tbody.innerHTML = '';

        if (!societies || societies.length === 0) {
            // Show empty state
            if (tableWrapper) tableWrapper.style.display = 'none';
            if (emptyState) emptyState.style.display = 'flex';
        } else {
            // Show table with data
            if (tableWrapper) tableWrapper.style.display = 'block';
            if (emptyState) emptyState.style.display = 'none';

            // Apply current filters and display societies
            applyFiltersAndDisplay();
        }
    } catch (error) {
        console.error('Error loading societies:', error);
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 40px;">
                    <i class="fas fa-exclamation-circle" style="font-size: 24px; color: #f56565;"></i>
                    <p style="margin-top: 12px; color: #6b7280;">Failed to load societies. Please refresh the page.</p>
                </td>
            </tr>
        `;
        showNotification('Failed to load societies. Please try again.', 'error');
    }
}

// Delete society
async function deleteSociety(societyId) {
    const society = allSocieties.find(s => s.id === societyId);
    const societyName = society ? society.name : 'this society';
    
    if (!confirm(`Are you sure you want to delete "${societyName}"?\n\nThis action cannot be undone.`)) {
        return;
    }

    try {
        const token = getAuthToken();
        const response = await fetch(`/core/admin/socities/society-detail/${societyId}/`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`,
                'X-CSRFToken': getCookie('csrftoken')
            }
        });

        const result = await response.json();

        if (response.ok) {
            showNotification(result.message || 'Society deleted successfully!', 'success');
            await loadSocieties();
        } else {
            // Handle specific error cases
            if (result.error === 'active_residents_exist') {
                showNotification(
                    result.message || 'Cannot delete society with active residents',
                    'error'
                );
            } else if (result.error === 'active_admins_exist') {
                showNotification(
                    result.message || 'Cannot delete society with active admins',
                    'error'
                );
            } else {
                showNotification(
                    result.message || result.error || 'Failed to delete society',
                    'error'
                );
            }
        }
    } catch (error) {
        console.error('Error deleting society:', error);
        showNotification('Network error. Please try again.', 'error');
    }
}
async function editSociety(societyId) {
    const modal = document.getElementById('Soc-societyModal');
    if (!modal) return;
    
    try {
        // Show loading        
        const token = getAuthToken();
        const response = await fetch(`/core/admin/socities/society-detail/${societyId}/`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken')
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to fetch society details');
        }
        
        const data = await response.json();
        const society = data.data || data;
        
        // Open modal
        modal.classList.add('SER-active');
        document.body.style.overflow = 'hidden';
        
        // Change modal title and button
        const modalTitle = modal.querySelector('.SER-modal-title');
        const saveBtn = document.getElementById('SOC-saveBtn');
        
        if (modalTitle) modalTitle.textContent = 'Edit Society';
        if (saveBtn) {
            saveBtn.textContent = 'Update Society';
            saveBtn.setAttribute('data-mode', 'edit');
            saveBtn.setAttribute('data-society-id', societyId);
        }
        
        // Populate form fields
        document.getElementById('society-name').value = society.name || '';
        document.getElementById('society-website').value = society.website || '';
        document.getElementById('society-address').value = society.address || '';
        document.getElementById('society-city').value = society.city || '';
        document.getElementById('society-state').value = society.state || '';
        document.getElementById('society-pincode').value = society.pincode || '';
        document.getElementById('society-phone').value = society.phone_number || '';
        document.getElementById('society-email').value = society.email || '';
        document.getElementById('society-registration').value = society.registration_number || '';
        
        // Make registration number readonly
        const regInput = document.getElementById('society-registration');
        if (regInput) {
            regInput.readOnly = true;
            regInput.style.backgroundColor = '#f3f4f6';
            regInput.style.cursor = 'not-allowed';
        }
        
        // Populate admin data if exists
        if (society.society_admin_info) {
            const admin = society.society_admin_info;
            const nameParts = (admin.full_name || '').split(' ');
            
            document.getElementById('admin-first-name').value = nameParts[0] || '';
            document.getElementById('admin-last-name').value = nameParts.slice(1).join(' ') || '';
            document.getElementById('admin-username').value = admin.username || '';
            document.getElementById('admin-email').value = admin.email || '';
            document.getElementById('admin-phone').value = admin.phone_number || '';
            
            // Make password optional for editing
            const passwordInput = document.getElementById('admin-password');
            if (passwordInput) {
                passwordInput.placeholder = 'Leave blank to keep current password';
                passwordInput.removeAttribute('required');
            }
        }
        
    } catch (error) {
        console.error('Error loading society for edit:', error);
        showNotification('Failed to load society data', 'error');
    }
}

// Update society
async function updateSociety(societyId, formData) {
    const saveBtn = document.getElementById('SOC-saveBtn');
    
    // Show loading state
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Updating...';
    
    try {
        const token = getAuthToken();
        const response = await fetch(`/core/admin/socities/society-detail/${societyId}/`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
                'X-CSRFToken': getCookie('csrftoken')
            },
            body: JSON.stringify(formData)
        });
        
        const result = await response.json();
        console.log('Update response:', result);
        
        if (response.ok) {
            showNotification(result.message || 'Society updated successfully!', 'success');
            closeSocietyModal();
            
            setTimeout(() => loadSocieties(), 500);
        } else {
            let errorMessage = 'Failed to update society';
            
            // Handle different error response structures
            if (result.error) {
                errorMessage = result.error;
            } else if (result.errors) {
                const errors = Object.entries(result.errors)
                    .map(([field, msgs]) => `${field}: ${Array.isArray(msgs) ? msgs.join(', ') : msgs}`)
                    .join('\n');
                errorMessage = errors;
            } else if (result.detail) {
                errorMessage = result.detail;
            } else if (result.name) {
                // Handle field-specific errors
                errorMessage = `Name: ${Array.isArray(result.name) ? result.name.join(', ') : result.name}`;
            } else if (result.admin_user_data) {
                // Handle nested admin_user_data errors
                const adminErrors = Object.entries(result.admin_user_data)
                    .map(([field, msgs]) => `Admin ${field}: ${Array.isArray(msgs) ? msgs.join(', ') : msgs}`)
                    .join('\n');
                errorMessage = adminErrors;
            } else {
                // Try to extract any error from the response
                const allErrors = Object.entries(result)
                    .filter(([key]) => !['success', 'status', 'statusCode'].includes(key))
                    .map(([field, msgs]) => {
                        if (Array.isArray(msgs)) {
                            return `${field}: ${msgs.join(', ')}`;
                        } else if (typeof msgs === 'string') {
                            return `${field}: ${msgs}`;
                        }
                        return null;
                    })
                    .filter(Boolean)
                    .join('\n');
                
                if (allErrors) errorMessage = allErrors;
            }
            
            showNotification(errorMessage, 'error');
        }
    } catch (error) {
        console.error('Error updating society:', error);
        showNotification('Network error. Please check your connection.', 'error');
    } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = 'Update Society';
    }
}

// Validate society form
async function validateSocietyForm(isEditMode = false, editingSocietyId = null) {
    const requiredFields = [
        { id: 'society-name', label: 'Society Name' },
        { id: 'society-website', label: 'Society Website' },
        { id: 'society-address', label: 'Address' },
        { id: 'society-city', label: 'City' },
        { id: 'society-state', label: 'State' },
        { id: 'society-pincode', label: 'Pincode' },
        { id: 'society-registration', label: 'Registration Number' },
        { id: 'admin-first-name', label: 'Admin First Name' },
        { id: 'admin-last-name', label: 'Admin Last Name' },
        { id: 'admin-username', label: 'Admin Username' },
        { id: 'admin-email', label: 'Admin Email' },
        { id: 'admin-phone', label: 'Admin Phone' }
    ];

    // Password is only required for new societies
    if (!isEditMode) {
        requiredFields.push({ id: 'admin-password', label: 'Admin Password' });
    }

    for (const field of requiredFields) {
        const element = document.getElementById(field.id);
        if (!element || !element.value.trim()) {
            showNotification(`${field.label} is required`, 'error');
            if (element) element.focus();
            return false;
        }
    }

    // REMOVED: Frontend duplicate name check - backend handles this properly now

    // Validate pincode (6 digits)
    const pincode = document.getElementById('society-pincode').value;
    if (!/^\d{6}$/.test(pincode)) {
        showNotification('Pincode must be 6 digits', 'error');
        document.getElementById('society-pincode').focus();
        return false;
    }

    // Validate email format
    const adminEmail = document.getElementById('admin-email').value;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(adminEmail)) {
        showNotification('Please enter a valid admin email', 'error');
        document.getElementById('admin-email').focus();
        return false;
    }

    // Validate password length (only if provided in edit mode, or always in create mode)
    const password = document.getElementById('admin-password').value;
    if (!isEditMode && !password) {
        showNotification('Password is required for creating new society', 'error');
        document.getElementById('admin-password').focus();
        return false;
    }
    
    if (password && password.length < 8) {
        showNotification('Password must be at least 8 characters', 'error');
        document.getElementById('admin-password').focus();
        return false;
    }

    return true;
}

// Reset society form
function resetSocietyForm() {
    const formFields = [
        'society-name', 'society-website', 'society-address', 'society-city', 'society-state',
        'society-pincode', 'society-registration', 'society-phone', 'society-email',
        'admin-first-name', 'admin-last-name', 'admin-username', 'admin-email',
        'admin-phone', 'admin-password'
    ];
    
    formFields.forEach(fieldId => {
        const element = document.getElementById(fieldId);
        if (element) element.value = '';
    });
    
    const isPrimaryCheckbox = document.getElementById('is-primary');
    if (isPrimaryCheckbox) isPrimaryCheckbox.checked = true;
    
    // Reset registration number field
    const regInput = document.getElementById('society-registration');
    if (regInput) {
        regInput.readOnly = false;
        regInput.style.backgroundColor = '';
        regInput.style.cursor = '';
    }
    
    // Reset password field
    const passwordInput = document.getElementById('admin-password');
    if (passwordInput) {
        passwordInput.placeholder = 'Enter admin password';
        passwordInput.setAttribute('required', 'required');
    }
    
    // Reset button state
    const saveBtn = document.getElementById('SOC-saveBtn');
    if (saveBtn) {
        saveBtn.textContent = 'Save';
        saveBtn.removeAttribute('data-mode');
        saveBtn.removeAttribute('data-society-id');
    }
    
    // Reset modal title
    const modalTitle = document.querySelector('#Soc-societyModal .SER-modal-title');
    if (modalTitle) modalTitle.textContent = 'Create Society';
}

// Close society modal
function closeSocietyModal() {
    const modal = document.getElementById('Soc-societyModal');
    if (modal) {
        modal.classList.remove('SER-active');
        document.body.style.overflow = '';
        resetSocietyForm();
    }
}

// Initialize society management
document.addEventListener('DOMContentLoaded', function() {
    const modal = document.getElementById('Soc-societyModal');
    const openBtn = document.getElementById('ASer-createServiceBtn');
    const closeBtn = document.getElementById('SOC-closeModal');
    const cancelBtn = document.getElementById('SOC-cancelBtn');
    const saveBtn = document.getElementById('SOC-saveBtn');

    // Load societies on page load
    loadSocieties();
    
    // Setup filters
    setupFilters();

    // Open modal
    if (openBtn) {
        openBtn.addEventListener('click', () => {
            if (modal) {
                resetSocietyForm(); // Reset first
                modal.classList.add('SER-active');
                document.body.style.overflow = 'hidden';
                
                // Set to create mode
                const modalTitle = modal.querySelector('.SER-modal-title');
                const saveBtn = document.getElementById('SOC-saveBtn');
                
                if (modalTitle) modalTitle.textContent = 'Create Society';
                if (saveBtn) {
                    saveBtn.textContent = 'Save';
                    saveBtn.removeAttribute('data-mode');
                    saveBtn.removeAttribute('data-society-id');
                }
                
                // Auto-generate registration number when modal opens
                const regInput = document.getElementById('society-registration');
                if (regInput) {
                    regInput.value = generateRegistrationNumber();
                    regInput.readOnly = true;
                    regInput.style.backgroundColor = '#f3f4f6';
                    regInput.style.cursor = 'not-allowed';
                }
            }
        });
    }

    // Close modal events
    if (closeBtn) closeBtn.addEventListener('click', closeSocietyModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeSocietyModal);

    // Close modal when clicking outside
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeSocietyModal();
        });
    }

    // Pincode validation - only numbers
    const pincodeInput = document.getElementById('society-pincode');
    if (pincodeInput) {
        pincodeInput.addEventListener('input', function(e) {
            this.value = this.value.replace(/[^0-9]/g, '').slice(0, 6);
        });
    }

    // Phone number validation
    const phoneInputs = ['society-phone', 'admin-phone'];
    phoneInputs.forEach(inputId => {
        const input = document.getElementById(inputId);
        if (input) {
            input.addEventListener('input', function(e) {
                this.value = this.value.replace(/[^0-9+\s-]/g, '');
            });
        }
    });

    // Handle form submission
    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            const isEditMode = saveBtn.getAttribute('data-mode') === 'edit';
            const editingSocietyId = parseInt(saveBtn.getAttribute('data-society-id'));
            
            // Validate form
            if (!await validateSocietyForm(isEditMode, editingSocietyId)) return;

            // Collect form data
            const formData = {
                name: document.getElementById('society-name').value.trim(),
                website: document.getElementById('society-website').value.trim(),
                address: document.getElementById('society-address').value.trim(),
                city: document.getElementById('society-city').value.trim(),
                state: document.getElementById('society-state').value,
                pincode: document.getElementById('society-pincode').value.trim(),
                phone_number: document.getElementById('society-phone').value.trim() || null,
                email: document.getElementById('society-email').value.trim() || null,
                registration_number: document.getElementById('society-registration').value.trim()
            };
            
            // Handle admin data
            const password = document.getElementById('admin-password').value.trim();
            
            if (isEditMode) {
                // For edit mode: Only include admin_user_data if password is provided
                // This means user wants to update admin details
                if (password) {
                    formData.admin_user_data = {
                        first_name: document.getElementById('admin-first-name').value.trim(),
                        last_name: document.getElementById('admin-last-name').value.trim(),
                        username: document.getElementById('admin-username').value.trim(),
                        email: document.getElementById('admin-email').value.trim(),
                        phone_number: document.getElementById('admin-phone').value.trim(),
                        password: password
                    };
                }
                // If no password, don't send admin_user_data at all
            } else {
                // For create mode: Always include admin_user_data with password required
                formData.admin_user_data = {
                    first_name: document.getElementById('admin-first-name').value.trim(),
                    last_name: document.getElementById('admin-last-name').value.trim(),
                    username: document.getElementById('admin-username').value.trim(),
                    email: document.getElementById('admin-email').value.trim(),
                    phone_number: document.getElementById('admin-phone').value.trim(),
                    password: password,
                    is_primary: document.getElementById('is-primary')?.checked || true
                };
            }

            console.log('Submitting society data:', formData);
            console.log('Is Edit Mode:', isEditMode);

            if (isEditMode) {
                // Update existing society
                await updateSociety(editingSocietyId, formData);
            } else {
                // Create new society
                saveBtn.disabled = true;
                saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating...';

                try {
                    const token = getAuthToken();
                    const response = await fetch('/core/admin/societies/create-with-admin/', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${token}`,
                            'X-CSRFToken': getCookie('csrftoken')
                        },
                        body: JSON.stringify(formData)
                    });

                    const result = await response.json();
                    console.log('API response:', result);

                    if (response.ok) {
                        showNotification('Society created successfully!', 'success');
                        closeSocietyModal();
                        
                        setTimeout(() => loadSocieties(), 500);
                    } else {
                        let errorMessage = 'Failed to create society';
                        
                        if (result.error) {
                            errorMessage = result.error;
                        } else if (result.errors) {
                            const errors = Object.entries(result.errors)
                                .map(([field, msgs]) => `${field}: ${Array.isArray(msgs) ? msgs.join(', ') : msgs}`)
                                .join('\n');
                            errorMessage = errors;
                        } else if (result.detail) {
                            errorMessage = result.detail;
                        } else if (result.admin_user_data) {
                            const adminErrors = Object.entries(result.admin_user_data)
                                .map(([field, msgs]) => `Admin ${field}: ${Array.isArray(msgs) ? msgs.join(', ') : msgs}`)
                                .join('\n');
                            errorMessage = adminErrors;
                        }
                        
                        showNotification(errorMessage, 'error');
                    }
                } catch (error) {
                    console.error('Error creating society:', error);
                    showNotification('Network error. Please check your connection.', 'error');
                } finally {
                    saveBtn.disabled = false;
                    saveBtn.innerHTML = 'Save';
                }
            }
        });
    }

    // Add animation styles
    if (!document.getElementById('society-animation-styles')) {
        const style = document.createElement('style');
        style.id = 'society-animation-styles';
        style.textContent = `
            @keyframes slideInRight {
                from { opacity: 0; transform: translateX(100px); }
                to { opacity: 1; transform: translateX(0); }
            }
            
            @keyframes slideOutRight {
                from { opacity: 1; transform: translateX(0); }
                to { opacity: 0; transform: translateX(100px); }
            }
            
            .fa-spinner { animation: spin 1s linear infinite; }
            
            @keyframes spin {
                from { transform: rotate(0deg); }
                to { transform: rotate(360deg); }
            }
        `;
        document.head.appendChild(style);
    }
});

// ============================================
// SOCIETY DETAIL MODAL FUNCTIONALITY
// ============================================

// Store current society data globally
let currentSocietyData = null;

// Open society detail modal
async function openSocietyDetailModal(societyId) {
    const modal = document.getElementById('societyDetailModal');
    if (!modal) return;
    
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
    
    try {
        const token = getAuthToken();
        
        const response = await fetch(`/core/admin/socities/society-detail/${societyId}/`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken')
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to fetch society details');
        }
        
        const data = await response.json();
        const society = data.data || data;
        currentSocietyData = society;
        
        populateSocietyDetails(society);
        await loadSocietyServices(societyId);
        
    } catch (error) {
        console.error('Error loading society details:', error);
        showNotification('Failed to load society details', 'error');
        closeSocietyDetail();
    }
}

// Populate society details in modal
function populateSocietyDetails(society) {
    document.getElementById('detailSocietyName').textContent = society.name;
    document.getElementById('detailSocietyLocation').innerHTML = `
        <i class="fas fa-map-marker-alt"></i>
        ${society.city}, ${society.state}
    `;
    
    const statusBadge = document.getElementById('detailSocietyStatus');
    const toggleBtn = document.getElementById('toggleSocietyStatusBtn');
    
    if (society.is_active) {
        statusBadge.className = 'soc-status-badge active';
        statusBadge.innerHTML = '<i class="fas fa-circle"></i><span>Active</span>';
        toggleBtn.innerHTML = '<i class="fas fa-power-off"></i> Deactivate Society';
        toggleBtn.className = 'soc-toggle-status-btn';
    } else {
        statusBadge.className = 'soc-status-badge inactive';
        statusBadge.innerHTML = '<i class="fas fa-circle"></i><span>Inactive</span>';
        toggleBtn.innerHTML = '<i class="fas fa-check-circle"></i> Activate Society';
        toggleBtn.className = 'soc-toggle-status-btn activate';
    }
    
    document.getElementById('detailAddress').textContent = society.address || 'N/A';
    document.getElementById('detailCityState').textContent = 
        `${society.city}, ${society.state}` || 'N/A';
    document.getElementById('detailPincode').textContent = society.pincode || 'N/A';
    document.getElementById('detailRegistration').textContent = society.registration_number || 'N/A';
    document.getElementById('detailPhone').textContent = society.phone_number || 'N/A';
    document.getElementById('detailEmail').textContent = society.email || 'N/A';
    
    const websiteElement = document.getElementById('detailWebsite');
    if (society.website) {
        websiteElement.innerHTML = `<a href="${society.website}" target="_blank" style="color: #667eea; text-decoration: none;">${society.website}</a>`;
    } else {
        websiteElement.textContent = 'N/A';
    }
    
    document.getElementById('detailCreatedAt').textContent = 
        `${formatDate(society.created_at)} at ${formatTime(society.created_at)}`;
    
    if (society.society_admin_info) {
        const admin = society.society_admin_info;
        document.getElementById('detailAdminName').textContent = 
            admin.full_name || admin.username || 'No Admin';
        document.getElementById('detailAdminEmail').textContent = admin.email || 'N/A';
        document.getElementById('detailAdminPhone').textContent = admin.phone_number || 'N/A';
        document.getElementById('detailAdminUsername').textContent = admin.username || 'N/A';
    } else {
        document.getElementById('detailAdminName').textContent = 'No Admin Assigned';
        document.getElementById('detailAdminEmail').textContent = 'N/A';
        document.getElementById('detailAdminPhone').textContent = 'N/A';
        document.getElementById('detailAdminUsername').textContent = 'N/A';
    }
}

// Load services for society
async function loadSocietyServices(societyId) {
    const servicesList = document.getElementById('societyServicesList');
    
    servicesList.innerHTML = `
        <div class="soc-services-loading">
            <i class="fas fa-spinner fa-spin"></i>
            <p>Loading services...</p>
        </div>
    `;
    
    try {
        const token = getAuthToken();
        
        const response = await fetch('/core/admin/service/get-create-service/', {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error('Failed to fetch services');
        }
        
        const data = await response.json();
        const services = data.results || data.data || data;
        
        const societyServicesResponse = await fetch(`/core/admin/societies/${societyId}/services/`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        }).catch(() => ({ ok: false }));
        
        let enabledServiceIds = [];
        if (societyServicesResponse.ok) {
            const societyServicesData = await societyServicesResponse.json();
            const societyServices = societyServicesData.results || societyServicesData.data || societyServicesData;
            const activeServices = societyServices.filter(service => service.is_active === true);
            enabledServiceIds = activeServices.map(s => s.service_id || s.service || s.id);
        }
        
        document.getElementById('servicesCount').textContent = `${services.length} Service${services.length !== 1 ? 's' : ''}`;
        
        if (services.length === 0) {
            servicesList.innerHTML = `
                <div class="soc-services-loading">
                    <i class="fas fa-inbox"></i>
                    <p>No services available</p>
                </div>
            `;
            return;
        }
        
        servicesList.innerHTML = services.map(service => `
            <div class="soc-service-item" data-service-id="${service.id}">
                <div class="soc-service-info">
                    <span class="soc-service-name">${service.name}</span>
                    <span class="soc-service-category">
                        <i class="fas fa-tag"></i>
                        ${service.category_name || 'Uncategorized'}
                    </span>
                </div>
                <label class="soc-service-toggle">
                    <input type="checkbox" 
                           ${enabledServiceIds.includes(service.id) ? 'checked' : ''}
                           onchange="toggleSocietyService(${societyId}, ${service.id}, this.checked)">
                    <span class="soc-toggle-slider"></span>
                </label>
            </div>
        `).join('');
        
        setupServiceSearch();
        
    } catch (error) {
        console.error('Error loading services:', error);
        servicesList.innerHTML = `
            <div class="soc-services-loading">
                <i class="fas fa-exclamation-circle" style="color: #ef4444;"></i>
                <p>Failed to load services</p>
            </div>
        `;
    }
}

// Toggle service for society
async function toggleSocietyService(societyId, serviceId, isEnabled) {
    try {
        const token = getAuthToken();
        const method = 'POST';
        const url = `/core/admin/societies/${societyId}/services/${serviceId}/assign/`;
        
        const response = await fetch(url, {
            method: method,
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken')
            },
            body: JSON.stringify({
                service: serviceId,
                is_active: isEnabled
            })
        });
        
        if (response.ok) {
            showNotification(
                isEnabled ? 'Service enabled for society' : 'Service disabled for society',
                'success'
            );
        } else {
            throw new Error('Failed to update service');
        }
        
    } catch (error) {
        console.error('Error toggling service:', error);
        showNotification('Failed to update service. Please try again.', 'error');
        
        const checkbox = event.target;
        checkbox.checked = !isEnabled;
    }
}

// Toggle society active status
async function toggleSocietyStatus() {
    if (!currentSocietyData) return;
    
    const societyId = currentSocietyData.id;
    const newStatus = !currentSocietyData.is_active;
    const action = newStatus ? 'activate' : 'deactivate';
    
    if (!confirm(`Are you sure you want to ${action} this society?`)) {
        return;
    }
    
    try {
        const token = getAuthToken();
        const response = await fetch(`/core/admin/societies/${societyId}/`, {
            method: 'PATCH',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'X-CSRFToken': getCookie('csrftoken')
            },
            body: JSON.stringify({
                is_active: newStatus
            })
        });
        
        if (response.ok) {
            showNotification(`Society ${action}d successfully!`, 'success');
            
            currentSocietyData.is_active = newStatus;
            populateSocietyDetails(currentSocietyData);
            loadSocieties();
        } else {
            throw new Error(`Failed to ${action} society`);
        }
        
    } catch (error) {
        console.error('Error toggling society status:', error);
        showNotification(`Failed to ${action} society. Please try again.`, 'error');
    }
}

// Setup service search functionality
function setupServiceSearch() {
    const searchInput = document.getElementById('serviceSearchInput');
    if (!searchInput) return;
    
    searchInput.addEventListener('input', function(e) {
        const searchTerm = e.target.value.toLowerCase();
        const serviceItems = document.querySelectorAll('.soc-service-item');
        
        serviceItems.forEach(item => {
            const serviceName = item.querySelector('.soc-service-name').textContent.toLowerCase();
            const categoryName = item.querySelector('.soc-service-category').textContent.toLowerCase();
            
            if (serviceName.includes(searchTerm) || categoryName.includes(searchTerm)) {
                item.style.display = 'flex';
            } else {
                item.style.display = 'none';
            }
        });
    });
}

// Close society detail modal
function closeSocietyDetail() {
    const modal = document.getElementById('societyDetailModal');
    if (modal) {
        modal.classList.remove('active');
        document.body.style.overflow = '';
        currentSocietyData = null;
        
        const searchInput = document.getElementById('serviceSearchInput');
        if (searchInput) searchInput.value = '';
    }
}

// Event listener for toggle status button
document.addEventListener('DOMContentLoaded', function() {
    const toggleStatusBtn = document.getElementById('toggleSocietyStatusBtn');
    if (toggleStatusBtn) {
        toggleStatusBtn.addEventListener('click', toggleSocietyStatus);
    }
    
    const modal = document.getElementById('societyDetailModal');
    if (modal) {
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                closeSocietyDetail();
            }
        });
    }
    
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            closeSocietyDetail();
        }
    });
});


// Make functions available globally
window.viewSociety = viewSociety;
window.toggleSocietyService = toggleSocietyService;
window.toggleSocietyStatus = toggleSocietyStatus;
window.closeSocietyDetail = closeSocietyDetail;
window.togglePassword = togglePassword;
window.viewSociety = viewSociety;
window.editSociety = editSociety;
window.deleteSociety = deleteSociety;
window.loadSocieties = loadSocieties;
