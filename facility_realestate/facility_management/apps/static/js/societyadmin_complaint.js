// =========================================
// SOCIETY ADMIN COMPLAINTS PAGE - JAVASCRIPT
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
// Get auth token
function getAuthToken() {
    return localStorage.getItem('authToken') || 
           getCookie('authToken') || 
           "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0b2tlbl90eXBlIjoiYWNjZXNzIiwiZXhwIjoxNzYxODIxOTE5LCJpYXQiOjE3NjE4MTgzMTksImp0aSI6IjRjMDViMTIzYzhiZDQ3NzM5OGYyNjMyM2I1MjZlMGYxIiwidXNlcl9pZCI6IjMxIn0.OloPLmjuCz4mEgcBa-rmrt6EvaRuB6B-9_O4fIoVFu8";
}
document.addEventListener('DOMContentLoaded', function() {
    // State management
    let state = {
        categories: [],
        complaints: [],
        currentCategoryStatus: 'active',
        currentComplaintFilter: 'pending',
        currentPage: 1,
        itemsPerPage: 10,
        filters: {
            search: '',
            category: '',
            priority: '',
            sortBy: 'created_at_desc'
        }
    };

    // DOM Elements
    const createCategoryBtn = document.getElementById('createCategoryBtn');
    const categoryModal = document.getElementById('categoryModal');
    const closeCategoryModalBtn = document.getElementById('closeCategoryModalBtn');
    const cancelCategoryBtn = document.getElementById('cancelCategoryBtn');
    const categoryForm = document.getElementById('categoryForm');
    
    const viewComplaintModal = document.getElementById('viewComplaintModal');
    const closeComplaintModalBtn = document.getElementById('closeComplaintModalBtn');
    
    const reviewModal = document.getElementById('reviewModal');
    const closeReviewModalBtn = document.getElementById('closeReviewModalBtn');
    const cancelReviewBtn = document.getElementById('cancelReviewBtn');
    const reviewForm = document.getElementById('reviewForm');

    // Initialize
    init();

    function init() {
        setupEventListeners();
        loadCategories();
        loadComplaints();
        updateStats();
    }

    function setupEventListeners() {
        // Category Modal
        createCategoryBtn.addEventListener('click', () => openCategoryModal());
        closeCategoryModalBtn.addEventListener('click', () => closeCategoryModal());
        cancelCategoryBtn.addEventListener('click', () => closeCategoryModal());
        categoryForm.addEventListener('submit', handleCategorySubmit);

        // Category Status Toggle
        document.querySelectorAll('.SAcomp-status-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                document.querySelectorAll('.SAcomp-status-btn').forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                state.currentCategoryStatus = this.dataset.status;
                loadCategories();
            });
        });

        // Complaint Filter Toggle
        document.querySelectorAll('.SAcomp-filter-btn').forEach(btn => {
            btn.addEventListener('click', function() {
                document.querySelectorAll('.SAcomp-filter-btn').forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                state.currentComplaintFilter = this.dataset.filter;
                state.currentPage = 1;
                loadComplaints();
            });
        });

        // Search and Filters
        document.getElementById('searchInput').addEventListener('input', debounce(function(e) {
            state.filters.search = e.target.value;
            state.currentPage = 1;
            loadComplaints();
        }, 300));

        document.getElementById('categoryFilter').addEventListener('change', function(e) {
            state.filters.category = e.target.value;
            state.currentPage = 1;
            loadComplaints();
        });

        document.getElementById('priorityFilter').addEventListener('change', function(e) {
            state.filters.priority = e.target.value;
            state.currentPage = 1;
            loadComplaints();
        });

        document.getElementById('sortBy').addEventListener('change', function(e) {
            state.filters.sortBy = e.target.value;
            loadComplaints();
        });

        // Review Modal
        closeComplaintModalBtn.addEventListener('click', () => closeComplaintModal());
        closeReviewModalBtn.addEventListener('click', () => closeReviewModal());
        cancelReviewBtn.addEventListener('click', () => closeReviewModal());
        reviewForm.addEventListener('submit', handleReviewSubmit);

        // Click outside modal to close
        window.addEventListener('click', function(e) {
            if (e.target === categoryModal) closeCategoryModal();
            if (e.target === viewComplaintModal) closeComplaintModal();
            if (e.target === reviewModal) closeReviewModal();
        });
    }

    // ========== CATEGORY MANAGEMENT ==========
    async function loadCategories() {
        try {
            const token = getAuthToken();
            const response = await fetch('/core/society-admin/complaint-category/', {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            
            if (!response.ok) throw new Error('Failed to load categories');
            
            const result = await response.json();
            
            // Handle the nested response structure
            state.categories = result.data?.categories || result.results || result.data || [];
            
            renderCategories();
            populateCategoryFilter();
        } catch (error) {
            state.categories = []; // Ensure it's always an array
            showToast('Failed to load categories', 'error');
        }
    }

    function renderCategories() {
        const categoriesList = document.getElementById('categoriesList');
        const categories = Array.isArray(state.categories) ? state.categories : [];

        const filteredCategories = categories.filter(cat => 
            cat.is_active === (state.currentCategoryStatus === 'active')
        );
        
        if (filteredCategories.length === 0) {
            categoriesList.innerHTML = `
                <div class="SAcomp-categories-empty">
                    <i class="fas fa-folder-open"></i>
                    <p>No ${state.currentCategoryStatus} categories found</p>
                </div>
            `;
            return;
        }

        categoriesList.innerHTML = filteredCategories.map(category => `
            <div class="SAcomp-category-item" data-id="${category.id}">
                <span class="SAcomp-category-name">
                    <i class="fas fa-tag"></i>
                    ${escapeHtml(category.name)}
                </span>
                <div class="SAcomp-category-actions">
                    <button class="SAcomp-category-btn edit" onclick="editCategory(${category.id})">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="SAcomp-category-btn delete" onclick="deleteCategory(${category.id})">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join('');
    }

    function populateCategoryFilter() {
        const categoryFilter = document.getElementById('categoryFilter');
        const categories = Array.isArray(state.categories) ? state.categories : [];
        const activeCategories = categories.filter(cat => cat.is_active);
        
        categoryFilter.innerHTML = '<option value="">All Categories</option>' + 
            activeCategories.map(cat => `<option value="${cat.id}">${escapeHtml(cat.name)}</option>`).join('');
    }

    function openCategoryModal(category = null) {
        const modalTitle = document.getElementById('categoryModalTitle');
        const categoryId = document.getElementById('categoryId');
        const categoryName = document.getElementById('categoryName');
        const categoryStatus = document.getElementById('categoryStatus');

        if (category) {
            modalTitle.innerHTML = '<i class="fas fa-edit"></i> Edit Category';
            categoryId.value = category.id || '';
            categoryName.value = category.name || '';
            // FIXED: Handle undefined/null is_active safely
            categoryStatus.value = (category.is_active !== undefined && category.is_active !== null) 
                ? category.is_active.toString() 
                : 'true';
        } else {
            modalTitle.innerHTML = '<i class="fas fa-folder-plus"></i> Add Category';
            categoryId.value = '';
            categoryName.value = '';
            categoryStatus.value = 'true';
        }

        categoryModal.classList.add('active');
    }

    function closeCategoryModal() {
        categoryModal.classList.remove('active');
        categoryForm.reset();
    }

    async function handleCategorySubmit(e) {
        e.preventDefault();
        
        const categoryId = document.getElementById('categoryId').value;
        const formData = {
            name: document.getElementById('categoryName').value.trim(),
            is_active: document.getElementById('categoryStatus').value === 'true'
        };

        if (!formData.name) {
            showToast('Category name is required', 'error');
            return;
        }

        try {
            const token = getAuthToken();
            const url = categoryId 
                ? `/core/society-admin/complaint-category/${categoryId}/`
                : '/core/society-admin/complaint-category/';
            
            const method = categoryId ? 'PUT' : 'POST';
            
            const response = await fetch(url, {
                method: method,
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify(formData)
            });

            const result = await response.json();

            if (!response.ok) {
                // FIXED: Extract error message from various possible locations
                const errorMessage = result.message || 
                                    result.error || 
                                    result.detail || 
                                    result.name?.[0] ||  // Handle field-specific errors
                                    'Failed to save category';
                throw new Error(errorMessage);
            }

            showNotification(
            `Category ${categoryId ? 'updated' : 'created'} successfully!`,
            'success'
        );
            closeCategoryModal();
            loadCategories();
        } catch (error) {
            console.error('Error saving category:', error);
            showToast(error.message || 'Failed to save category', 'error');
        }
    }

    window.editCategory = async function(categoryId) {
        try {
            const token = getAuthToken();
            const response = await fetch(`/core/society-admin/complaint-category/${categoryId}/`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            
            if (!response.ok) throw new Error('Failed to load category');
            
            const result = await response.json();
            
            // FIXED: Extract category from nested structure
            const category = result.data?.category || result.data || result;
            
            openCategoryModal(category);
        } catch (error) {
            console.error('Error loading category:', error);
            showToast('Failed to load category', 'error');
        }
    };

   window.deleteCategory = async function(categoryId) {
    // Get the category name for the confirmation dialog
    const category = state.categories.find(cat => cat.id === categoryId);
    const categoryName = category ? category.name : 'this category';
    
    // Show custom confirmation dialog
    showConfirmDialog(
        'Delete Category',
        `Are you sure you want to delete "${categoryName}"? This action cannot be undone.`,
        async () => {
            // User confirmed - proceed with deletion
            showLoading(true);
            
            try {
                const token = getAuthToken();
                const response = await fetch(`/core/society-admin/complaint-category/${categoryId}/`, {
                    method: 'DELETE',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'X-CSRFToken': getCookie('csrftoken')
                    }
                });
                
                if (response.ok || response.status === 204) {
                    showNotification('Category deleted successfully!', 'success');
                    
                    // Reload categories
                    setTimeout(() => {
                        loadCategories();
                        populateCategoryFilter();
                    }, 500);
                } else {
                    const result = await response.json();
                    const errorMessage = result.message || result.detail || result.error || 'Failed to delete category';
                    
                    // Check if error is due to complaints being assigned
                    if (errorMessage.toLowerCase().includes('complaint') || 
                        errorMessage.toLowerCase().includes('assigned') ||
                        errorMessage.toLowerCase().includes('associated') ||
                        errorMessage.toLowerCase().includes('in use') ||
                        response.status === 400) {
                        
                        showErrorDialog(
                            'Cannot Delete Category',
                            `This category cannot be deleted because complaints are currently assigned to it. Please reassign or resolve those complaints first before deleting this category.`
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
            }
    );
};

    // Custom confirmation dialog function
    function showDeleteConfirmation(title, message, onConfirm) {
        // Create modal HTML
        const modalHTML = `
            <div class="SAcomp-modal active" id="deleteConfirmModal">
                <div class="SAcomp-modal-content" style="max-width: 400px;">
                    <div class="SAcomp-modal-header">
                        <h2><i class="fas fa-exclamation-triangle" style="color: #e74c3c;"></i> ${title}</h2>
                    </div>
                    <div class="SAcomp-modal-body">
                        <p style="margin: 20px 0; text-align: center;">${message}</p>
                    </div>
                    <div class="SAcomp-modal-footer" style="display: flex; gap: 10px; justify-content: flex-end;">
                        <button type="button" class="SAcomp-btn-secondary" onclick="closeDeleteConfirmation()">
                            <i class="fas fa-times"></i> Cancel
                        </button>
                        <button type="button" class="SAcomp-btn-danger" id="confirmDeleteBtn">
                            <i class="fas fa-trash"></i> Delete
                        </button>
                    </div>
                </div>
            </div>
        `;

        // Remove existing modal if any
        const existingModal = document.getElementById('deleteConfirmModal');
        if (existingModal) {
            existingModal.remove();
        }

        // Add modal to body
        document.body.insertAdjacentHTML('beforeend', modalHTML);

        // Add event listeners
        document.getElementById('confirmDeleteBtn').addEventListener('click', () => {
            closeDeleteConfirmation();
            onConfirm();
        });

        // Close on backdrop click
        document.getElementById('deleteConfirmModal').addEventListener('click', (e) => {
            if (e.target.id === 'deleteConfirmModal') {
                closeDeleteConfirmation();
            }
        });
    }

    function closeDeleteConfirmation() {
        const modal = document.getElementById('deleteConfirmModal');
        if (modal) {
            modal.remove();
        }
    }

    // ========== COMPLAINT MANAGEMENT ==========

    async function loadComplaints() {
        try {
            const token = getAuthToken();
            // Build query params
            const params = new URLSearchParams();
            
            // Filter by major status (pending/completed)
            if (state.currentComplaintFilter === 'pending') {
                params.append('status', 'pending');
            } 
            else if (state.currentComplaintFilter === 'rejected') {
                params.append('status', 'rejected');
            }
            else {                
                params.append('status', 'resolved');
            }
            
            if (state.filters.search) params.append('search', state.filters.search);
            if (state.filters.category) params.append('category', state.filters.category);
            if (state.filters.priority) params.append('priority', state.filters.priority);
            params.append('ordering', getSortingParam());
            params.append('page', state.currentPage);
            params.append('page_size', state.itemsPerPage);

            const response = await fetch(`/core/resident/complaints/?${params}`,  {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
            if (!response.ok) throw new Error('Failed to load complaints');
            
            const result = await response.json();
            state.complaints = result.data?.complaints || 
                          result.data?.results || 
                          result.results || 
                          result.data || 
                          [];
            
            renderComplaints();
            renderPagination(result);
        } catch (error) {
            console.error('Error loading complaints:', error);
            showToast('Failed to load complaints', 'error');
        }
    }

    function getSortingParam() {
        const sortMap = {
            'created_at_desc': '-created_at',
            'created_at_asc': 'created_at',
            'priority_desc': '-priority'
        };
        return sortMap[state.filters.sortBy] || '-created_at';
    }

    function renderComplaints() {
        const tableBody = document.getElementById('complaintsTableBody');
        const complaints = Array.isArray(state.complaints) ? state.complaints : [];
        if (complaints.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="8" class="SAcomp-table-empty">
                        <i class="fas fa-inbox"></i>
                        <p>No complaints found</p>
                    </td>
                </tr>
            `;
            return;
        }

        tableBody.innerHTML = complaints.map(complaint => `
            <tr>
                <td><span class="SAcomp-complaint-number">${escapeHtml(complaint.complaint_number)}</span></td>
                <td><span class="SAcomp-complaint-title">${escapeHtml(complaint.title)}</span></td>
                <td>${escapeHtml(complaint.category?.name || 'N/A')}</td>
                <td>${escapeHtml(getResidentName(complaint))}</td>
                <td><span class="SAcomp-priority-badge ${complaint.priority}">${capitalizeFirst(complaint.priority)}</span></td>
                <td><span class="SAcomp-status-badge ${complaint.status}">${capitalizeFirst(complaint.status)}</span></td>
                <td>${formatDate(complaint.created_at)}</td>
                <td>
                    <div class="SAcomp-action-buttons">
                        <button class="SAcomp-action-btn view" onclick="viewComplaint(${complaint.id})" title="View Details">
                            <i class="fas fa-eye"></i>
                        </button>
                        ${complaint.status === 'pending' ? `
                            <button class="SAcomp-action-btn resolve" onclick="openReviewModal(${complaint.id}, 'resolve')" title="Resolved">
                                <i class="fas fa-check"></i>
                            </button>
                            <button class="SAcomp-action-btn reject" onclick="openReviewModal(${complaint.id}, 'reject')" title="Reject">
                                <i class="fas fa-times"></i>
                            </button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `).join('');
    }

    function renderPagination(data) {
        const pagination = document.getElementById('pagination');
        
        if (!data.count || data.count <= state.itemsPerPage) {
            pagination.innerHTML = '';
            return;
        }

        const totalPages = Math.ceil(data.count / state.itemsPerPage);
        let paginationHTML = '';

        // Previous button
        paginationHTML += `
            <button ${state.currentPage === 1 ? 'disabled' : ''} 
                    onclick="changePage(${state.currentPage - 1})">
                <i class="fas fa-chevron-left"></i>
            </button>
        `;

        // Page numbers
        for (let i = 1; i <= totalPages; i++) {
            if (i === 1 || i === totalPages || (i >= state.currentPage - 1 && i <= state.currentPage + 1)) {
                paginationHTML += `
                    <button class="${i === state.currentPage ? 'active' : ''}" 
                            onclick="changePage(${i})">
                        ${i}
                    </button>
                `;
            } else if (i === state.currentPage - 2 || i === state.currentPage + 2) {
                paginationHTML += '<span>...</span>';
            }
        }

        // Next button
        paginationHTML += `
            <button ${state.currentPage === totalPages ? 'disabled' : ''} 
                    onclick="changePage(${state.currentPage + 1})">
                <i class="fas fa-chevron-right"></i>
            </button>
        `;

        pagination.innerHTML = paginationHTML;
    }

    window.changePage = function(page) {
        state.currentPage = page;
        loadComplaints();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.viewComplaint = async function(complaintId) {
        try {
            const token = getAuthToken();
            const response = await fetch(`/core/resident/complaints/${complaintId}/`,{
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
            if (!response.ok) throw new Error('Failed to load complaint details');
            
            const result = await response.json();
            
            // Handle nested response structure
            const complaint = result.data?.complaint || result.data || result;
            
            renderComplaintDetails(complaint);
            viewComplaintModal.classList.add('active');
        } catch (error) {
            console.error('Error loading complaint:', error);
            showToast('Failed to load complaint details', 'error');
        }
    };

    function renderComplaintDetails(complaint) {
    const detailsContainer = document.getElementById('complaintDetailsContent');
    
    // Build images HTML
    let imagesHTML = '';
    
    // Check for images array first (from list view)
    if (complaint.images && Array.isArray(complaint.images) && complaint.images.length > 0) {
        console.log('Using images array');
        imagesHTML = `
            <div class="info-item full-width">
                <label>Attached Images:</label>
                <div class="complaint-images-grid">
                    ${complaint.images.map((img, index) => `
                        <img src="${img}" 
                             alt="Complaint Image ${index + 1}" 
                             class="complaint-image"
                             onclick="openImageModal('${img}')"
                             onerror="console.error('Failed to load image:', '${img}')">
                    `).join('')}
                </div>
            </div>
        `;
    } 
    // Check for individual image fields (from detail view)
    else {
        const imageUrls = [];
        if (complaint.image_1) imageUrls.push(complaint.image_1);
        if (complaint.image_2) imageUrls.push(complaint.image_2);
        if (complaint.image_3) imageUrls.push(complaint.image_3);
        
        console.log('Using individual image fields:', imageUrls);
        
        if (imageUrls.length > 0) {
            imagesHTML = `
                <div class="info-item full-width">
                    <label>Attached Images:</label>
                    <div class="complaint-images-grid">
                        ${imageUrls.map((img, index) => `
                            <img src="${img}" 
                                 alt="Complaint Image ${index + 1}" 
                                 class="complaint-image"
                                 onclick="openImageModal('${img}')"
                                 onerror="console.error('Failed to load image:', '${img}')">
                        `).join('')}
                    </div>
                </div>
            `;
        }
    }
    
    detailsContainer.innerHTML = `
        <div class="complaint-detail-wrapper">
            <!-- Complaint & Resident Info Side by Side -->
            <div class="complaint-header-row">
                <!-- Complaint Details -->
                <div class="complaint-info-section">
                    <h3><i class="fas fa-file-alt"></i> Complaint Details</h3>
                    <div class="info-grid">
                        <div class="info-item">
                            <label>Complaint Number:</label>
                            <span class="value">${escapeHtml(complaint.complaint_number)}</span>
                        </div>
                        <div class="info-item">
                            <label>Title:</label>
                            <span class="value">${escapeHtml(complaint.title)}</span>
                        </div>
                        <div class="info-item">
                            <label>Category:</label>
                            <span class="value">${escapeHtml(complaint.category?.name || 'N/A')}</span>
                        </div>
                        <div class="info-item">
                            <label>Priority:</label>
                            <span class="SAcomp-priority-badge ${complaint.priority}">${capitalizeFirst(complaint.priority)}</span>
                        </div>
                        <div class="info-item">
                            <label>Status:</label>
                            <span class="SAcomp-status-badge ${complaint.status}">${capitalizeFirst(complaint.status)}</span>
                        </div>
                        <div class="info-item">
                            <label>Created:</label>
                            <span class="value">${formatDateTime(complaint.created_at)}</span>
                        </div>
                        <div class="info-item full-width">
                            <label>Description:</label>
                            <p class="description">${escapeHtml(complaint.description)}</p>
                        </div>
                        ${imagesHTML}
                    </div>
                </div>

                <!-- Resident Details -->
                <div class="resident-info-section">
                    <h3><i class="fas fa-user"></i> Resident Details</h3>
                    <div class="info-grid">
                        <div class="info-item">
                            <label>Name:</label>
                            <span class="value">${escapeHtml(complaint.resident?.name || getResidentName(complaint))}</span>
                        </div>
                        <div class="info-item">
                            <label>Flat Number:</label>
                            <span class="value">${escapeHtml(complaint.resident?.flat_number || 'N/A')}</span>
                        </div>
                        <div class="info-item">
                            <label>Tower:</label>
                            <span class="value">${escapeHtml(complaint.resident?.tower || 'N/A')}</span>
                        </div>
                        <div class="info-item">
                            <label>Contact:</label>
                            <span class="value">${escapeHtml(complaint.resident?.phone || complaint.phone || 'N/A')}</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Comments Section -->
            <div class="comments-section">
                <div class="comments-header">
                    <h3><i class="fas fa-comments"></i> Comments</h3>
                    <button class="SAcomp-btn-primary btn-sm" onclick="toggleCommentForm()">
                        <i class="fas fa-plus"></i> Add Comment
                    </button>
                </div>

                <!-- Add Comment Form (Hidden by default) -->
                <div class="comment-form-wrapper" id="commentFormWrapper" style="display: none;">
                    <form id="addCommentForm" onsubmit="submitComment(event, ${complaint.id})">
                        <div class="form-group">
                            <textarea 
                                id="commentText" 
                                class="form-control" 
                                rows="3" 
                                placeholder="Write your comment here..."
                                required
                            ></textarea>
                        </div>
                        <div class="form-group">
                            <label class="upload-label">
                                <i class="fas fa-image"></i> Attach Image (Optional)
                                <input 
                                    type="file" 
                                    id="commentImage" 
                                    accept="image/*"
                                    style="display: none;"
                                    onchange="previewCommentImage(this)"
                                >
                            </label>
                            <div id="imagePreview" class="image-preview"></div>
                        </div>
                        <div class="form-actions">
                            <button type="button" class="SAcomp-btn-secondary btn-sm" onclick="toggleCommentForm()">
                                <i class="fas fa-times"></i> Cancel
                            </button>
                            <button type="submit" class="SAcomp-btn-primary btn-sm">
                                <i class="fas fa-paper-plane"></i> Post Comment
                            </button>
                        </div>
                    </form>
                </div>

                <!-- Comments List -->
                <div class="comments-list" id="commentsList">
                    <div class="loading-comments">
                        <i class="fas fa-spinner fa-spin"></i> Loading comments...
                    </div>
                </div>
            </div>

            <!-- Action Buttons -->
            ${(complaint.status === 'pending' || complaint.status === 'open' || complaint.status === 'submitted') ? `
                <div class="complaint-actions">
                    <button class="SAcomp-btn-success" onclick="openReviewModalFromDetail(${complaint.id}, 'resolve')">
                        <i class="fas fa-check-circle"></i> Mark as Resolved
                    </button>
                    <button class="SAcomp-btn-danger" onclick="openReviewModalFromDetail(${complaint.id}, 'reject')">
                        <i class="fas fa-times-circle"></i> Reject Complaint
                    </button>
                </div>
            ` : `
                <div class="complaint-status-info">
                    <div class="status-badge-large ${complaint.status}">
                        <i class="fas fa-info-circle"></i>
                        This complaint has been ${complaint.status}
                    </div>
                </div>
            `}
        </div>
    `;

    // Load comments after rendering
    loadComments(complaint.id);
}

    function closeComplaintModal() {
        viewComplaintModal.classList.remove('active');
    }

    // ========== REVIEW (RESOLVE/REJECT) ==========

    window.openReviewModal = function(complaintId, action) {
        const modalTitle = document.getElementById('reviewModalTitle');
        const reviewComplaintId = document.getElementById('reviewComplaintId');
        const reviewAction = document.getElementById('reviewAction');
        const reviewNotes = document.getElementById('reviewNotes');
        const submitBtn = document.getElementById('submitReviewBtn');

        reviewComplaintId.value = complaintId;
        reviewAction.value = action;
        reviewNotes.value = '';

        if (action === 'resolve') {
            modalTitle.innerHTML = '<i class="fas fa-check-circle"></i> Resolved Complaint';
            submitBtn.className = 'SAcomp-btn-primary';
            submitBtn.innerHTML = '<i class="fas fa-check"></i> Resolve';
        } else {
            modalTitle.innerHTML = '<i class="fas fa-times-circle"></i> Reject Complaint';
            submitBtn.className = 'SAcomp-btn-danger';
            submitBtn.innerHTML = '<i class="fas fa-times"></i> Reject';
        }

        reviewModal.classList.add('active');
    };

    function closeReviewModal() {
        reviewModal.classList.remove('active');
        reviewForm.reset();
    }

    async function handleReviewSubmit(e) {
        e.preventDefault();
        
        const complaintId = document.getElementById('reviewComplaintId').value;
        const action = document.getElementById('reviewAction').value;
        const notes = document.getElementById('reviewNotes').value.trim();

        if (!notes) {
            showToast('Review notes are required', 'error');
            return;
        }

        try {
            const token = getAuthToken();
            const response = await fetch(`/core/society-admin/complaints/approve/${complaintId}/`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({ review_notes: notes, action: action })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || `Failed to ${action} complaint`);
            }

            showToast(`Complaint ${action}d successfully`, 'success');
            closeReviewModal();
            loadComplaints();
            updateStats();
        } catch (error) {
            console.error(`Error ${action}ing complaint:`, error);
            showToast(error.message || `Failed to ${action} complaint`, 'error');
        }
    }

    // ========== STATISTICS ==========

    async function updateStats() {
        try {
            const response = await fetch('/core/society-admin/complaints/stats/');
            if (!response.ok) throw new Error('Failed to load stats');
            
            const stats = await response.json();
            
            document.getElementById('pendingCount').textContent = stats.pending || 0;
            document.getElementById('approvedCount').textContent = stats.approved || 0;
            document.getElementById('rejectedCount').textContent = stats.rejected || 0;
            document.getElementById('totalCount').textContent = stats.total || 0;
        } catch (error) {
            console.error('Error loading stats:', error);
            // Don't show error toast for stats as it's not critical
        }
    }

    // ========== UTILITY FUNCTIONS ==========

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

    function capitalizeFirst(str) {
        if (!str) return '';
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    function formatDate(dateString) {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-IN', { 
            year: 'numeric', 
            month: 'short', 
            day: 'numeric' 
        });
    }

    function formatDateTime(dateString) {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        return date.toLocaleString('en-IN', { 
            year: 'numeric', 
            month: 'short', 
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    function getResidentName(complaint) {
        if (complaint.resident?.name) {
            return complaint.resident.name;
        }
        
        // Check if user data exists on resident
        if (complaint.resident?.user) {
            const user = complaint.resident.user;
            if (user.first_name || user.last_name) {
                return `${user.first_name || ''} ${user.last_name || ''}`.trim();
            }
            if (user.username) {
                return user.username;
            }
        }
        
        // Check if name is directly on resident object (other formats)
        if (complaint.resident?.first_name || complaint.resident?.last_name) {
            return `${complaint.resident.first_name || ''} ${complaint.resident.last_name || ''}`.trim();
        }
        
        if (complaint.resident?.username) {
            return complaint.resident.username;
        }
        
        return 'N/A';
    }

    function escapeHtml(text) {
        if (!text) return '';
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return text.toString().replace(/[&<>"']/g, m => map[m]);
    }

    function showToast(message, type = 'info') {
        // Create toast element
        const toast = document.createElement('div');
        toast.className = `SAcomp-toast SAcomp-toast-${type}`;
        
        const icon = type === 'success' ? 'fa-check-circle' : 
                     type === 'error' ? 'fa-exclamation-circle' : 
                     'fa-info-circle';
        
        toast.innerHTML = `
            <i class="fas ${icon}"></i>
            <span>${escapeHtml(message)}</span>
        `;
        
        document.body.appendChild(toast);
        
        // Show toast
        setTimeout(() => toast.classList.add('show'), 100);
        
        // Remove toast
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    window.openImageModal = function(imageSrc) {
        const modal = document.createElement('div');
        modal.className = 'SAcomp-image-modal';
        modal.innerHTML = `
            <div class="SAcomp-image-modal-content">
                <span class="SAcomp-image-modal-close">&times;</span>
                <img src="${imageSrc}" alt="Full size image">
            </div>
        `;
        
        document.body.appendChild(modal);
        modal.classList.add('active');
        
        const closeBtn = modal.querySelector('.SAcomp-image-modal-close');
        closeBtn.addEventListener('click', () => {
            modal.classList.remove('active');
            setTimeout(() => modal.remove(), 300);
        });
        
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('active');
                setTimeout(() => modal.remove(), 300);
            }
        });
    };
    // ========== COMMENTS MANAGEMENT ==========

    let currentEditingCommentId = null;

    window.toggleCommentForm = function() {
        const formWrapper = document.getElementById('commentFormWrapper');
        const isVisible = formWrapper.style.display !== 'none';
        
        if (isVisible) {
            formWrapper.style.display = 'none';
            document.getElementById('addCommentForm').reset();
            document.getElementById('imagePreview').innerHTML = '';
            currentEditingCommentId = null;
        } else {
            formWrapper.style.display = 'block';
            document.getElementById('commentText').focus();
        }
    };

    window.previewCommentImage = function(input) {
        const preview = document.getElementById('imagePreview');
        
        if (input.files && input.files[0]) {
            const reader = new FileReader();
            
            reader.onload = function(e) {
                preview.innerHTML = `
                    <div class="preview-container">
                        <img src="${e.target.result}" alt="Preview">
                        <button type="button" class="remove-preview" onclick="removeImagePreview()">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                `;
            };
            
            reader.readAsDataURL(input.files[0]);
        }
    };

    window.removeImagePreview = function() {
        document.getElementById('imagePreview').innerHTML = '';
        document.getElementById('commentImage').value = '';
    };

    async function loadComments(complaintId) {
        try {
            const token = getAuthToken();
            const response = await fetch(`/core/resident/complaint/${complaintId}/comments/`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            
            if (!response.ok) throw new Error('Failed to load comments');
            
            const result = await response.json();
            const comments = result.data?.comments || result.results || result.data || [];
            
            renderComments(comments, complaintId);
        } catch (error) {
            console.error('Error loading comments:', error);
            document.getElementById('commentsList').innerHTML = `
                <div class="no-comments">
                    <i class="fas fa-comment-slash"></i>
                    <p>Failed to load comments</p>
                </div>
            `;
        }
    }

    function renderComments(comments, complaintId) {
        const commentsList = document.getElementById('commentsList');
        
        if (!comments || comments.length === 0) {
            commentsList.innerHTML = `
                <div class="no-comments">
                    <i class="fas fa-comments"></i>
                    <p>No comments yet. Be the first to comment!</p>
                </div>
            `;
            return;
        }
        
        commentsList.innerHTML = comments.map(comment => {
            // Get user type - check nested user object first
            const userType = comment.user?.user_type || comment.commented_by?.user_type || comment.user_type;
            const isAdmin = userType === 'society_admin';
            
            // Get user name - handle the actual data structure
            let userName = 'Unknown User';
            
            // Check if user object exists and has a name property
            if (comment.user?.name) {
                userName = comment.user.name;
            } else if (comment.commented_by) {
                // Handle commented_by structure (if it exists in other contexts)
                const firstName = comment.commented_by.first_name || '';
                const lastName = comment.commented_by.last_name || '';
                const fullName = `${firstName} ${lastName}`.trim();
                userName = fullName || comment.commented_by.name || comment.commented_by.username || 'Unknown User';
            } else if (comment.username) {
                userName = comment.username;
            } else if (comment.name) {
                userName = comment.name;
            }
            
            return `
                <div class="comment-item ${isAdmin ? 'admin-comment' : 'resident-comment'}">
                    <div class="comment-header">
                        <div class="comment-author">
                            <div class="author-avatar">
                                <i class="fas fa-user${isAdmin ? '-shield' : ''}"></i>
                            </div>
                            <div class="author-info">
                                <span class="author-name">${escapeHtml(userName)}</span>
                                <span class="author-role">${isAdmin ? 'Society Admin' : 'Resident'}</span>
                            </div>
                        </div>
                        <div class="comment-meta">
                            <span class="comment-time">${formatDateTime(comment.created_at)}</span>
                            ${isAdmin ? `
                                <div class="comment-actions">
                                    <button class="comment-action-btn edit" onclick="editComment(${comment.id}, \`${escapeHtml(comment.comment).replace(/`/g, '\\`')}\`, '${comment.image || ''}')" title="Edit">
                                        <i class="fas fa-edit"></i>
                                    </button>
                                    <button class="comment-action-btn delete" onclick="deleteComment(${comment.id}, ${complaintId})" title="Delete">
                                        <i class="fas fa-trash"></i>
                                    </button>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                    <div class="comment-body">
                        <p>${escapeHtml(comment.comment)}</p>
                        ${comment.image ? `
                            <img src="${comment.image}" 
                                alt="Comment attachment" 
                                class="comment-image"
                                onclick="openImageModal('${comment.image}')">
                        ` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

    window.submitComment = async function(event, complaintId) {
        event.preventDefault();
        
        const commentText = document.getElementById('commentText').value.trim();
        const imageFile = document.getElementById('commentImage').files[0];
        
        if (!commentText) {
            showNotification('Comment text is required', 'error');
            return;
        }
        
        const formData = new FormData();
        formData.append('comment', commentText);
        if (imageFile) {
            formData.append('image', imageFile);
        }
        
        try {
            const token = getAuthToken();
            const url = currentEditingCommentId 
                ? `/core/resident/complaint/${complaintId}/comment/${currentEditingCommentId}/`
                : `/core/resident/complaint/${complaintId}/comments/`;
            
            const method = currentEditingCommentId ? 'PUT' : 'POST';
            
            const response = await fetch(url, {
                method: method,
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
                body: formData
            });
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.message || 'Failed to save comment');
            }
            
            showNotification(
                currentEditingCommentId ? 'Comment updated successfully!' : 'Comment posted successfully!', 
                'success'
            );
            
            toggleCommentForm();
            loadComments(complaintId);
            currentEditingCommentId = null;
        } catch (error) {
            console.error('Error saving comment:', error);
            showNotification(error.message || 'Failed to save comment', 'error');
        }
    };

    window.editComment = function(commentId, commentText, imageUrl) {
        currentEditingCommentId = commentId;
        
        const formWrapper = document.getElementById('commentFormWrapper');
        formWrapper.style.display = 'block';
        
        document.getElementById('commentText').value = commentText;
        
        if (imageUrl) {
            document.getElementById('imagePreview').innerHTML = `
                <div class="preview-container">
                    <img src="${imageUrl}" alt="Current Image">
                    <button type="button" class="remove-preview" onclick="removeImagePreview()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            `;
        }
        
        document.getElementById('commentText').focus();
    };

    window.deleteComment = function(commentId, complaintId) {
        showConfirmDialog(
            'Delete Comment',
            'Are you sure you want to delete this comment? This action cannot be undone.',
            async () => {
                try {
                    const token = getAuthToken();
                    const response = await fetch(`/core/resident/complaint/${complaintId}/comment/${commentId}/`, {
                        method: 'DELETE',
                        headers: {
                            'Authorization': `Bearer ${token}`,
                        }
                    });
                    
                    if (response.ok || response.status === 204) {
                        showNotification('Comment deleted successfully!', 'success');
                        loadComments(complaintId);
                    } else {
                        throw new Error('Failed to delete comment');
                    }
                } catch (error) {
                    console.error('Error deleting comment:', error);
                    showNotification('Failed to delete comment', 'error');
                }
            }
        );
    };

    window.openReviewModalFromDetail = function(complaintId, action) {
        closeComplaintModal();
        openReviewModal(complaintId, action);
    };
});