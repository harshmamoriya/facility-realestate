// ============================================
// SERVICE MANAGEMENT JAVASCRIPT - FIXED VERSION
// ============================================

// Configuration
const API_CONFIG = {
    BASE_URL: '/core/admin/service',
    ENDPOINTS: {
        SERVICES: '/get-create-service/',
        CATEGORIES: '/categories/',
        CATEGORY_DETAIL: (id) => `/categories/${id}/`,
        SERVICE_DETAIL: (id) => `/get-create-service/${id}/`
    }
};

// Global state
let currentEditingCategoryId = null;
let currentServiceStatus = 'active';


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
    return localStorage.getItem('authToken') || 
           getCookie('authToken') || 
           "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0b2tlbl90eXBlIjoiYWNjZXNzIiwiZXhwIjoxNzYxNjUyMDU1LCJpYXQiOjE3NjE2NDg0NTUsImp0aSI6IjIwNTU2MDFiZDJjMTQzYzU4MTdiMzZhOTJkZmY0MjY3IiwidXNlcl9pZCI6IjEifQ.eEE_tZalhXYCpHxpYleZJcjpqZ_qKMf2debzcipgR5Y";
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

// Format date
function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
    });
}

function initializeStatusToggle() {
    const activeBtn = document.getElementById('ASer-activeBtn');
    const inactiveBtn = document.getElementById('ASer-inactiveBtn');
    
    if (activeBtn && inactiveBtn) {
        activeBtn.addEventListener('click', () => {
            setStatusFilter('active');
        });
        
        inactiveBtn.addEventListener('click', () => {
            console.log('incative clicked');
            setStatusFilter('inactive');
        });
    }
}

function setStatusFilter(status) {
    currentServiceStatus = status;
    
    // Update button states
    const activeBtn = document.getElementById('ASer-activeBtn');
    const inactiveBtn = document.getElementById('ASer-inactiveBtn');
    
    if (status === 'active') {
        activeBtn.classList.add('active');
        inactiveBtn.classList.remove('active');
    } else {
        inactiveBtn.classList.add('active');
        activeBtn.classList.remove('active');
    }
    
    // Reload services with new filter
    renderCategories();
}

// ============================================
// CATEGORY MANAGEMENT
// ============================================

// Fetch categories for display
async function fetchCategoriesForDisplay() {
    try {
        const token = getAuthToken();
        const response = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.CATEGORIES}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            console.log('Fetched categories data:', data);
            let categories = Array.isArray(data) ? data : (data.results || data.data || []);
            categories = categories.filter(cat => {
                if (currentServiceStatus === 'active') {
                    return cat.is_active === true;
                } else {
                    return cat.is_active === false;
                }
            });
            console.log('Categories fetched:', categories);
            return categories;
        }
        return [];
    } catch (error) {
        console.error('Error fetching categories:', error);
        return [];
    }
}

// Render categories in header
async function renderCategories() {
    const grid = document.getElementById('ASer-categoriesGrid');
    if (!grid) return;
    
    grid.innerHTML = '<div class="ASer-categories-loading"><i class="fas fa-spinner fa-spin"></i><p>Loading categories...</p></div>';
    
    const categories = await fetchCategoriesForDisplay();
    
    if (categories.length === 0) {
        grid.innerHTML = '<div class="ASer-categories-loading"><p>No categories found. Create one to get started!</p></div>';
        return;
    }
    
    grid.innerHTML = categories.map(cat => `
        <div class="ASer-category-card" data-category-id="${cat.id}">
            <div class="ASer-category-header">
                <div class="ASer-category-icon">
                    <i class="fas ${cat.icon || 'fa-folder'}"></i>
                </div>
                <div class="ASer-category-actions">
                    <button class="ASer-category-action-btn ASer-category-edit-btn" data-category-id="${cat.id}" title="Edit">
                        <i class="fas fa-pen"></i>
                    </button>
                    <button class="ASer-category-action-btn ASer-category-delete-btn" data-category-id="${cat.id}" title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
            <div class="ASer-category-body">
                <h4 class="ASer-category-name">${cat.name || cat.category_name}</h4>
                <p class="ASer-category-count">
                    <i class="fas fa-concierge-bell"></i>
                    ${cat.service_count || 0} Services
                </p>
            </div>
        </div>
    `).join('');
    
    attachCategoryActionHandlers();
}

// Open category modal
function openCategoryModal(categoryId = null) {
    const modal = document.getElementById('CAT-categoryModal');
    if (!modal) {
        console.error('Category modal not found');
        return;
    }
    
    if (categoryId) {
        // Edit mode
        currentEditingCategoryId = categoryId;
        loadCategoryData(categoryId);
    } else {
        // Create mode
        currentEditingCategoryId = null;
        resetCategoryForm();
        
        // Update modal title
        const modalTitle = document.getElementById('CAT-modalTitle');
        const saveBtnText = document.getElementById('CAT-saveBtnText');
        
        if (modalTitle) modalTitle.textContent = 'Create Category';
        if (saveBtnText) saveBtnText.textContent = 'Create Category';
    }
    
    modal.classList.add('SER-active');
    document.body.style.overflow = 'hidden';
}

// Close category modal
function closeCategoryModal() {
    const modal = document.getElementById('CAT-categoryModal');
    if (!modal) return;
    
    modal.classList.remove('SER-active');
    document.body.style.overflow = '';
    currentEditingCategoryId = null;
    resetCategoryForm();
}

// Reset category form
function resetCategoryForm() {
    const modal = document.getElementById('CAT-categoryModal');
    if (!modal) return;
    
    const nameInput = modal.querySelector('input[name="cat_name"]');
    const descInput = modal.querySelector('textarea[name="cat_description"]');
    const iconSelect = modal.querySelector('select[name="cat_icon"]');
    const activeCheckbox = modal.querySelector('input[name="cat_is_active"]');
    
    if (nameInput) nameInput.value = '';
    if (descInput) descInput.value = '';
    if (iconSelect) iconSelect.value = '';
    if (activeCheckbox) activeCheckbox.checked = true;
}

// Load category data for editing
async function loadCategoryData(categoryId) {
    const modal = document.getElementById('CAT-categoryModal');
    if (!modal) return;
    
    try {
        const token = getAuthToken();
        const response = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.CATEGORY_DETAIL(categoryId)}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) throw new Error('Failed to load category');
        
        const category = await response.json();
        console.log('Loaded category data:', category);
        
        // Update modal title
        const modalTitle = document.getElementById('CAT-modalTitle');
        const saveBtnText = document.getElementById('CAT-saveBtnText');
        
        if (modalTitle) modalTitle.textContent = 'Edit Category';
        if (saveBtnText) saveBtnText.textContent = 'Update Category';
        
        // Fill form with existing data
        const nameInput = modal.querySelector('input[name="cat_name"]');
        const descInput = modal.querySelector('textarea[name="cat_description"]');
        const iconSelect = modal.querySelector('select[name="cat_icon"]');
        const activeCheckbox = modal.querySelector('input[name="cat_is_active"]');
        
        if (nameInput) nameInput.value = category.name || '';
        if (descInput) descInput.value = category.description || '';
        if (iconSelect) iconSelect.value = category.icon || '';
        if (activeCheckbox) activeCheckbox.checked = category.is_active !== false;
        
    } catch (error) {
        console.error('Error loading category:', error);
        showNotification('Failed to load category data', 'error');
        closeCategoryModal();
    }
}

// Validate category form
function validateCategoryForm() {
    const modal = document.getElementById('CAT-categoryModal');
    if (!modal) return false;
    
    const nameInput = modal.querySelector('input[name="cat_name"]');
    
    if (!nameInput || !nameInput.value.trim()) {
        showNotification('Category name is required', 'error');
        nameInput?.focus();
        return false;
    }
    
    return true;
}

// Collect category form data
function collectCategoryFormData() {
    const modal = document.getElementById('CAT-categoryModal');
    if (!modal) return null;
    
    const nameInput = modal.querySelector('input[name="cat_name"]');
    const descInput = modal.querySelector('textarea[name="cat_description"]');
    const iconSelect = modal.querySelector('select[name="cat_icon"]');
    const activeCheckbox = modal.querySelector('input[name="cat_is_active"]');
    
    return {
        name: nameInput?.value.trim() || '',
        description: descInput?.value.trim() || '',
        icon: iconSelect?.value || '',
        is_active: activeCheckbox?.checked ?? true
    };
}

// Save category (Create or Update)
async function saveCategoryData() {
    if (!validateCategoryForm()) return;
    
    const saveBtn = document.getElementById('CAT-saveBtn');
    const formData = collectCategoryFormData();
    
    if (!formData) {
        showNotification('Failed to collect form data', 'error');
        return;
    }
    
    saveBtn.disabled = true;
    const originalHTML = saveBtn.innerHTML;
    saveBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> ${currentEditingCategoryId ? 'Updating...' : 'Creating...'}`;
    
    try {
        const token = getAuthToken();
        const url = currentEditingCategoryId 
            ? `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.CATEGORY_DETAIL(currentEditingCategoryId)}`
            : `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.CATEGORIES}`;
        
        const method = currentEditingCategoryId ? 'PUT' : 'POST';
        
        console.log(`${method} request to:`, url);
        console.log('Category data:', formData);
        
        const response = await fetch(url, {
            method: method,
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
                'X-CSRFToken': getCookie('csrftoken')
            },
            body: JSON.stringify(formData)
        });
        
        const result = await response.json();
        console.log('Category save response:', result);
        
        if (response.ok || response.status === 201) {
            showNotification(
                currentEditingCategoryId ? 'Category updated successfully!' : 'Category created successfully!', 
                'success'
            );
            closeCategoryModal();
            
            // Reload categories and services dropdown
            setTimeout(() => {
                renderCategories();
                loadCategories();
            }, 500);
        } else {
            // Enhanced error parsing for DRF responses
            let errorMessages = [];
            
            if (result && typeof result === 'object') {
                // Parse all possible error formats
                for (const [field, messages] of Object.entries(result)) {
                    // Skip metadata fields
                    if (['success', 'status', 'statusCode'].includes(field)) continue;
                    
                    // Handle array of messages
                    if (Array.isArray(messages)) {
                        if (field === 'non_field_errors') {
                            // General errors without field name
                            errorMessages.push(...messages);
                        } else {
                            // Field-specific errors
                            const fieldName = field.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                            errorMessages.push(...messages.map(msg => `${fieldName}: ${msg}`));
                        }
                    }
                    // Handle string messages
                    else if (typeof messages === 'string') {
                        if (field === 'detail' || field === 'message' || field === 'error') {
                            errorMessages.push(messages);
                        } else {
                            const fieldName = field.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                            errorMessages.push(`${fieldName}: ${messages}`);
                        }
                    }
                    // Handle nested object errors
                    else if (typeof messages === 'object' && messages !== null) {
                        for (const [nestedField, nestedMessages] of Object.entries(messages)) {
                            if (Array.isArray(nestedMessages)) {
                                const fieldName = `${field}.${nestedField}`.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
                                errorMessages.push(...nestedMessages.map(msg => `${fieldName}: ${msg}`));
                            } else {
                                errorMessages.push(String(nestedMessages));
                            }
                        }
                    }
                }
            }
            
            // Fallback error message
            const errorMessage = errorMessages.length > 0 
                ? errorMessages.join('\n') 
                : 'Failed to save category';
            
            showNotification(errorMessage, 'error');
        }
    } catch (error) {
        console.error('Error saving category:', error);
        showNotification(`Error: ${error.message}`, 'error');
    } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = originalHTML;
    }
}

// Create custom confirmation dialog
function showConfirmDialog(title, message, onConfirm, onCancel) {
    // Remove any existing dialog
    const existing = document.getElementById('custom-confirm-dialog');
    if (existing) existing.remove();
    
    // Create dialog overlay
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
            <div style="width: 48px; height: 48px; border-radius: 50%; background: #fee; display: flex; align-items: center; justify-content: center;">
                <i class="fas fa-exclamation-triangle" style="color: #dc2626; font-size: 24px;"></i>
            </div>
            <h3 style="margin: 0; font-size: 20px; font-weight: 600; color: #1f2937;">${title}</h3>
        </div>
        <p style="color: #6b7280; font-size: 14px; line-height: 1.6; margin-bottom: 24px;">${message}</p>
        <div style="display: flex; gap: 12px; justify-content: flex-end;">
            <button id="confirm-cancel-btn" style="
                padding: 10px 20px;
                border: 1px solid #d1d5db;
                background: white;
                color: #374151;
                border-radius: 6px;
                font-size: 14px;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.2s;
            ">Cancel</button>
            <button id="confirm-delete-btn" style="
                padding: 10px 20px;
                border: none;
                background: #dc2626;
                color: white;
                border-radius: 6px;
                font-size: 14px;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.2s;
            ">Delete</button>
        </div>
    `;
    
    dialog.appendChild(dialogBox);
    document.body.appendChild(dialog);
    
    // Add hover effects
    const cancelBtn = dialogBox.querySelector('#confirm-cancel-btn');
    const deleteBtn = dialogBox.querySelector('#confirm-delete-btn');
    
    cancelBtn.addEventListener('mouseenter', () => {
        cancelBtn.style.background = '#f3f4f6';
    });
    cancelBtn.addEventListener('mouseleave', () => {
        cancelBtn.style.background = 'white';
    });
    
    deleteBtn.addEventListener('mouseenter', () => {
        deleteBtn.style.background = '#b91c1c';
    });
    deleteBtn.addEventListener('mouseleave', () => {
        deleteBtn.style.background = '#dc2626';
    });
    
    // Handle button clicks
    cancelBtn.addEventListener('click', () => {
        dialog.remove();
        if (onCancel) onCancel();
    });
    
    deleteBtn.addEventListener('click', () => {
        dialog.remove();
        if (onConfirm) onConfirm();
    });
    
    // Close on backdrop click
    dialog.addEventListener('click', (e) => {
        if (e.target === dialog) {
            dialog.remove();
            if (onCancel) onCancel();
        }
    });
    
    // Add animation styles
    if (!document.getElementById('dialog-animation-styles')) {
        const style = document.createElement('style');
        style.id = 'dialog-animation-styles';
        style.textContent = `
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            @keyframes slideInDown {
                from { transform: translateY(-20px); opacity: 0; }
                to { transform: translateY(0); opacity: 1; }
            }
        `;
        document.head.appendChild(style);
    }
}

// Show error dialog for services assigned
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

// Delete category
async function deleteCategory(categoryId, categoryName) {
    // Show custom confirmation dialog
    showConfirmDialog(
        'Delete Category',
        `Are you sure you want to delete "${categoryName}"? This action cannot be undone.`,
        async () => {
            // User confirmed - proceed with deletion
            showLoading(true);
            
            try {
                const token = getAuthToken();
                const response = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.CATEGORY_DETAIL(categoryId)}`, {
                    method: 'DELETE',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'X-CSRFToken': getCookie('csrftoken')
                    }
                });
                
                if (response.ok || response.status === 204) {
                    showNotification('Category deleted successfully!', 'success');
                    
                    // Reload categories and services dropdown
                    setTimeout(() => {
                        renderCategories();
                        loadCategories();
                    }, 500);
                } else {
                    const result = await response.json();
                    const errorMessage = result.message || result.detail || result.error || 'Failed to delete category';
                    
                    // Check if error is due to services being assigned
                    if (errorMessage.toLowerCase().includes('service') || 
                        errorMessage.toLowerCase().includes('assigned') ||
                        errorMessage.toLowerCase().includes('associated') ||
                        response.status === 400) {
                        
                        showErrorDialog(
                            'Cannot Delete Category',
                            `This category cannot be deleted because services are currently assigned to it. Please reassign or delete those services first before deleting this category.`
                        );
                    } else {
                        showErrorDialog('Deletion Failed', errorMessage);
                    }
                }
            } catch (error) {
                console.error('Error deleting category:', error);
                showErrorDialog(
                    'Error',
                    `An error occurred while deleting the category: ${error.message}`
                );
            } finally {
                showLoading(false);
            }
        },
        () => {
            // User cancelled
            console.log('Category deletion cancelled');
        }
    );
}

// Attach category action handlers
function attachCategoryActionHandlers() {
    // Edit handlers
    document.querySelectorAll('.ASer-category-edit-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const categoryId = btn.dataset.categoryId;
            openCategoryModal(categoryId);
        });
    });
    
    // Delete handlers
    document.querySelectorAll('.ASer-category-delete-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const categoryId = btn.dataset.categoryId;
            const card = btn.closest('.ASer-category-card');
            const categoryName = card.querySelector('.ASer-category-name').textContent;
            deleteCategory(categoryId, categoryName);
        });
    });
}

// Initialize category modal controls
function initializeCategoryModal() {
    const modal = document.getElementById('CAT-categoryModal');
    const closeBtn = document.getElementById('CAT-closeModal');
    const cancelBtn = document.getElementById('CAT-cancelBtn');
    const saveBtn = document.getElementById('CAT-saveBtn');
    
    if (closeBtn) {
        closeBtn.addEventListener('click', closeCategoryModal);
    }
    
    if (cancelBtn) {
        cancelBtn.addEventListener('click', closeCategoryModal);
    }
    
    if (saveBtn) {
        saveBtn.addEventListener('click', saveCategoryData);
    }
    
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeCategoryModal();
        });
    }
}

// Initialize create category button
function initializeCreateCategoryButton() {
    const createBtn = document.getElementById('ASer-createCategoryBtn');
    if (createBtn) {
        createBtn.addEventListener('click', () => {
            openCategoryModal();
        });
    }
}

// Toggle see all categories
function initializeSeeAllToggle() {
    const seeAllBtn = document.getElementById('ASer-seeAllCategories');
    const categoriesSection = document.querySelector('.ASer-categories-section');
    
    if (seeAllBtn && categoriesSection) {
        seeAllBtn.addEventListener('click', () => {
            categoriesSection.classList.toggle('expanded');
            seeAllBtn.classList.toggle('active');
            
            const span = seeAllBtn.querySelector('span');
            if (categoriesSection.classList.contains('expanded')) {
                span.textContent = 'Show Less';
            } else {
                span.textContent = 'See All Categories';
            }
        });
    }
}

// ============================================
// SERVICE MANAGEMENT
// ============================================

// Load categories for service dropdown
async function loadCategories() {
    const categorySelect = document.querySelector('select[name="category"]');
    if (!categorySelect) {
        console.error('Category select element not found');
        return;
    }
    
    categorySelect.innerHTML = '<option value="">Loading categories...</option>';
    
    try {
        const token = getAuthToken();
        const response = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.CATEGORIES}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            console.log('Categories loaded for dropdown:', data);
            
            let categories = [];
            if (Array.isArray(data)) {
                categories = data;
            } else if (data.results) {
                categories = data.results;
            } else if (data.data) {
                categories = data.data;
            }
            
            categorySelect.innerHTML = '<option value="">Select Category</option>';
            categories.forEach(cat => {
                const option = document.createElement('option');
                option.value = cat.id;
                option.textContent = cat.name || cat.category_name;
                categorySelect.appendChild(option);
            });
            
            console.log(`Loaded ${categories.length} categories in dropdown`);
        } else {
            throw new Error('Failed to load categories');
        }
    } catch (error) {
        console.error('Error loading categories:', error);
        categorySelect.innerHTML = '<option value="">Select Category</option>';
        showNotification('Failed to load categories', 'error');
    }
}
// Populate category filter dropdown
async function populateCategoryFilter() {
    const categoryFilter = document.getElementById('ASer-categoryFilter');
    if (!categoryFilter) return;
    
    try {
        const token = getAuthToken();
        const response = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.CATEGORIES}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            let categories = Array.isArray(data) ? data : (data.results || data.data || []);
            
            // Keep "All Categories" and add fetched categories
            const allOption = categoryFilter.querySelector('option[value=""]');
            categoryFilter.innerHTML = '';
            if (allOption) categoryFilter.appendChild(allOption);
            
            categories.forEach(cat => {
                const option = document.createElement('option');
                option.value = cat.id;
                option.textContent = cat.name || cat.category_name;
                categoryFilter.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Error loading category filter:', error);
    }
}

// Fetch services from API
async function fetchServices(filters = {}) {
    try {
        const token = getAuthToken();
        
        // Build query parameters
        const params = new URLSearchParams();
        if (filters.search) params.append('search', filters.search);
        if (filters.category) params.append('category', filters.category);
        if (filters.pricing_type) params.append('pricing_type', filters.pricing_type);
        
        const url = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.SERVICES}${params.toString() ? '?' + params.toString() : ''}`;
        
        console.log('Fetching services from:', url);
        
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('Services data received:', data);
        
        // Handle different response structures
        let services = [];
        if (Array.isArray(data)) {
            services = data;
        } else if (data.results) {
            services = data.results;
        } else if (data.data) {
            services = data.data;
        }
        
        return services;
    } catch (error) {
        console.error('Error fetching services:', error);
        showNotification('Failed to load services from server', 'error');
        return [];
    }
}

// Group services by category
function groupServicesByCategory(services) {
    const grouped = {};
    
    console.log('=== GROUPING SERVICES DEBUG ===');
    console.log('Total services to group:', services.length);
    
    services.forEach((service, index) => {
        console.log(`\nService ${index + 1}:`, {
            id: service.id,
            name: service.name,
            category_name: service.category_name,
            categoryName: service.categoryName,
            category: service.category,
            raw_service: service
        });
        
        // Try different possible property names for category
        const categoryName = service.category_name || 
                           service.categoryName || 
                           service.category?.name ||
                           service.category?.category_name ||
                           (typeof service.category === 'string' ? service.category : null) ||
                           'Uncategorized';
        
        console.log(`  → Assigned to category: "${categoryName}"`);
        
        if (!grouped[categoryName]) {
            grouped[categoryName] = [];
            console.log(`  → Created new category group: "${categoryName}"`);
        }
        grouped[categoryName].push(service);
    });
    
    console.log('\n=== GROUPING RESULT ===');
    console.log('Total categories:', Object.keys(grouped).length);
    Object.entries(grouped).forEach(([catName, catServices]) => {
        console.log(`  "${catName}": ${catServices.length} service(s)`);
    });
    console.log('=== END DEBUG ===\n');
    
    return grouped;
}

// Render services table 
function renderServicesTable(services) {
    const tbody = document.querySelector('.tab-tbody');
    if (!tbody) {
        console.error('Table body not found');
        return;
    }
    
    if (services.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 40px; color: #6b7280;">
                    <i class="fas fa-inbox" style="font-size: 48px; margin-bottom: 16px; display: block;"></i>
                    <p style="font-size: 16px; font-weight: 500;">No services found</p>
                    <p style="font-size: 14px; margin-top: 8px;">Try adjusting your filters or create a new service</p>
                </td>
            </tr>
        `;
        return;
    }
    
    const groupedServices = groupServicesByCategory(services);
    console.log('Rendering services table with grouped services:', groupedServices);
    let html = '';
    
    // Sort categories alphabetically
    const sortedCategories = Object.keys(groupedServices).sort();
    console.log('Sorted categories for rendering:', sortedCategories);
    
    sortedCategories.forEach((categoryName) => {
        console.log(`Rendering category: ${categoryName}`);
        const categoryServices = groupedServices[categoryName];
        const categorySlug = categoryName.toLowerCase().replace(/\s+/g, '-');
        
        // Category header row
        html += `
            <tr class="tab-category-row" data-category="${categorySlug}">
                <td colspan="6" class="tab-category-cell">
                    <div class="tab-category-header">
                        <span class="tab-category-name">
                            <i class="fas fa-folder"></i>
                            ${categoryName}
                        </span>
                        <span class="tab-service-count">(${categoryServices.length} service${categoryServices.length !== 1 ? 's' : ''})</span>
                        <i class="fas fa-chevron-down tab-toggle-icon"></i>
                    </div>
                </td>
            </tr>
        `;
        
        // Service rows for this category - VISIBLE BY DEFAULT
        categoryServices.forEach(service => {
            const statusClass = service.is_active ? 'tab-status-active' : 'tab-status-inactive';
            const statusIcon = service.is_active ? 'fa-check-circle' : 'fa-times-circle';
            const statusText = service.is_active ? 'Active' : 'Inactive';
            
            html += `
                <tr class="tab-service-row" data-parent="${categorySlug}" data-service-id="${service.id}" style="display: table-row;">
                    <td class="tab-td">
                        
                    </td>
                    <td class="tab-td tab-service-name">
                        <div>
                            <strong>${service.name}</strong>
                            <span style="display: block; font-size: 11px; color: #6b7280; margin-top: 2px;">
                                SKU: ${service.sku}
                            </span>
                        </div>
                    </td>
                    <td class="tab-td">${service.created_by_name || 'Admin'}</td>
                    <td class="tab-td">
                        <span class="tab-status ${statusClass}">
                            <i class="fas ${statusIcon}"></i>
                            ${statusText}
                        </span>
                    </td>
                    <td class="tab-td">${formatDate(service.updated_at || service.created_at)}</td>
                    <td class="tab-td tab-actions">
                        <button class="tab-action-btn tab-edit-btn" title="Edit" data-service-id="${service.id}">
                            <i class="fas fa-pen"></i>
                        </button>
                        <button class="tab-action-btn tab-delete-btn" title="Delete" data-service-id="${service.id}">
                            <i class="fas fa-trash"></i>
                        </button>

                    </td>
                </tr>
            `;
        });
    });
    
    tbody.innerHTML = html;
    
    console.log(`Rendered ${sortedCategories.length} categories with ${services.length} total services`);
    
    // Reattach category toggle listeners
    attachCategoryToggles();
}

// Attach category toggle listeners
function attachCategoryToggles() {
    const categoryRows = document.querySelectorAll('.tab-category-row');
    categoryRows.forEach(row => {
        row.addEventListener('click', function() {
            const category = this.dataset.category;
            const serviceRows = document.querySelectorAll(`.tab-service-row[data-parent="${category}"]`);
            const toggleIcon = this.querySelector('.tab-toggle-icon');
            
            // Get current visibility state
            const isVisible = serviceRows[0]?.style.display !== 'none';
            
            serviceRows.forEach(serviceRow => {
                // Toggle visibility
                serviceRow.style.display = isVisible ? 'none' : 'table-row';
            });
            
            // Update icon
            if (toggleIcon) {
                if (isVisible) {
                    toggleIcon.classList.remove('fa-chevron-down');
                    toggleIcon.classList.add('fa-chevron-right');
                } else {
                    toggleIcon.classList.remove('fa-chevron-right');
                    toggleIcon.classList.add('fa-chevron-down');
                }
            }
        });
    });
}

// Load and display services
async function loadServices(filters = {}) {
    showLoading(true);
    let services = await fetchServices(filters);
    
    if (filters.sortBy) {
        services = sortServices(services, filters.sortBy);
    }
    
    renderServicesTable(services);
    showLoading(false);
}

// Handle pricing type change
function handlePricingTypeChange() {
    const pricingType = document.getElementById('SER-pricingType');
    const priceField = document.getElementById('SER-priceField');
    const startsFromField = document.getElementById('SER-startsFromField');
    const unitLabelField = document.getElementById('SER-unitLabelField');
    const unitLabelInput = document.querySelector('input[name="unit_label"]');
    const priceInput = document.querySelector('input[name="price"]');
    const startsFromInput = document.querySelector('input[name="starts_from"]');
    
    if (!pricingType) return;
    
    pricingType.addEventListener('change', function() {
        const value = this.value;
        
        // Reset fields
        priceField.style.display = 'none';
        startsFromField.style.display = 'none';
        unitLabelField.style.display = 'none';
        priceInput.required = false;
        startsFromInput.required = false;
        priceInput.value = '';
        startsFromInput.value = '';
        unitLabelInput.value = '';
        
        if (value === 'negotiable') {
            startsFromField.style.display = 'block';
            startsFromInput.required = true;
            unitLabelField.style.display = 'block';
        } else if (value) {
            priceField.style.display = 'block';
            priceInput.required = true;
            unitLabelField.style.display = 'block';
            
            // Auto-fill unit label
            switch(value) {
                case 'hourly':
                    unitLabelInput.value = 'per hour';
                    break;
                case 'monthly':
                    unitLabelInput.value = 'per month';
                    break;
                case 'per_unit':
                    unitLabelInput.value = 'per unit';
                    break;
                case 'fixed':
                    unitLabelInput.value = 'fixed';
                    break;
            }
        }
    });
}

// Validate service form
function validateServiceForm() {
    const name = document.querySelector('input[name="name"]');
    const sku = document.querySelector('input[name="sku"]');
    const category = document.querySelector('select[name="category"]');
    const pricingType = document.querySelector('select[name="pricing_type"]');
    const price = document.querySelector('input[name="price"]');
    const startsFrom = document.querySelector('input[name="starts_from"]');
    
    if (!name || !name.value.trim()) {
        showNotification('Service name is required', 'error');
        name?.focus();
        return false;
    }
    
    if (!sku || !sku.value.trim()) {
        showNotification('SKU is required', 'error');
        sku?.focus();
        return false;
    }
    
    if (!category || !category.value) {
        showNotification('Please select a category', 'error');
        category?.focus();
        return false;
    }
    
    if (!pricingType || !pricingType.value) {
        showNotification('Please select a pricing type', 'error');
        pricingType?.focus();
        return false;
    }
    
    if (pricingType.value === 'negotiable') {
        if (!startsFrom || !startsFrom.value || parseFloat(startsFrom.value) <= 0) {
            showNotification('Starting price must be greater than 0 for negotiable services', 'error');
            startsFrom?.focus();
            return false;
        }
    } else {
        if (!price || !price.value || parseFloat(price.value) <= 0) {
            showNotification('Price must be greater than 0', 'error');
            price?.focus();
            return false;
        }
    }
    
    return true;
}

// Collect service form data
function collectServiceFormData() {
    const pricingType = document.querySelector('select[name="pricing_type"]').value;
    
    const formData = {
        name: document.querySelector('input[name="name"]').value.trim(),
        sku: document.querySelector('input[name="sku"]').value.trim().toUpperCase(),
        category: parseInt(document.querySelector('select[name="category"]').value),
        description: document.querySelector('textarea[name="description"]')?.value.trim() || '',
        pricing_type: pricingType,
        currency: document.querySelector('select[name="currency"]')?.value || 'INR',
        is_active: document.querySelector('input[name="is_active"]')?.checked ?? true
    };
    
    // Handle pricing based on type
    if (pricingType === 'negotiable') {
        formData.starts_from = parseFloat(document.querySelector('input[name="starts_from"]').value);
    } else {
        formData.price = parseFloat(document.querySelector('input[name="price"]').value);
    }
    
    // Unit label
    const unitLabel = document.querySelector('input[name="unit_label"]')?.value.trim();
    if (unitLabel) {
        formData.unit_label = unitLabel;
    }
    
    // Optional fields
    const durationInput = document.querySelector('input[name="duration_minutes"]');
    if (durationInput && durationInput.value) {
        formData.duration_minutes = parseInt(durationInput.value);
    }
    
    const preBookingInput = document.querySelector('input[name="pre_required_days"]');
    if (preBookingInput && preBookingInput.value) {
        formData.pre_required_days = parseInt(preBookingInput.value);
    }
    
    console.log('Collected form data:', formData);
    return formData;
}

// Reset service form
function resetServiceForm() {
    const form = document.querySelector('#SER-serviceModal form');
    if (form) form.reset();
    
    document.querySelectorAll('.SER-form-input, .SER-form-textarea, .SER-form-select').forEach(input => {
        if (input.type === 'checkbox') {
            input.checked = input.name === 'is_active';
        } else {
            input.value = '';
        }
    });
    
    // Hide conditional fields
    const priceField = document.getElementById('SER-priceField');
    const startsFromField = document.getElementById('SER-startsFromField');
    const unitLabelField = document.getElementById('SER-unitLabelField');
    
    if (priceField) priceField.style.display = 'none';
    if (startsFromField) startsFromField.style.display = 'none';
    if (unitLabelField) unitLabelField.style.display = 'none';
}

// Close service modal
function closeServiceModal() {
    const modal = document.getElementById('SER-serviceModal');
    if (modal) {
        modal.classList.remove('SER-active');
        document.body.style.overflow = '';
        resetServiceForm();
    }
}

// Create service
async function createService(formData) {
    const saveBtn = document.getElementById('SER-saveBtn');
    
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating...';
    
    try {
        const token = getAuthToken();
        console.log('Creating service with data:', formData);
        
        const response = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.SERVICES}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
                'X-CSRFToken': getCookie('csrftoken')
            },
            body: JSON.stringify(formData)
        });
        
        console.log('Response status:', response.status);
        
        const result = await response.json();
        console.log('Create service response:', result);
        
        if (response.ok || response.status === 201) {
            showNotification(result.message || 'Service created successfully!', 'success');
            closeServiceModal();
            
            setTimeout(() => {
                loadServices();
            }, 500);
        } else {
            let errorMessage = 'Failed to create service';
            
            if (result.errors || result.error) {
                const errors = result.errors || result;
                errorMessage = Object.entries(errors)
                    .map(([field, msgs]) => {
                        const fieldName = field.replace(/_/g, ' ').toUpperCase();
                        const message = Array.isArray(msgs) ? msgs.join(', ') : msgs;
                        return `${fieldName}: ${message}`;
                    })
                    .join('\n');
            } else if (result.detail) {
                errorMessage = result.detail;
            } else if (result.message) {
                errorMessage = result.message;
            }
            
            console.error('Service creation failed:', errorMessage);
            showNotification(errorMessage, 'error');
        }
    } catch (error) {
        console.error('Error creating service:', error);
        
        if (error.name === 'TypeError' && error.message.includes('fetch')) {
            showNotification('Network error: Unable to connect to server', 'error');
        } else if (error.name === 'SyntaxError') {
            showNotification('Error: Invalid response from server', 'error');
        } else {
            showNotification(`Error: ${error.message}`, 'error');
        }
    } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<i class="fas fa-save"></i> Create Service';
    }
}

// Initialize service modal
function initializeServiceModal() {
    const modal = document.getElementById('SER-serviceModal');
    const openBtn = document.getElementById('ASer-createServiceBtn');
    const closeBtn = document.getElementById('SER-closeModal');
    const cancelBtn = document.getElementById('SER-cancelBtn');
    const saveBtn = document.getElementById('SER-saveBtn');
    
    if (openBtn) {
        openBtn.addEventListener('click', () => {
            if (modal) {
                modal.classList.add('SER-active');
                document.body.style.overflow = 'hidden';
                resetServiceForm();
            }
        });
    }
    
    if (closeBtn) closeBtn.addEventListener('click', closeServiceModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeServiceModal);
    
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeServiceModal();
        });
    }
    
    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            const formData = collectServiceFormData();
            
            if (currentEditingServiceId) {
                // Edit mode
                await updateService(currentEditingServiceId, formData);
            } else {
                // Create mode
                await createService(formData);
            }
        });
    }
}


// Initialize search functionality
function initializeSearch() {
    const searchInput = document.getElementById('ASer-searchInput');
    let searchTimeout;
    
    if (searchInput) {
        searchInput.addEventListener('input', function(e) {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                applyFilters(); 
            }, 500);
        });
    }
}
// Initialize category filter
function initializeCategoryFilter() {
    const categoryFilter = document.getElementById('ASer-categoryFilter');
    
    if (categoryFilter) {
        categoryFilter.addEventListener('change', applyFilters);
    }
}

// Initialize pricing filter
function initializePricingFilter() {
    const pricingFilter = document.getElementById('ASer-pricingFilter');
    
    if (pricingFilter) {
        pricingFilter.addEventListener('change', applyFilters);
    }
}

// Initialize sort filter
function initializeSortFilter() {
    const sortBy = document.getElementById('ASer-sortBy');
    
    if (sortBy) {
        sortBy.addEventListener('change', applyFilters);
    }
}

// Get all current filter values
function getFilterValues() {
    return {
        search: document.getElementById('ASer-searchInput')?.value || '',
        category: document.getElementById('ASer-categoryFilter')?.value || '',
        pricing_type: document.getElementById('ASer-pricingFilter')?.value || '',
        sortBy: document.getElementById('ASer-sortBy')?.value || 'name'
    };
}

// Apply all filters
function applyFilters() {
    const filters = getFilterValues();
    loadServices(filters);
}

// Sort services client-side
function sortServices(services, sortBy) {
    const sorted = [...services];
    
    switch(sortBy) {
        case 'name':
            sorted.sort((a, b) => a.name.localeCompare(b.name));
            break;
        case 'price':
            sorted.sort((a, b) => {
                const priceA = a.price || a.starts_from || 0;
                const priceB = b.price || b.starts_from || 0;
                return priceA - priceB;
            });
            break;
        case 'created':
            sorted.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
            break;
    }
    
    return sorted;
}

// Add animation styles
function addAnimationStyles() {
    if (!document.getElementById('service-animation-styles')) {
        const style = document.createElement('style');
        style.id = 'service-animation-styles';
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
}

// Prevent negative numbers in number inputs
function preventNegativeNumbers() {
    document.querySelectorAll('input[type="number"]').forEach(input => {
        input.addEventListener('input', function() {
            if (parseFloat(this.value) < 0) this.value = 0;
        });
    });
}

// Initialize everything on DOM ready
document.addEventListener('DOMContentLoaded', function() {
    console.log('Initializing Service Management...');
    
    // Add animation styles
    addAnimationStyles();
    
    // Initialize category management
    initializeCategoryModal();
    initializeCreateCategoryButton();
    initializeSeeAllToggle();
    
    // Initialize service management
    initializeServiceModal();
    handlePricingTypeChange();
    preventNegativeNumbers();
    
    // Initialize search
    initializeSearch();
    initializeCategoryFilter();
    initializePricingFilter();
    initializeSortFilter();
    
    // Load initial data
    loadCategories();
    populateCategoryFilter();
    loadServices();
    renderCategories();
    initializeStatusToggle();

});


let currentEditingServiceId = null;

// Fetch service details for editing
async function fetchServiceDetails(serviceId) {
    try {
        const token = getAuthToken();
        const response = await fetch(`${API_CONFIG.BASE_URL}/detail-services/${serviceId}/`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        
        if (!response.ok) {
            throw new Error(`Failed to fetch service: ${response.status}`);
        }
        
        const data = await response.json();
        console.log('Fetched service details:', data);
        return data;
    } catch (error) {
        console.error('Error fetching service details:', error);
        throw error;
    }
}

// Populate form with service data
function populateServiceForm(serviceData) {
    const nameInput = document.querySelector('input[name="name"]');
    const skuInput = document.querySelector('input[name="sku"]');
    const categorySelect = document.querySelector('select[name="category"]');
    const descriptionTextarea = document.querySelector('textarea[name="description"]');
    const pricingTypeSelect = document.querySelector('select[name="pricing_type"]');
    const currencySelect = document.querySelector('select[name="currency"]');
    const isActiveCheckbox = document.querySelector('input[name="is_active"]');
    
    if (nameInput) nameInput.value = serviceData.name || '';
    if (skuInput) skuInput.value = serviceData.sku || '';
    if (categorySelect) categorySelect.value = serviceData.category || '';
    if (descriptionTextarea) descriptionTextarea.value = serviceData.description || '';
    if (pricingTypeSelect) pricingTypeSelect.value = serviceData.pricing_type || '';
    if (currencySelect) currencySelect.value = serviceData.currency || 'INR';
    if (isActiveCheckbox) isActiveCheckbox.checked = serviceData.is_active !== false;
    
    // Trigger pricing type change
    if (pricingTypeSelect) {
        const event = new Event('change', { bubbles: true });
        pricingTypeSelect.dispatchEvent(event);
        
        setTimeout(() => {
            const priceInput = document.querySelector('input[name="price"]');
            const startsFromInput = document.querySelector('input[name="starts_from"]');
            const unitLabelInput = document.querySelector('input[name="unit_label"]');
            
            if (serviceData.pricing_type === 'negotiable') {
                if (startsFromInput) startsFromInput.value = serviceData.starts_from || '';
            } else {
                if (priceInput) priceInput.value = serviceData.price || '';
            }
            
            if (unitLabelInput) unitLabelInput.value = serviceData.unit_label || '';
        }, 100);
    }
    
    const durationInput = document.querySelector('input[name="duration_minutes"]');
    const preBookingInput = document.querySelector('input[name="pre_required_days"]');
    
    if (durationInput) durationInput.value = serviceData.duration_minutes || '';
    if (preBookingInput) preBookingInput.value = serviceData.pre_required_days || '';
}

// Open modal for editing
async function openServiceModalForEdit(serviceId) {
    const modal = document.getElementById('SER-serviceModal');
    const modalTitle = document.querySelector('#SER-serviceModal .SER-modal-title');
    const saveBtn = document.getElementById('SER-saveBtn');
    
    if (!modal) return;
    
    currentEditingServiceId = serviceId;
    
    if (modalTitle) modalTitle.textContent = 'Edit Service';
    if (saveBtn) saveBtn.innerHTML = '<i class="fas fa-save"></i> Update Service';
    
    showLoading(true);
    
    try {
        const serviceData = await fetchServiceDetails(serviceId);
        if (serviceData) {
            populateServiceForm(serviceData);
            modal.classList.add('SER-active');
            document.body.style.overflow = 'hidden';
        }
    } catch (error) {
        showNotification('Failed to load service details', 'error');
    } finally {
        showLoading(false);
    }
}

// Update service
async function updateService(serviceId, formData) {
    const saveBtn = document.getElementById('SER-saveBtn');
    
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Updating...';
    
    try {
        const token = getAuthToken();
        const response = await fetch(`${API_CONFIG.BASE_URL}/detail-services/${serviceId}/`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
                'X-CSRFToken': getCookie('csrftoken')
            },
            body: JSON.stringify(formData)
        });
        
        const result = await response.json();
        
        if (response.ok) {
            showNotification('Service updated successfully!', 'success');
            closeServiceModal();
            currentEditingServiceId = null;
            setTimeout(() => loadServices(), 500);
        } else {
            const errorMessage = result.detail || result.message || 'Failed to update service';
            showNotification(errorMessage, 'error');
        }
    } catch (error) {
        showNotification(`Error: ${error.message}`, 'error');
    } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<i class="fas fa-save"></i> Update Service';
    }
}

// Delete service
async function deleteServiceById(serviceId, serviceName) {
    showConfirmDialog(
        'Delete Service',
        `Are you sure you want to delete "${serviceName}"? This action will deactivate the service.`,
        async () => {
            showLoading(true);
            
            try {
                const token = getAuthToken();
                const response = await fetch(`${API_CONFIG.BASE_URL}/detail-services/${serviceId}/`, {
                    method: 'DELETE',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json',
                        'X-CSRFToken': getCookie('csrftoken')
                    }
                });
                
                if (response.ok || response.status === 204) {
                    showNotification('Service deleted successfully!', 'success');
                    setTimeout(() => loadServices(), 500);
                } else {
                    const result = await response.json();
                    const errorMessage = result.detail || result.message || 'Failed to delete service';
                    showErrorDialog('Deletion Failed', errorMessage);
                }
            } catch (error) {
                showErrorDialog('Error', `An error occurred: ${error.message}`);
            } finally {
                showLoading(false);
            }
        }
    );
}

// Updated close modal
function closeServiceModal() {
    const modal = document.getElementById('SER-serviceModal');
    const modalTitle = document.querySelector('#SER-serviceModal .SER-modal-title');
    const saveBtn = document.getElementById('SER-saveBtn');
    
    if (modal) {
        modal.classList.remove('SER-active');
        document.body.style.overflow = '';
        currentEditingServiceId = null;
        
        if (modalTitle) modalTitle.textContent = 'Create New Service';
        if (saveBtn) saveBtn.innerHTML = '<i class="fas fa-save"></i> Create Service';
        
        resetServiceForm();
    }
}

// Action button handlers - REPLACE YOUR OLD ONE WITH THIS
document.addEventListener('click', function(e) {
    // Edit Button
    if (e.target.closest('.tab-edit-btn')) {
        const btn = e.target.closest('.tab-edit-btn');
        const serviceId = btn.dataset.serviceId;
        openServiceModalForEdit(serviceId);
    }
    
    // Delete Button
    if (e.target.closest('.tab-delete-btn')) {
        const btn = e.target.closest('.tab-delete-btn');
        const serviceId = btn.dataset.serviceId;
        const row = btn.closest('tr');
        const serviceName = row.querySelector('.tab-service-name strong')?.textContent.trim();
        
        if (serviceName && serviceId) {
            deleteServiceById(serviceId, serviceName);
        }
    }

});