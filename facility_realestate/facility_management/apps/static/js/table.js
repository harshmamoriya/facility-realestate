// ============================================================================
// SERVICE TABLE FUNCTIONALITY
// Professional UI/UX Implementation
// ============================================================================

document.addEventListener('DOMContentLoaded', function() {
    initializeTable();
    setupEventListeners();
});

// Initialize table functionality
function initializeTable() {
    console.log('Service Table Initialized');
    updateServiceCounts();
}

// Setup all event listeners
function setupEventListeners() {
    // Category toggle functionality
    const categoryRows = document.querySelectorAll('.tab-category-row');
    
    categoryRows.forEach(row => {
        row.addEventListener('click', function() {
            toggleCategory(this);
        });
    });
    
    // Edit button functionality
    const editButtons = document.querySelectorAll('.tab-edit-btn');
    editButtons.forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            handleEdit(this);
        });
    });
    
    // Delete button functionality
    const deleteButtons = document.querySelectorAll('.tab-delete-btn');
    deleteButtons.forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            handleDelete(this);
        });
    });
    
    // View button functionality
    const viewButtons = document.querySelectorAll('.tab-view-btn');
    viewButtons.forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            handleView(this);
        });
    });
}

// Toggle category collapse/expand
function toggleCategory(categoryRow) {
    const category = categoryRow.getAttribute('data-category');
    const serviceRows = document.querySelectorAll(`[data-parent="${category}"]`);
    const toggleIcon = categoryRow.querySelector('.tab-toggle-icon');
    
    // Toggle collapsed state
    categoryRow.classList.toggle('tab-collapsed');
    
    // Toggle service rows visibility with animation
    serviceRows.forEach((row, index) => {
        if (categoryRow.classList.contains('tab-collapsed')) {
            // Collapse
            setTimeout(() => {
                row.classList.add('tab-hidden');
            }, index * 30);
        } else {
            // Expand
            setTimeout(() => {
                row.classList.remove('tab-hidden');
            }, index * 30);
        }
    });
    
    // Animate toggle icon
    if (categoryRow.classList.contains('tab-collapsed')) {
        toggleIcon.style.transform = 'rotate(-90deg)';
    } else {
        toggleIcon.style.transform = 'rotate(0deg)';
    }
}

// Handle edit action
function handleEdit(button) {
    const row = button.closest('.tab-service-row');
    const serviceName = row.querySelector('.tab-service-name').textContent;
    
    console.log('Edit clicked for:', serviceName);
    
    // Add your edit logic here
    // Example: Open edit modal, redirect to edit page, etc.
    alert(`Edit service: ${serviceName}\n\nThis will open the edit form.`);
    
    // You can trigger your modal or navigation here
    // Example: openEditModal(serviceName);
}

// Handle delete action
function handleDelete(button) {
    const row = button.closest('.tab-service-row');
    const serviceName = row.querySelector('.tab-service-name').textContent;
    
    console.log('Delete clicked for:', serviceName);
    
    // Confirmation dialog
    if (confirm(`Are you sure you want to delete "${serviceName}"?\n\nThis action cannot be undone.`)) {
        // Add delete animation
        row.style.opacity = '0';
        row.style.transform = 'translateX(-100%)';
        
        setTimeout(() => {
            row.remove();
            updateServiceCounts();
            checkEmptyState();
            showNotification('Service deleted successfully', 'success');
        }, 300);
    }
}

// Handle view action
function handleView(button) {
    const row = button.closest('.tab-service-row');
    const serviceName = row.querySelector('.tab-service-name').textContent;
    const createdBy = row.querySelectorAll('.tab-td')[2].textContent;
    const status = row.querySelector('.tab-status').textContent.trim();
    const updatedOn = row.querySelectorAll('.tab-td')[4].textContent;
    
    console.log('View clicked for:', serviceName);
    
    // Display service details
    const details = `
Service Details:
━━━━━━━━━━━━━━━━━━━━━━━━━━
Service Name: ${serviceName}
Created By: ${createdBy}
Status: ${status}
Updated On: ${updatedOn}
━━━━━━━━━━━━━━━━━━━━━━━━━━
    `;
    
    alert(details);
    
    // You can open a detailed view modal here
    // Example: openDetailsModal(serviceName);
}

// Update service counts for each category
function updateServiceCounts() {
    const categoryRows = document.querySelectorAll('.tab-category-row');
    
    categoryRows.forEach(row => {
        const category = row.getAttribute('data-category');
        const serviceRows = document.querySelectorAll(`[data-parent="${category}"]`);
        const count = serviceRows.length;
        const countSpan = row.querySelector('.tab-service-count');
        
        if (countSpan) {
            countSpan.textContent = `(${count} service${count !== 1 ? 's' : ''})`;
        }
    });
}

// Check if table is empty and show empty state
function checkEmptyState() {
    const serviceRows = document.querySelectorAll('.tab-service-row');
    const tableWrapper = document.querySelector('.tab-table-wrapper');
    const emptyState = document.querySelector('.tab-empty-state');
    
    if (serviceRows.length === 0) {
        tableWrapper.style.display = 'none';
        emptyState.style.display = 'block';
    } else {
        tableWrapper.style.display = 'block';
        emptyState.style.display = 'none';
    }
}

// Show notification (you can customize this)
function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `tab-notification tab-notification-${type}`;
    notification.textContent = message;
    
    // Style notification
    Object.assign(notification.style, {
        position: 'fixed',
        top: '20px',
        right: '20px',
        padding: '16px 24px',
        background: type === 'success' ? '#48bb78' : type === 'error' ? '#f56565' : '#4299e1',
        color: 'white',
        borderRadius: '8px',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
        zIndex: '10000',
        fontSize: '14px',
        fontWeight: '500',
        animation: 'tab-slideInRight 0.3s ease'
    });
    
    document.body.appendChild(notification);
    
    // Remove notification after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'tab-slideOutRight 0.3s ease';
        setTimeout(() => {
            notification.remove();
        }, 300);
    }, 3000);
}

// Utility: Expand all categories
function expandAllCategories() {
    const categoryRows = document.querySelectorAll('.tab-category-row');
    categoryRows.forEach(row => {
        if (row.classList.contains('tab-collapsed')) {
            toggleCategory(row);
        }
    });
}

// Utility: Collapse all categories
function collapseAllCategories() {
    const categoryRows = document.querySelectorAll('.tab-category-row');
    categoryRows.forEach(row => {
        if (!row.classList.contains('tab-collapsed')) {
            toggleCategory(row);
        }
    });
}

// Utility: Filter services by status
function filterByStatus(status) {
    const serviceRows = document.querySelectorAll('.tab-service-row');
    
    serviceRows.forEach(row => {
        const statusBadge = row.querySelector('.tab-status');
        const statusText = statusBadge.textContent.trim().toLowerCase();
        
        if (status === 'all' || statusText === status.toLowerCase()) {
            row.style.display = '';
        } else {
            row.style.display = 'none';
        }
    });
    
    updateServiceCounts();
}

// Utility: Search services
function searchServices(query) {
    query = query.toLowerCase();
    const serviceRows = document.querySelectorAll('.tab-service-row');
    
    serviceRows.forEach(row => {
        const serviceName = row.querySelector('.tab-service-name').textContent.toLowerCase();
        const createdBy = row.querySelectorAll('.tab-td')[2].textContent.toLowerCase();
        
        if (serviceName.includes(query) || createdBy.includes(query)) {
            row.style.display = '';
        } else {
            row.style.display = 'none';
        }
    });
}

// Export functions for external use
window.ServiceTable = {
    expandAll: expandAllCategories,
    collapseAll: collapseAllCategories,
    filterByStatus: filterByStatus,
    search: searchServices,
    refresh: updateServiceCounts
};

// Add CSS animations for notifications
const style = document.createElement('style');
style.textContent = `
    @keyframes tab-slideInRight {
        from {
            opacity: 0;
            transform: translateX(100px);
        }
        to {
            opacity: 1;
            transform: translateX(0);
        }
    }
    
    @keyframes tab-slideOutRight {
        from {
            opacity: 1;
            transform: translateX(0);
        }
        to {
            opacity: 0;
            transform: translateX(100px);
        }
    }
`;
document.head.appendChild(style);