// Dashboard JavaScript
document.addEventListener('DOMContentLoaded', function() {
    initializeDashboard();
});

function initializeDashboard() {
    // Initialize dashboard components
    initializeQuickActions();
    initializePaymentActions();
    initializeEventRSVP();
    initializeNotificationHandling();
    loadDashboardData();
    
    // Add smooth scrolling for anchor links
    addSmoothScrolling();
    
    // Initialize tooltips and interactive elements
    initializeInteractiveElements();
}

function initializeQuickActions() {
    const actionButtons = document.querySelectorAll('.action-btn');
    
    actionButtons.forEach(button => {
        button.addEventListener('click', function() {
            const action = this.querySelector('span').textContent.trim();
            handleQuickAction(action);
        });
    });
}

function handleQuickAction(action) {
    const actions = {
        'Report Issue': () => {
            showCreateRequestModal('issue');
        },
        'Book Parking': () => {
            showParkingBookingModal();
        },
        'Book Amenity': () => {
            showAmenityBookingModal();
        },
        'View Bills': () => {
            navigateToPage('bills');
        },
        'Emergency Contact': () => {
            showEmergencyContacts();
        },
        'Documents': () => {
            navigateToPage('documents');
        }
    };
    
    const actionFunction = actions[action];
    if (actionFunction) {
        actionFunction();
    } else {
        showNotification(`${action} functionality coming soon!`, 'info');
    }
}

function initializePaymentActions() {
    const payNowButtons = document.querySelectorAll('.pay-now-btn');
    
    payNowButtons.forEach(button => {
        button.addEventListener('click', function(e) {
            e.preventDefault();
            const paymentCard = this.closest('.payment-card');
            const amount = paymentCard.querySelector('.amount').textContent;
            const type = paymentCard.querySelector('h4').textContent;
            
            handlePayment(type, amount);
        });
    });
    
    // Create new request button
    const createRequestBtn = document.querySelector('.primary-btn');
    if (createRequestBtn) {
        createRequestBtn.addEventListener('click', function() {
            showCreateRequestModal();
        });
    }
}

function handlePayment(type, amount) {
    const paymentModal = createPaymentModal(type, amount);
    document.body.appendChild(paymentModal);
    
    // Show modal with animation
    setTimeout(() => {
        paymentModal.classList.add('show');
    }, 10);
}

function createPaymentModal(type, amount) {
    const modal = document.createElement('div');
    modal.className = 'payment-modal';
    modal.innerHTML = `
        <div class="modal-overlay"></div>
        <div class="modal-content">
            <div class="modal-header">
                <h3>Pay ${type}</h3>
                <button class="modal-close">&times;</button>
            </div>
            <div class="modal-body">
                <div class="payment-details">
                    <h4>Payment Amount: ${amount}</h4>
                    <p>You are about to pay ${amount} for ${type}</p>
                </div>
                <div class="payment-methods">
                    <h5>Select Payment Method:</h5>
                    <div class="payment-options">
                        <label class="payment-option">
                            <input type="radio" name="payment_method" value="card" checked>
                            <span>Credit/Debit Card</span>
                        </label>
                        <label class="payment-option">
                            <input type="radio" name="payment_method" value="upi">
                            <span>UPI</span>
                        </label>
                        <label class="payment-option">
                            <input type="radio" name="payment_method" value="netbanking">
                            <span>Net Banking</span>
                        </label>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn-secondary modal-cancel">Cancel</button>
                <button class="btn-primary proceed-payment">Proceed to Pay</button>
            </div>
        </div>
    `;
    
    // Add modal styles
    addModalStyles();
    
    // Handle modal close
    const closeBtn = modal.querySelector('.modal-close');
    const cancelBtn = modal.querySelector('.modal-cancel');
    const overlay = modal.querySelector('.modal-overlay');
    
    [closeBtn, cancelBtn, overlay].forEach(element => {
        element.addEventListener('click', () => closeModal(modal));
    });
    
    // Handle payment proceed
    const proceedBtn = modal.querySelector('.proceed-payment');
    proceedBtn.addEventListener('click', () => {
        const selectedMethod = modal.querySelector('input[name="payment_method"]:checked').value;
        processPayment(type, amount, selectedMethod);
        closeModal(modal);
    });
    
    return modal;
}

function addModalStyles() {
    if (document.getElementById('modal-styles')) return;
    
    const styles = document.createElement('style');
    styles.id = 'modal-styles';
    styles.textContent = `
        .payment-modal {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            z-index: 10000;
            opacity: 0;
            visibility: hidden;
            transition: all 0.3s ease;
        }
        
        .payment-modal.show {
            opacity: 1;
            visibility: visible;
        }
        
        .modal-overlay {
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.5);
        }
        
        .modal-content {
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: white;
            border-radius: 12px;
            width: 90%;
            max-width: 500px;
            max-height: 90vh;
            overflow-y: auto;
        }
        
        .modal-header {
            padding: 20px;
            border-bottom: 1px solid #e2e8f0;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        
        .modal-header h3 {
            margin: 0;
            font-size: 1.3rem;
            color: #1e293b;
        }
        
        .modal-close {
            background: none;
            border: none;
            font-size: 1.5rem;
            cursor: pointer;
            color: #64748b;
            padding: 5px;
            border-radius: 4px;
            transition: all 0.2s ease;
        }
        
        .modal-close:hover {
            background: #f1f5f9;
            color: #1e293b;
        }
        
        .modal-body {
            padding: 20px;
        }
        
        .payment-details {
            margin-bottom: 25px;
        }
        
        .payment-details h4 {
            color: #1e293b;
            margin-bottom: 8px;
        }
        
        .payment-details p {
            color: #64748b;
            margin: 0;
        }
        
        .payment-methods h5 {
            margin-bottom: 15px;
            color: #1e293b;
        }
        
        .payment-options {
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        
        .payment-option {
            display: flex;
            align-items: center;
            padding: 10px;
            border: 2px solid #e2e8f0;
            border-radius: 8px;
            cursor: pointer;
            transition: all 0.3s ease;
        }
        
        .payment-option:hover {
            border-color: #667eea;
            background: #f8fafc;
        }
        
        .payment-option input {
            margin-right: 10px;
        }
        
        .modal-footer {
            padding: 20px;
            border-top: 1px solid #e2e8f0;
            display: flex;
            justify-content: flex-end;
            gap: 10px;
        }
        
        .btn-secondary {
            padding: 10px 20px;
            border: 2px solid #e2e8f0;
            background: white;
            color: #64748b;
            border-radius: 8px;
            cursor: pointer;
            transition: all 0.3s ease;
        }
        
        .btn-secondary:hover {
            border-color: #cbd5e1;
            background: #f8fafc;
        }
        
        .btn-primary {
            padding: 10px 20px;
            border: none;
            background: #667eea;
            color: white;
            border-radius: 8px;
            cursor: pointer;
            font-weight: 600;
            transition: all 0.3s ease;
        }
        
        .btn-primary:hover {
            background: #5a67d8;
            transform: translateY(-1px);
        }
    `;
    
    document.head.appendChild(styles);
}

function closeModal(modal) {
    modal.classList.remove('show');
    setTimeout(() => {
        if (modal.parentNode) {
            modal.parentNode.removeChild(modal);
        }
    }, 300);
}

function processPayment(type, amount, method) {
    // Show loading state
    showNotification('Processing payment...', 'info');
    
    // Simulate payment processing
    setTimeout(() => {
        const success = Math.random() > 0.2; // 80% success rate for demo
        
        if (success) {
            showNotification(`Payment of ${amount} for ${type} successful!`, 'success');
            updatePaymentStatus(type, 'paid');
        } else {
            showNotification('Payment failed. Please try again.', 'error');
        }
    }, 2000);
}

function updatePaymentStatus(type, status) {
    // Update UI to reflect payment status
    const paymentCards = document.querySelectorAll('.payment-card');
    paymentCards.forEach(card => {
        const cardType = card.querySelector('h4').textContent;
        if (cardType === type && status === 'paid') {
            card.style.opacity = '0.6';
            const payBtn = card.querySelector('.pay-now-btn');
            payBtn.textContent = 'Paid';
            payBtn.disabled = true;
            payBtn.style.background = '#10b981';
        }
    });
}

function initializeEventRSVP() {
    const rsvpButtons = document.querySelectorAll('.rsvp-btn');
    
    rsvpButtons.forEach(button => {
        button.addEventListener('click', function() {
            const eventCard = this.closest('.event-card');
            const eventName = eventCard.querySelector('h4').textContent;
            
            handleRSVP(eventName, this);
        });
    });
}

function handleRSVP(eventName, button) {
    const isRSVPed = button.classList.contains('rsvped');
    
    if (isRSVPed) {
        // Cancel RSVP
        button.textContent = 'RSVP';
        button.classList.remove('rsvped');
        button.style.background = '#10b981';
        showNotification(`RSVP cancelled for ${eventName}`, 'info');
    } else {
        // Confirm RSVP
        button.textContent = 'Going';
        button.classList.add('rsvped');
        button.style.background = '#059669';
        showNotification(`RSVP confirmed for ${eventName}`, 'success');
    }
}

function initializeNotificationHandling() {
    const notificationBell = document.querySelector('.notification-bell');
    
    if (notificationBell) {
        notificationBell.addEventListener('click', function() {
            showNotificationsPanel();
        });
    }
}

function showNotificationsPanel() {
    // Create notifications panel
    const panel = document.createElement('div');
    panel.className = 'notifications-panel';
    panel.innerHTML = `
        <div class="notifications-header">
            <h4>Notifications</h4>
            <button class="close-notifications">&times;</button>
        </div>
        <div class="notifications-list">
            <div class="notification-item unread">
                <div class="notification-icon">
                    <i class="fas fa-info-circle"></i>
                </div>
                <div class="notification-content">
                    <h5>Maintenance Bill Due</h5>
                    <p>Your maintenance bill of ₹3,500 is due on 15th Nov.</p>
                    <span class="notification-time">2 hours ago</span>
                </div>
            </div>
            <div class="notification-item">
                <div class="notification-icon">
                    <i class="fas fa-calendar"></i>
                </div>
                <div class="notification-content">
                    <h5>Diwali Celebration</h5>
                    <p>Don't forget to RSVP for the Diwali celebration.</p>
                    <span class="notification-time">1 day ago</span>
                </div>
            </div>
            <div class="notification-item">
                <div class="notification-icon">
                    <i class="fas fa-check-circle"></i>
                </div>
                <div class="notification-content">
                    <h5>Service Request Completed</h5>
                    <p>Your plumbing service request has been completed.</p>
                    <span class="notification-time">2 days ago</span>
                </div>
            </div>
        </div>
        <div class="notifications-footer">
            <a href="#notifications" class="view-all-notifications">View All Notifications</a>
        </div>
    `;
    
    // Add to document
    document.body.appendChild(panel);
    
    // Position panel
    setTimeout(() => {
        panel.classList.add('show');
    }, 10);
    
    // Handle close
    const closeBtn = panel.querySelector('.close-notifications');
    closeBtn.addEventListener('click', () => {
        panel.classList.remove('show');
        setTimeout(() => {
            if (panel.parentNode) {
                panel.parentNode.removeChild(panel);
            }
        }, 300);
    });
    
    // Close when clicking outside
    setTimeout(() => {
        document.addEventListener('click', function closeOnOutsideClick(e) {
            if (!panel.contains(e.target) && !document.querySelector('.notification-bell').contains(e.target)) {
                closeBtn.click();
                document.removeEventListener('click', closeOnOutsideClick);
            }
        });
    }, 100);
}

function loadDashboardData() {
    // Simulate loading dashboard data from API
    console.log('Loading dashboard data...');
    
    // This would typically fetch data from your Django backend
    // fetchDashboardStats();
    // fetchRecentPayments();
    // fetchNotices();
    // fetchUpcomingEvents();
}

function addSmoothScrolling() {
    const links = document.querySelectorAll('a[href^="#"]');
    
    links.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
}

function initializeInteractiveElements() {
    // Add hover effects to cards
    const cards = document.querySelectorAll('.stat-card, .payment-card, .notice-item, .event-card');
    
    cards.forEach(card => {
        card.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-2px)';
        });
        
        card.addEventListener('mouseleave', function() {
            this.style.transform = 'translateY(0)';
        });
    });
}

// Modal functions for quick actions
function showCreateRequestModal(type = 'general') {
    showNotification('Create Request modal would open here', 'info');
}

function showParkingBookingModal() {
    showNotification('Parking booking modal would open here', 'info');
}

function showAmenityBookingModal() {
    showNotification('Amenity booking modal would open here', 'info');
}

function showEmergencyContacts() {
    showNotification('Emergency contacts modal would open here', 'info');
}

function navigateToPage(page) {
    // This would typically navigate to a different page
    window.location.hash = page;
    showNotification(`Navigating to ${page} page`, 'info');
}

// Utility function to show notifications (reused from navbar.js)
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    
    Object.assign(notification.style, {
        position: 'fixed',
        top: '20px',
        right: '20px',
        padding: '15px 20px',
        borderRadius: '8px',
        color: 'white',
        fontSize: '14px',
        zIndex: '9999',
        transform: 'translateX(400px)',
        transition: 'transform 0.3s ease',
        maxWidth: '300px',
        wordWrap: 'break-word'
    });
    
    switch(type) {
        case 'success':
            notification.style.background = '#10b981';
            break;
        case 'error':
            notification.style.background = '#ef4444';
            break;
        case 'warning':
            notification.style.background = '#f59e0b';
            break;
        default:
            notification.style.background = '#3b82f6';
    }
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
    
    setTimeout(() => {
        notification.style.transform = 'translateX(400px)';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }, 3000);
}

// Add styles for notifications panel
document.addEventListener('DOMContentLoaded', function() {
    if (!document.getElementById('notifications-panel-styles')) {
        const styles = document.createElement('style');
        styles.id = 'notifications-panel-styles';
        styles.textContent = `
            .notifications-panel {
                position: fixed;
                top: 60px;
                right: 20px;
                width: 350px;
                max-height: 500px;
                background: white;
                border-radius: 12px;
                box-shadow: 0 10px 40px rgba(0, 0, 0, 0.15);
                z-index: 10000;
                transform: translateY(-10px) scale(0.95);
                opacity: 0;
                transition: all 0.3s ease;
                overflow: hidden;
            }
            
            .notifications-panel.show {
                transform: translateY(0) scale(1);
                opacity: 1;
            }
            
            .notifications-header {
                padding: 20px;
                border-bottom: 1px solid #e2e8f0;
                display: flex;
                justify-content: space-between;
                align-items: center;
                background: #f8fafc;
            }
            
            .notifications-header h4 {
                margin: 0;
                color: #1e293b;
                font-size: 1.1rem;
            }
            
            .close-notifications {
                background: none;
                border: none;
                font-size: 1.3rem;
                cursor: pointer;
                color: #64748b;
                padding: 4px;
                border-radius: 4px;
                transition: all 0.2s ease;
            }
            
            .close-notifications:hover {
                background: #e2e8f0;
                color: #1e293b;
            }
            
            .notifications-list {
                max-height: 350px;
                overflow-y: auto;
            }
            
            .notification-item {
                padding: 15px 20px;
                border-bottom: 1px solid #f1f5f9;
                display: flex;
                align-items: flex-start;
                transition: background 0.2s ease;
            }
            
            .notification-item:hover {
                background: #f8fafc;
            }
            
            .notification-item.unread {
                background: #eff6ff;
                border-left: 3px solid #3b82f6;
            }
            
            .notification-item:last-child {
                border-bottom: none;
            }
            
            .notification-icon {
                width: 35px;
                height: 35px;
                border-radius: 50%;
                background: #e2e8f0;
                display: flex;
                align-items: center;
                justify-content: center;
                margin-right: 12px;
                flex-shrink: 0;
                color: #64748b;
            }
            
            .notification-content {
                flex: 1;
            }
            
            .notification-content h5 {
                margin: 0 0 4px 0;
                font-size: 0.9rem;
                font-weight: 600;
                color: #1e293b;
            }
            
            .notification-content p {
                margin: 0 0 6px 0;
                font-size: 0.8rem;
                color: #64748b;
                line-height: 1.4;
            }
            
            .notification-time {
                font-size: 0.75rem;
                color: #94a3b8;
            }
            
            .notifications-footer {
                padding: 15px 20px;
                border-top: 1px solid #e2e8f0;
                background: #f8fafc;
                text-align: center;
            }
            
            .view-all-notifications {
                color: #667eea;
                text-decoration: none;
                font-size: 0.9rem;
                font-weight: 600;
                transition: color 0.2s ease;
            }
            
            .view-all-notifications:hover {
                color: #5a67d8;
            }
            
            @media (max-width: 768px) {
                .notifications-panel {
                    width: calc(100vw - 40px);
                    right: 20px;
                    left: 20px;
                }
            }
        `;
        document.head.appendChild(styles);
    }
});