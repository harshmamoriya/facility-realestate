// =========================================
// SOCIETY ADMIN DOCUMENTS PAGE - JAVASCRIPT
// =========================================

// Utility Functions from shared code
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

function getAuthToken() {
    return localStorage.getItem('authToken') || 
           getCookie('authToken') || 
           "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0b2tlbl90eXBlIjoiYWNjZXNzIiwiZXhwIjoxNzYxOTA1NDQ0LCJpYXQiOjE3NjE5MDE4NDQsImp0aSI6IjY5YzA3YWRmYzlhNjQ0NGZiZTk2MWJkNjY0NzJhNTljIiwidXNlcl9pZCI6IjMxIn0.3O2XiJ9p2iWCycYrcuXGbCz1eH3jtx7zcGXC1pSmzlI";
}

function showNotification(message, type = 'info') {
    const existing = document.querySelector('.doc-notification');
    if (existing) existing.remove();
    
    const notification = document.createElement('div');
    notification.className = `doc-notification doc-notification-${type}`;
    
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
        background: type === 'success' ? '#10b981' : 
                   type === 'error' ? '#ef4444' : '#3b82f6',
        color: 'white',
        borderRadius: '8px',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
        zIndex: '10001',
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

function showLoading(show = true) {
    let loader = document.getElementById('doc-loader');
    
    if (show && !loader) {
        loader = document.createElement('div');
        loader.id = 'doc-loader';
        loader.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: white;
            padding: 30px;
            border-radius: 12px;
            box-shadow: 0 4px 20px rgba(0,0,0,0.15);
            z-index: 10000;
            text-align: center;
        `;
        loader.innerHTML = `
            <i class="fas fa-spinner fa-spin" style="font-size: 32px; color: #10b981;"></i>
            <p style="margin-top: 15px; color: #4a5568;">Loading...</p>
        `;
        document.body.appendChild(loader);
    } else if (!show && loader) {
        loader.remove();
    }
}

function showConfirmDialog(title, message, onConfirm, onCancel) {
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
        z-index: 10002;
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
            <button id="confirm-action-btn" style="
                padding: 10px 20px;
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
    
    cancelBtn.addEventListener('mouseenter', () => {
        cancelBtn.style.background = '#f3f4f6';
    });
    cancelBtn.addEventListener('mouseleave', () => {
        cancelBtn.style.background = 'white';
    });
    
    actionBtn.addEventListener('mouseenter', () => {
        actionBtn.style.background = '#b91c1c';
    });
    actionBtn.addEventListener('mouseleave', () => {
        actionBtn.style.background = '#dc2626';
    });
    
    cancelBtn.addEventListener('click', () => {
        dialog.remove();
        if (onCancel) onCancel();
    });
    
    actionBtn.addEventListener('click', () => {
        dialog.remove();
        if (onConfirm) onConfirm();
    });
    
    dialog.addEventListener('click', (e) => {
        if (e.target === dialog) {
            dialog.remove();
            if (onCancel) onCancel();
        }
    });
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

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
    });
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

function formatStatus(status) {
    const labels = {
        'pending_upload': 'Pending Upload',
        'under_review': 'Under Review',
        'approved': 'Approved',
        'rejected': 'Rejected',
        'expired': 'Expired'
    };
    return labels[status] || status;
}

function getInitials(name) {
    if (!name) return 'NA';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
}

// =========================================
// MAIN APPLICATION - State management
// =========================================
const state = {
    templates: [],
    residents: [],
    currentPage: 1,
    itemsPerPage: 10,
    filters: {
        search: '',
        status: '',
        sortBy: 'created_at_desc'
    },
    expandedTemplates: new Set()
};

// Move getSortingParam outside DOMContentLoaded
function getSortingParam() {
    const sortMap = {
        'created_at_desc': '-created_at',
        'created_at_asc': 'created_at',
        'name_asc': 'name',
        'name_desc': '-name'
    };
    return sortMap[state.filters.sortBy] || '-created_at';
}

// Move renderTemplates outside DOMContentLoaded
function renderTemplates() {
    const templatesList = document.getElementById('templatesList');
    
    if (state.templates.length === 0) {
        templatesList.innerHTML = `
            <div class="SADoc-empty-state">
                <i class="fas fa-file-medical"></i>
                <h3>No templates found</h3>
                <p>Create your first document template to get started</p>
            </div>
        `;
        return;
    }

    templatesList.innerHTML = state.templates.map(template => {
        const isExpanded = state.expandedTemplates.has(template.id);
        return `
            <div class="SADoc-template-card" data-template-id="${template.id}">
                <div class="SADoc-template-header" onclick="toggleTemplate(${template.id})">
                    <div class="SADoc-template-info">
                        <div class="SADoc-template-details">
                            <h3 class="SADoc-template-name">
                                ${escapeHtml(template.name)}
                                ${template.is_mandatory ? '<span class="SADoc-badge mandatory"><i class="fas fa-exclamation-circle"></i> Mandatory</span>' : ''}
                            </h3>
                            <div class="SADoc-template-meta">
                                <span class="SADoc-meta-item">
                                    <i class="fas fa-clock"></i>
                                    ${template.due_days} days
                                </span>
                                ${template.has_expiry ? '<span class="SADoc-meta-item"><i class="fas fa-calendar-times"></i> Expiry Required</span>' : ''}
                            </div>
                        </div>
                    </div>
                    <div class="SADoc-template-badges">
                        ${!template.is_active ? '<span class="SADoc-badge optional">Inactive</span>' : ''}
                    </div>
                    <div class="SADoc-template-actions" onclick="event.stopPropagation()">
                        <button class="SADoc-action-btn assign" onclick="openAssignModal(${template.id})" title="Assign to Residents">
                            <i class="fas fa-user-plus"></i>
                        </button>
                        <button class="SADoc-action-btn edit" onclick="editTemplate(${template.id})" title="Edit Template">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="SADoc-action-btn delete" onclick="deleteTemplate(${template.id})" title="Delete Template">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                    <button class="SADoc-expand-btn ${isExpanded ? 'expanded' : ''}">
                        <i class="fas fa-chevron-down"></i>
                    </button>
                </div>
                <div class="SADoc-template-body ${isExpanded ? 'expanded' : ''}" id="template-body-${template.id}">
                    ${isExpanded ? renderResidents(template.id) : ''}
                </div>
            </div>
        `;
    }).join('');
}

function renderResidents(templateId) {
    loadTemplateResidents(templateId);
    return '<div class="SADoc-loading"><i class="fas fa-spinner fa-spin"></i></div>';
}

async function loadTemplateResidents(templateId) {
    try {
        const token = getAuthToken();
        const response = await fetch(`/core/resident/documents/?template_id=${templateId}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) throw new Error('Failed to load residents');

        const result = await response.json();
        console.log("hihih",result)
        const documents = result.results || result.data || [];
        
        const bodyElement = document.getElementById(`template-body-${templateId}`);
        if (bodyElement) {
            bodyElement.innerHTML = `
                <div class="SADoc-residents-header">
                    <h4 class="SADoc-residents-title">
                        <i class="fas fa-users"></i>
                        Assigned Residents
                    </h4>
                    <span class="SADoc-residents-count">${documents.length} assigned</span>
                </div>
                ${documents.length > 0 ? `
                    <table class="SADoc-residents-table">
                        <thead>
                            <tr>
                                <th>Resident</th>
                                <th>Flat</th>
                                <th>Status</th>
                                <th>Due Date</th>
                                <th>Uploaded</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${documents.map(doc => `
                                <tr>
                                    <td>
                                        <div class="SADoc-resident-info">
                                            <div class="SADoc-resident-avatar">
                                                ${getInitials(doc.resident_name || 'N/A')}
                                            </div>
                                            <div class="SADoc-resident-details">
                                                <div class="SADoc-resident-name">${escapeHtml(doc.resident_name || 'N/A')}</div>
                                                <div class="SADoc-resident-flat">${escapeHtml(doc.resident_flat || 'N/A')}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td>${escapeHtml(doc.resident_flat || 'N/A')}</td>
                                    <td>
                                        <span class="SADoc-status-badge ${doc.status}">
                                            ${formatStatus(doc.status)}
                                        </span>
                                    </td>
                                    <td>${formatDate(doc.calculated_due_date)}</td>
                                    <td>${doc.uploaded_at ? formatDate(doc.uploaded_at) : '-'}</td>
                                    <td>
                                        <div class="SADoc-document-actions">
                                            ${doc.file_url ? `
                                                <button class="SADoc-doc-action-btn view" onclick="viewDocument(${doc.id})" title="View Document">
                                                    <i class="fas fa-eye"></i> View
                                                </button>
                                            ` : ''}
                                            <button class="SADoc-doc-action-btn delete" onclick="unassignSingleResident(${templateId}, ${doc.resident})" title="Unassign">
                                                <i class="fas fa-user-minus"></i> Unassign
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                ` : '<div class="SADoc-empty-state"><i class="fas fa-users-slash"></i><p>No residents assigned yet</p></div>'}
            `;
        }
    } catch (error) {
        console.error('Error loading residents:', error);
        const bodyElement = document.getElementById(`template-body-${templateId}`);
        if (bodyElement) {
            bodyElement.innerHTML = '<div class="SADoc-empty-state"><i class="fas fa-exclamation-triangle"></i><p>Failed to load residents</p></div>';
        }
    }
}

function updateTemplateCount() {
    const count = state.templates.length;
    const countEl = document.getElementById('templateCount');
    if (countEl) {
        countEl.textContent = `${count} template${count !== 1 ? 's' : ''}`;
    }
}

// Make loadTemplates available globally
window.loadTemplates = async function() {
    try {
        showLoading(true);
        const token = getAuthToken();
        
        const params = new URLSearchParams();
        if (state.filters.search) params.append('search', state.filters.search);
        params.append('ordering', getSortingParam());
        params.append('page', state.currentPage);
        params.append('page_size', state.itemsPerPage);

        const response = await fetch(`/core/societyadmin/documents/?${params}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) throw new Error('Failed to load templates');

        const result = await response.json();
        state.templates = result.results || result.data || [];
        
        renderTemplates();
        renderPagination(result);
        updateTemplateCount();
    } catch (error) {
        console.error('Error loading templates:', error);
        showNotification('Failed to load templates', 'error');
    } finally {
        showLoading(false);
    }
};

// Make loadStatistics available globally
window.loadStatistics = async function() {
    try {
        const token = getAuthToken();
        const response = await fetch('/core/societyadmin/documents/statistics/', {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) return;

        const stats = await response.json();
        
        const pendingEl = document.getElementById('statPendingUpload');
        const reviewEl = document.getElementById('statUnderReview');
        const approvedEl = document.getElementById('statApproved');
        const expiredEl = document.getElementById('statExpired');
        
        if (pendingEl) pendingEl.textContent = stats.pending_upload || 0;
        if (reviewEl) reviewEl.textContent = stats.under_review || 0;
        if (approvedEl) approvedEl.textContent = stats.approved || 0;
        if (expiredEl) expiredEl.textContent = stats.expired || 0;
    } catch (error) {
        console.error('Error loading statistics:', error);
    }
};

window.toggleTemplate = function(templateId) {
    if (state.expandedTemplates.has(templateId)) {
        state.expandedTemplates.delete(templateId);
    } else {
        state.expandedTemplates.add(templateId);
    }
    renderTemplates();
};

// =========================================
// PAGINATION
// =========================================
function renderPagination(result) {
    const paginationDiv = document.getElementById('pagination');
    if (!paginationDiv) return;
    
    if (!result || !result.count) {
        paginationDiv.innerHTML = '';
        return;
    }

    const totalPages = Math.ceil(result.count / state.itemsPerPage);
    if (totalPages <= 1) {
        paginationDiv.innerHTML = '';
        return;
    }

    let html = '';
    
    html += `<button ${state.currentPage === 1 ? 'disabled' : ''} onclick="changePage(${state.currentPage - 1})">
        <i class="fas fa-chevron-left"></i>
    </button>`;

    for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || (i >= state.currentPage - 2 && i <= state.currentPage + 2)) {
            html += `<button class="${i === state.currentPage ? 'active' : ''}" onclick="changePage(${i})">${i}</button>`;
        } else if (i === state.currentPage - 3 || i === state.currentPage + 3) {
            html += '<button disabled>...</button>';
        }
    }

    html += `<button ${state.currentPage === totalPages ? 'disabled' : ''} onclick="changePage(${state.currentPage + 1})">
        <i class="fas fa-chevron-right"></i>
    </button>`;

    paginationDiv.innerHTML = html;
}

window.changePage = function(page) {
    state.currentPage = page;
    window.loadTemplates();
};

// =========================================
// DOM CONTENT LOADED
// =========================================
document.addEventListener('DOMContentLoaded', function() {
    // DOM Elements
    const createTemplateBtn = document.getElementById('createTemplateBtn');
    const templateModal = document.getElementById('templateModal');
    const closeTemplateModalBtn = document.getElementById('closeTemplateModalBtn');
    const cancelTemplateBtn = document.getElementById('cancelTemplateBtn');
    const templateForm = document.getElementById('templateForm');
    
    const assignModal = document.getElementById('assignModal');
    const closeAssignModalBtn = document.getElementById('closeAssignModalBtn');
    const cancelAssignBtn = document.getElementById('cancelAssignBtn');
    const assignForm = document.getElementById('assignForm');
    
    const reviewModal = document.getElementById('reviewModal');
    const closeReviewModalBtn = document.getElementById('closeReviewModalBtn');
    
    const searchInput = document.getElementById('searchInput');
    const statusFilter = document.getElementById('statusFilter');
    const categoryFilter = document.getElementById('categoryFilter');
    const sortBy = document.getElementById('sortBy');
    const resetFilters = document.getElementById('resetFilters');

    // Initialize
    init();

    function init() {
        setupEventListeners();
        window.loadTemplates();
        window.loadStatistics();
    }

    function setupEventListeners() {
        // Template Modal
        if (createTemplateBtn) {
            createTemplateBtn.addEventListener('click', () => openTemplateModal());
        }
        if (closeTemplateModalBtn) {
            closeTemplateModalBtn.addEventListener('click', () => window.closeTemplateModal());
        }
        if (cancelTemplateBtn) {
            cancelTemplateBtn.addEventListener('click', () => window.closeTemplateModal());
        }
        if (templateForm) {
            templateForm.addEventListener('submit', handleTemplateSubmit);
        }

        // Assign Modal
        if (closeAssignModalBtn) {
            closeAssignModalBtn.addEventListener('click', () => window.closeAssignModal());
        }
        if (cancelAssignBtn) {
            cancelAssignBtn.addEventListener('click', () => window.closeAssignModal());
        }
        if (assignForm) {
            assignForm.addEventListener('submit', handleAssignSubmit);
        }

        // Review Modal
        if (closeReviewModalBtn) {
            closeReviewModalBtn.addEventListener('click', () => window.closeReviewModal());
        }

        // Filters
        if (searchInput) {
            searchInput.addEventListener('input', debounce(function(e) {
                state.filters.search = e.target.value;
                state.currentPage = 1;
                window.loadTemplates();
            }, 300));
        }

        if (statusFilter) {
            statusFilter.addEventListener('change', function(e) {
                state.filters.status = e.target.value;
                state.currentPage = 1;
                window.loadTemplates();
            });
        }

        if (sortBy) {
            sortBy.addEventListener('change', function(e) {
                state.filters.sortBy = e.target.value;
                window.loadTemplates();
            });
        }

        if (resetFilters) {
            resetFilters.addEventListener('click', function() {
                if (searchInput) searchInput.value = '';
                if (statusFilter) statusFilter.value = '';
                if (categoryFilter) categoryFilter.value = '';
                if (sortBy) sortBy.value = 'created_at_desc';
                state.filters = {
                    search: '',
                    status: '',
                    sortBy: 'created_at_desc'
                };
                state.currentPage = 1;
                window.loadTemplates();
            });
        }

        // Resident search in assign modal
        const residentSearch = document.getElementById('residentSearch');
        if (residentSearch) {
            residentSearch.addEventListener('input', debounce(function(e) {
                filterResidents(e.target.value);
            }, 300));
        }

        // Click outside modal to close
        window.addEventListener('click', function(e) {
            if (e.target === templateModal) {
                templateModal.classList.remove('active');
                if (templateForm) templateForm.reset();
            }
            if (e.target === assignModal) {
                window.closeAssignModal();
            }
            if (e.target === reviewModal) {
                window.closeReviewModal();
            }
        });
    }

    // =========================================
    // TEMPLATE MODAL
    // =========================================

    function openTemplateModal(template = null) {
        const modalTitle = document.getElementById('templateModalTitle');
        const templateId = document.getElementById('templateId');
        const templateName = document.getElementById('templateName');
        const templateDescription = document.getElementById('templateDescription');
        const templateDueDays = document.getElementById('templateDueDays');
        const templateMaxSize = document.getElementById('templateMaxSize');
        const templateFileTypes = document.getElementById('templateFileTypes');
        const templateMandatory = document.getElementById('templateMandatory');
        const templateHasExpiry = document.getElementById('templateHasExpiry');
        const templateActive = document.getElementById('templateActive');

        if (template) {
            if (modalTitle) modalTitle.innerHTML = '<i class="fas fa-edit"></i> Edit Document Template';
            if (templateId) templateId.value = template.id || '';
            if (templateName) templateName.value = template.name || '';
            if (templateDescription) templateDescription.value = template.description || '';
            if (templateDueDays) templateDueDays.value = template.due_days || 7;
            if (templateMaxSize) templateMaxSize.value = template.max_file_size_mb || 5;
            if (templateFileTypes) templateFileTypes.value = template.allowed_file_types || 'pdf,jpg,jpeg,png';
            if (templateMandatory) templateMandatory.checked = template.is_mandatory || false;
            if (templateHasExpiry) templateHasExpiry.checked = template.has_expiry || false;
            if (templateActive) templateActive.checked = template.is_active !== false;
        } else {
            if (modalTitle) modalTitle.innerHTML = '<i class="fas fa-file-medical"></i> Create Document Template';
            if (templateForm) templateForm.reset();
            if (templateId) templateId.value = '';
            if (templateDueDays) templateDueDays.value = 7;
            if (templateMaxSize) templateMaxSize.value = 5;
            if (templateFileTypes) templateFileTypes.value = 'pdf,jpg,jpeg,png';
            if (templateActive) templateActive.checked = true;
        }

        if (templateModal) templateModal.classList.add('active');
    }

    window.closeTemplateModal = function() {
        if (templateModal) templateModal.classList.remove('active');
        if (templateForm) templateForm.reset();
    };

    async function handleTemplateSubmit(e) {
        e.preventDefault();

        const templateId = document.getElementById('templateId').value;
        const formData = {
            name: document.getElementById('templateName').value.trim(),
            description: document.getElementById('templateDescription').value.trim(),
            due_days: parseInt(document.getElementById('templateDueDays').value),
            max_file_size_mb: parseInt(document.getElementById('templateMaxSize').value),
            allowed_file_types: document.getElementById('templateFileTypes').value.trim(),
            is_mandatory: document.getElementById('templateMandatory').checked,
            has_expiry: document.getElementById('templateHasExpiry').checked,
            is_active: document.getElementById('templateActive').checked
        };

        try {
            showLoading(true);
            const token = getAuthToken();
            const url = templateId 
                ? `/core/societyadmin/documents/${templateId}/`
                : '/core/societyadmin/documents/';
            
            const method = templateId ? 'PUT' : 'POST';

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
                let errorMessage = 'Failed to save template';
                
                if (result.name && Array.isArray(result.name)) {
                    errorMessage = result.name[0];
                } else if (result.due_days && Array.isArray(result.due_days)) {
                    errorMessage = result.due_days[0];
                } else if (result.non_field_errors && Array.isArray(result.non_field_errors)) {
                    errorMessage = result.non_field_errors[0];
                } else if (result.detail) {
                    errorMessage = result.detail;
                } else if (result.error) {
                    errorMessage = result.error;
                } else if (result.message) {
                    errorMessage = result.message;
                } else if (typeof result === 'object') {
                    const firstError = Object.values(result).find(val => 
                        Array.isArray(val) && val.length > 0
                    );
                    if (firstError) {
                        errorMessage = firstError[0];
                    }
                }
                
                throw new Error(errorMessage);
            }

            showNotification(
                `Template ${templateId ? 'updated' : 'created'} successfully!`,
                'success'
            );
            window.closeTemplateModal();
            await window.loadTemplates();
            await window.loadStatistics();
        } catch (error) {
            console.error('Error saving template:', error);
            showNotification(error.message || 'Failed to save template', 'error');
        } finally {
            showLoading(false);
        }
    }

    window.editTemplate = async function(templateId) {
        try {
            showLoading(true);
            const token = getAuthToken();
            const response = await fetch(`/core/societyadmin/documents/${templateId}/`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) throw new Error('Failed to load template');

            const result = await response.json();
            const template = result.data || result;

            openTemplateModal(template);
        } catch (error) {
            console.error('Error loading template:', error);
            showNotification('Failed to load template', 'error');
        } finally {
            showLoading(false);
        }
    };

    window.deleteTemplate = function(templateId) {
        const template = state.templates.find(t => t.id === templateId);
        const templateName = template ? template.name : 'this template';

        showConfirmDialog(
            'Delete Template',
            `Are you sure you want to delete "${templateName}"? This action cannot be undone.`,
            async () => {
                showLoading(true);

                try {
                    const token = getAuthToken();
                    const response = await fetch(`/core/societyadmin/documents/${templateId}/`, {
                        method: 'DELETE',
                        headers: {
                            'Authorization': `Bearer ${token}`,
                            'X-CSRFToken': getCookie('csrftoken')
                        }
                    });

                    if (response.ok || response.status === 204) {
                        showNotification('Template deleted successfully!', 'success');
                        setTimeout(() => {
                            window.loadTemplates();
                            window.loadStatistics();
                        }, 500);
                    } else {
                        const result = await response.json();
                        
                        if (response.status === 400 && result.error) {
                            showNotification(result.error, 'error');
                        } else {
                            const errorMessage = result.message || result.detail || result.error || 'Failed to delete template';
                            throw new Error(errorMessage);
                        }
                    }
                } catch (error) {
                    console.error('Error deleting template:', error);
                    showNotification(error.message || 'Failed to delete template', 'error');
                } finally {
                    showLoading(false);
                }
            }
        );
    };

    // =========================================
    // ASSIGN MODAL
    // =========================================

    window.openAssignModal = async function(templateId) {
        const template = state.templates.find(t => t.id === templateId);
        if (!template) return;

        const assignTemplateId = document.getElementById('assignTemplateId');
        const assignTemplateName = document.getElementById('assignTemplateName');
        const residentSearch = document.getElementById('residentSearch');

        if (assignTemplateId) assignTemplateId.value = templateId;
        if (assignTemplateName) assignTemplateName.textContent = template.name;
        if (residentSearch) residentSearch.value = '';

        await loadResidentsForAssignment();

        if (assignModal) assignModal.classList.add('active');
    };

    window.closeAssignModal = function() {
        if (assignModal) assignModal.classList.remove('active');
        if (assignForm) assignForm.reset();
    };
    
    window.selectAllResidents = function() {
        const checkboxes = document.querySelectorAll('input[name="selectedResidents"]:not(:disabled)');
        checkboxes.forEach(checkbox => {
            if (!checkbox.disabled) {
                checkbox.checked = true;
            }
        });
        updateSelectionCount();
    };

    window.unselectAllResidents = function() {
        const checkboxes = document.querySelectorAll('input[name="selectedResidents"]');
        checkboxes.forEach(checkbox => {
            checkbox.checked = false;
        });
        updateSelectionCount();
    };

    function updateSelectionCount() {
        const selectedCount = document.querySelectorAll('input[name="selectedResidents"]:checked').length;
        const totalCount = document.querySelectorAll('input[name="selectedResidents"]').length;
        const countElement = document.getElementById('selectionCount');
        if (countElement) {
            countElement.textContent = `${selectedCount} of ${totalCount} selected`;
        }
    }

    function renderResidentsListWithAssignments(assignedResidentIds) {
        const listDiv = document.getElementById('residentsList');
        
        if (!listDiv) return;
        
        if (state.residents.length === 0) {
            listDiv.innerHTML = '<div class="SADoc-empty-state"><i class="fas fa-users-slash"></i><p>No residents found</p></div>';
            return;
        }

        listDiv.innerHTML = state.residents.map(resident => {
            const isAssigned = assignedResidentIds.has(resident.id);
            return `
                <div class="SADoc-resident-item ${isAssigned ? 'already-assigned' : ''}">
                    <input 
                        type="checkbox" 
                        name="selectedResidents" 
                        value="${resident.id}"
                        ${isAssigned ? 'checked' : ''}
                        onchange="updateSelectionCount()"
                    >
                    <div class="SADoc-resident-avatar">
                        ${getInitials(resident.name || resident.user?.full_name || 'N/A')}
                    </div>
                    <div class="SADoc-resident-item-info">
                        <div class="SADoc-resident-item-name">
                            ${escapeHtml(resident.name || resident.user?.full_name || 'N/A')}
                            ${isAssigned ? '<span class="SADoc-assigned-badge"><i class="fas fa-check-circle"></i> Assigned</span>' : ''}
                        </div>
                        <div class="SADoc-resident-item-details">
                            Flat ${escapeHtml(resident.flat_number || 'N/A')} • 
                            ${escapeHtml(resident.user?.email || 'No email')}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
        updateSelectionCount();
    }

    async function loadResidentsForAssignment() {
        try {
            const templateId = document.getElementById('assignTemplateId').value;
            const token = getAuthToken();
            
            const residentsResponse = await fetch('/core/society-admin/residents/', {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (!residentsResponse.ok) throw new Error('Failed to load residents');

            const residentsResult = await residentsResponse.json();
            state.residents = residentsResult.results || residentsResult.data || [];
            
            const assignedResponse = await fetch(`/core/resident/documents/?template_id=${templateId}`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            let assignedResidentIds = new Set();
            if (assignedResponse.ok) {
                const assignedResult = await assignedResponse.json();
                const assignedDocs = assignedResult.results || assignedResult.data || [];
                assignedResidentIds = new Set(assignedDocs.map(doc => doc.resident));
            }
            
            renderResidentsListWithAssignments(assignedResidentIds);
        } catch (error) {
            console.error('Error loading residents:', error);
            showNotification('Failed to load residents', 'error');
        }
    }

    async function handleAssignSubmit(e) {
        e.preventDefault();

        const templateId = document.getElementById('assignTemplateId').value;
        const token = getAuthToken();
        
        const allCheckboxes = document.querySelectorAll('input[name="selectedResidents"]');
        const selectedResidents = [];
        const unselectedResidents = [];
        
        const assignedResponse = await fetch(`/core/resident/documents/?template_id=${templateId}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        
        let currentlyAssignedIds = new Set();
        if (assignedResponse.ok) {
            const assignedResult = await assignedResponse.json();
            const assignedDocs = assignedResult.results || assignedResult.data || [];
            currentlyAssignedIds = new Set(assignedDocs.map(doc => doc.resident));
        }
        
        allCheckboxes.forEach(checkbox => {
            const residentId = parseInt(checkbox.value);
            const isChecked = checkbox.checked;
            const wasAssigned = currentlyAssignedIds.has(residentId);
            
            if (isChecked && !wasAssigned) {
                selectedResidents.push(residentId);
            } else if (!isChecked && wasAssigned) {
                unselectedResidents.push(residentId);
            }
        });

        if (selectedResidents.length === 0 && unselectedResidents.length === 0) {
            showNotification('No changes to save', 'info');
            return;
        }

        try {
            showLoading(true);
            let assignResult = null;
            let unassignResult = null;

            if (selectedResidents.length > 0) {
                const assignResponse = await fetch('/core/societyadmin/documents/assign/', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        template_id: templateId,
                        resident_ids: selectedResidents
                    })
                });

                assignResult = await assignResponse.json();

                if (!assignResponse.ok) {
                    throw new Error(assignResult.error || 'Failed to assign documents');
                }
            }

            if (unselectedResidents.length > 0) {
                const unassignResponse = await fetch('/core/societyadmin/documents/unassign/', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        template_id: templateId,
                        resident_ids: unselectedResidents
                    })
                });

                unassignResult = await unassignResponse.json();

                if (!unassignResponse.ok) {
                    throw new Error(unassignResult.error || 'Failed to unassign documents');
                }
            }

            let message = '';
            if (assignResult && unassignResult) {
                message = `Assigned to ${assignResult.assigned_count} resident(s), unassigned from ${unassignResult.unassigned_count} resident(s)`;
            } else if (assignResult) {
                if (assignResult.already_assigned_count > 0 && assignResult.assigned_count === 0) {
                    message = `All ${assignResult.already_assigned_count} selected resident(s) already have this document assigned`;
                } else if (assignResult.already_assigned_count > 0) {
                    message = `Assigned to ${assignResult.assigned_count} resident(s). ${assignResult.already_assigned_count} already had this document.`;
                } else {
                    message = `Document assigned to ${assignResult.assigned_count} resident(s) successfully!`;
                }
            } else if (unassignResult) {
                message = `Document unassigned from ${unassignResult.unassigned_count} resident(s)`;
                if (unassignResult.cannot_unassign_count > 0) {
                    message += `. ${unassignResult.cannot_unassign_count} could not be unassigned (already uploaded/processed)`;
                }
            }

            showNotification(message, 'success');
            window.closeAssignModal();
            
            await window.loadTemplates();
            await window.loadStatistics();
        } catch (error) {
            console.error('Error updating assignments:', error);
            showNotification(error.message || 'Failed to update assignments', 'error');
        } finally {
            showLoading(false);
        }
    }

    function filterResidents(searchTerm) {
        const residentsList = document.getElementById('residentsList');
        if (!residentsList) return;
        
        const items = residentsList.querySelectorAll('.SADoc-resident-item');
        
        items.forEach(item => {
            const nameEl = item.querySelector('.SADoc-resident-item-name');
            const detailsEl = item.querySelector('.SADoc-resident-item-details');
            
            if (nameEl && detailsEl) {
                const name = nameEl.textContent.toLowerCase();
                const details = detailsEl.textContent.toLowerCase();
                const matches = name.includes(searchTerm.toLowerCase()) || details.includes(searchTerm.toLowerCase());
                item.style.display = matches ? 'flex' : 'none';
            }
        });
    }
});

// =========================================
// UNASSIGN SINGLE RESIDENT
// =========================================
window.unassignSingleResident = function(templateId, residentId) {
    showConfirmDialog(
        'Unassign Document',
        'Are you sure you want to unassign this document from the resident?',
        async () => {
            try {
                showLoading(true);
                const token = getAuthToken();

                const response = await fetch('/core/societyadmin/documents/unassign/', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        template_id: templateId,
                        resident_ids: [residentId]
                    })
                });

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.error || 'Failed to unassign document');
                }

                showNotification('Document unassigned successfully!', 'success');
                
                await window.loadTemplates();
                await window.loadStatistics();
            } catch (error) {
                console.error('Error unassigning document:', error);
                showNotification(error.message || 'Failed to unassign document', 'error');
            } finally {
                showLoading(false);
            }
        }
    );
};

// =========================================
// REVIEW MODAL
// =========================================
window.viewDocument = async function(documentId) {
    try {
        showLoading(true);
        const token = getAuthToken();
        const response = await fetch(`/core/resident/documents/${documentId}/`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) throw new Error('Failed to load document');

        const doc = await response.json();
        
        const reviewResidentName = document.getElementById('reviewResidentName');
        const reviewFlatNumber = document.getElementById('reviewFlatNumber');
        const reviewDocType = document.getElementById('reviewDocType');
        const reviewUploadDate = document.getElementById('reviewUploadDate');
        const reviewModal = document.getElementById('reviewModal');
        
        if (reviewResidentName) reviewResidentName.textContent = doc.resident_name || 'N/A';
        if (reviewFlatNumber) reviewFlatNumber.textContent = doc.resident_flat || 'N/A';
        if (reviewDocType) reviewDocType.textContent = doc.template_name || 'N/A';
        if (reviewUploadDate) reviewUploadDate.textContent = formatDate(doc.uploaded_at);

        const previewDiv = document.getElementById('documentPreview');
        if (previewDiv && doc.file_url) {
            const fileExt = doc.file_url.split('.').pop().toLowerCase();
            if (['jpg', 'jpeg', 'png', 'gif'].includes(fileExt)) {
                previewDiv.innerHTML = `<img src="${doc.file_url}" alt="Document">`;
            } else if (fileExt === 'pdf') {
                previewDiv.innerHTML = `<iframe src="${doc.file_url}" style="width: 100%; height: 500px; border: none;"></iframe>`;
            } else {
                previewDiv.innerHTML = `<p style="text-align: center; color: var(--text-secondary);">Preview not available. Click download to view file.</p>`;
            }
        }

        const downloadBtn = document.getElementById('downloadDocBtn');
        const approveBtn = document.getElementById('approveDocBtn');
        const rejectBtn = document.getElementById('rejectDocBtn');
        
        if (downloadBtn) downloadBtn.onclick = () => window.open(doc.file_url, '_blank');
        if (approveBtn) approveBtn.onclick = () => handleDocumentAction(documentId, 'approve');
        if (rejectBtn) rejectBtn.onclick = () => handleDocumentAction(documentId, 'reject');

        if (reviewModal) reviewModal.classList.add('active');
    } catch (error) {
        console.error('Error viewing document:', error);
        showNotification('Failed to load document', 'error');
    } finally {
        showLoading(false);
    }
};

window.closeReviewModal = function() {
    const reviewModal = document.getElementById('reviewModal');
    const reviewComments = document.getElementById('reviewComments');
    if (reviewModal) reviewModal.classList.remove('active');
    if (reviewComments) reviewComments.value = '';
};

async function handleDocumentAction(documentId, action) {
    const reviewComments = document.getElementById('reviewComments');
    const comments = reviewComments ? reviewComments.value.trim() : '';
    
    const actionText = action === 'approve' ? 'approve' : 'reject';
    const confirmMsg = `Are you sure you want to ${actionText} this document?`;
    
    showConfirmDialog(
        `${action === 'approve' ? 'Approve' : 'Reject'} Document`,
        confirmMsg,
        async () => {
            try {
                showLoading(true);
                const token = getAuthToken();

                const response = await fetch(`/core/societyadmin/documents/${documentId}/${action}/`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`,
                    },
                    body: JSON.stringify({ comments })
                });

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(result.message || result.detail || `Failed to ${actionText} document`);
                }

                showNotification(`Document ${action}d successfully!`, 'success');
                window.closeReviewModal();
                await window.loadTemplates();
                await window.loadStatistics();
            } catch (error) {
                console.error(`Error ${actionText}ing document:`, error);
                showNotification(error.message || `Failed to ${actionText} document`, 'error');
            } finally {
                showLoading(false);
            }
        }
    );
}

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInRight {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOutRight {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
    @keyframes slideInDown {
        from { transform: translateY(-20px); opacity: 0; }
        to { transform: translateY(0); opacity: 1; }
    }
    @keyframes fadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
    }
`;
document.head.appendChild(style);