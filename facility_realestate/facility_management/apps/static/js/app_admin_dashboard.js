// Admin Dashboard JavaScript
document.addEventListener('DOMContentLoaded', function() {
    // Initialize all dashboard components
    initializeAdminCharts();
    initializeAdminKPIs();
    initializeAdminSearch();
    initializeAdminInteractions();
});

// KPI Animation and Updates
function initializeAdminKPIs() {
    const adminKpiCards = document.querySelectorAll('.admin-kpi-card');
    
    // Animate KPI numbers on load
    adminKpiCards.forEach((card, index) => {
        const number = card.querySelector('.admin-kpi-number');
        const originalText = number.textContent;
        
        // Extract numeric value
        const numericValue = parseInt(originalText.replace(/[^\d]/g, '')) || 0;
        
        // Animate count up
        setTimeout(() => {
            animateAdminCounter(number, 0, numericValue, originalText);
        }, index * 200);
    });
    
    // Add hover effects
    adminKpiCards.forEach(card => {
        card.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-4px) scale(1.02)';
        });
        
        card.addEventListener('mouseleave', function() {
            this.style.transform = 'translateY(0) scale(1)';
        });
    });
}

// Counter animation function
function animateAdminCounter(element, start, end, originalText) {
    const duration = 1500;
    const increment = (end - start) / (duration / 16);
    let current = start;
    
    const timer = setInterval(() => {
        current += increment;
        if (current >= end) {
            element.textContent = originalText;
            clearInterval(timer);
        } else {
            // Preserve currency symbol and format
            if (originalText.includes('₹')) {
                element.textContent = '₹' + Math.floor(current) + (originalText.includes('L') ? 'L' : '');
            } else if (originalText.includes('/')) {
                // Handle ratio format like "89/53"
                const ratio = originalText.split('/');
                element.textContent = Math.floor(current * 0.6) + '/' + Math.floor(current * 0.4);
            } else {
                element.textContent = Math.floor(current);
            }
        }
    }, 16);
}

// Chart Initialization
function initializeAdminCharts() {
    // Revenue Growth Chart (Line Chart)
    const revenueCtx = document.getElementById('adminRevenueChart');
    if (revenueCtx) {
        new Chart(revenueCtx, {
            type: 'line',
            data: {
                labels: ['Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb'],
                datasets: [{
                    label: 'Revenue (₹)',
                    data: [280000, 320000, 350000, 380000, 400000, 420000, 420000],
                    borderColor: '#667eea',
                    backgroundColor: 'rgba(102, 126, 234, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4,
                    pointBackgroundColor: '#667eea',
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 2,
                    pointRadius: 6,
                    pointHoverRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: '#1e293b',
                        titleColor: '#ffffff',
                        bodyColor: '#ffffff',
                        cornerRadius: 8,
                        displayColors: false,
                        callbacks: {
                            label: function(context) {
                                return '₹' + context.parsed.y.toLocaleString();
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: {
                            display: false
                        },
                        border: {
                            display: false
                        }
                    },
                    y: {
                        grid: {
                            color: '#f1f5f9'
                        },
                        border: {
                            display: false
                        },
                        ticks: {
                            callback: function(value) {
                                return '₹' + (value / 1000) + 'K';
                            }
                        }
                    }
                }
            }
        });
    }

    // Society Onboarding Chart (Bar Chart)
    const onboardingCtx = document.getElementById('adminOnboardingChart');
    if (onboardingCtx) {
        new Chart(onboardingCtx, {
            type: 'bar',
            data: {
                labels: ['Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb'],
                datasets: [{
                    label: 'New Societies',
                    data: [12, 15, 18, 22, 16, 20, 18],
                    backgroundColor: 'rgba(16, 185, 129, 0.8)',
                    borderColor: '#10b981',
                    borderWidth: 1,
                    borderRadius: 6,
                    borderSkipped: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: '#1e293b',
                        titleColor: '#ffffff',
                        bodyColor: '#ffffff',
                        cornerRadius: 8,
                        displayColors: false
                    }
                },
                scales: {
                    x: {
                        grid: {
                            display: false
                        },
                        border: {
                            display: false
                        }
                    },
                    y: {
                        grid: {
                            color: '#f1f5f9'
                        },
                        border: {
                            display: false
                        },
                        beginAtZero: true
                    }
                }
            }
        });
    }

    // Revenue Distribution Chart (Doughnut Chart)
    const distributionCtx = document.getElementById('adminRevenueDistribution');
    if (distributionCtx) {
        new Chart(distributionCtx, {
            type: 'doughnut',
            data: {
                labels: ['Green Valley Heights', 'Royal Residency', 'Sunrise Apartments', 'Others'],
                datasets: [{
                    data: [35, 25, 20, 20],
                    backgroundColor: [
                        '#667eea',
                        '#10b981',
                        '#f59e0b',
                        '#ef4444'
                    ],
                    borderWidth: 0,
                    hoverBorderWidth: 2,
                    hoverBorderColor: '#ffffff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 20,
                            usePointStyle: true,
                            font: {
                                size: 12
                            }
                        }
                    },
                    tooltip: {
                        backgroundColor: '#1e293b',
                        titleColor: '#ffffff',
                        bodyColor: '#ffffff',
                        cornerRadius: 8,
                        callbacks: {
                            label: function(context) {
                                return context.label + ': ' + context.parsed + '%';
                            }
                        }
                    }
                },
                cutout: '65%'
            }
        });
    }
}

// Search functionality
function initializeAdminSearch() {
    const searchInput = document.querySelector('.admin-search-input');
    
    if (searchInput) {
        searchInput.addEventListener('input', debounce(function() {
            const query = this.value.toLowerCase();
            console.log('Admin search query:', query);
            // Implement search functionality here
        }, 300));
    }
}

// General interactions
function initializeAdminInteractions() {
    // Chart filter buttons
    const chartFilters = document.querySelectorAll('.admin-chart-filter');
    chartFilters.forEach(filter => {
        filter.addEventListener('click', function() {
            // Remove active class from siblings
            this.parentElement.querySelectorAll('.admin-chart-filter').forEach(btn => {
                btn.classList.remove('admin-filter-active');
            });
            
            // Add active class to clicked button
            this.classList.add('admin-filter-active');
            
            // Here you would typically update the chart data
            console.log('Admin chart filter changed:', this.textContent);
        });
    });

    // Action buttons
    const actionBtns = document.querySelectorAll('.admin-action-btn');
    actionBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            const action = this.querySelector('span').textContent;
            console.log('Admin action clicked:', action);
            
            // Add loading state
            const originalContent = this.innerHTML;
            this.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Processing...</span>';
            this.disabled = true;
            
            // Simulate action completion
            setTimeout(() => {
                this.innerHTML = originalContent;
                this.disabled = false;
                showAdminNotification('Action completed: ' + action);
            }, 1500);
        });
    });

    // Society items hover effects
    const societyItems = document.querySelectorAll('.admin-society-item');
    societyItems.forEach(item => {
        item.addEventListener('click', function() {
            const societyName = this.querySelector('.admin-society-name').textContent;
            console.log('Admin society clicked:', societyName);
            // Navigate to society details
        });
    });

    // Notification and message icons
    const notifications = document.querySelector('.admin-notifications');
    const messages = document.querySelector('.admin-messages');
    
    if (notifications) {
        notifications.addEventListener('click', function() {
            console.log('Admin notifications clicked');
            // Show notifications dropdown
        });
    }
    
    if (messages) {
        messages.addEventListener('click', function() {
            console.log('Admin messages clicked');
            // Show messages dropdown
        });
    }
}

// Utility functions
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

function showAdminNotification(message) {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = 'admin-notification';
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #10b981;
        color: white;
        padding: 12px 24px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        z-index: 10000;
        transform: translateX(100%);
        transition: transform 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    // Show notification
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
    }, 100);
    
    // Hide notification after 3 seconds
    setTimeout(() => {
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }, 3000);
}

// Real-time data updates (simulated)
function startAdminDataUpdates() {
    setInterval(() => {
        // Update KPI values with random variations
        const kpiNumbers = document.querySelectorAll('.admin-kpi-number');
        kpiNumbers.forEach(number => {
            const currentText = number.textContent;
            // Add subtle random variations to simulate real-time updates
            if (Math.random() > 0.95) { // 5% chance of update
                const flash = document.createElement('div');
                flash.className = 'admin-update-flash';
                flash.style.cssText = `
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: rgba(102, 126, 234, 0.2);
                    border-radius: 16px;
                    pointer-events: none;
                    animation: adminFlash 0.5s ease;
                `;
                
                const card = number.closest('.admin-kpi-card');
                card.style.position = 'relative';
                card.appendChild(flash);
                
                setTimeout(() => {
                    if (flash.parentNode) {
                        flash.parentNode.removeChild(flash);
                    }
                }, 500);
            }
        });
    }, 5000);
}

// Add CSS for flash animation
const adminStyle = document.createElement('style');
adminStyle.textContent = `
    @keyframes adminFlash {
        0% { opacity: 0; }
        50% { opacity: 1; }
        100% { opacity: 0; }
    }
    
    .admin-notification {
        font-weight: 500;
        font-size: 0.9rem;
    }
    
    .admin-loading {
        pointer-events: none;
        opacity: 0.7;
    }
    
    .admin-chart-loading {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        color: #64748b;
        font-size: 0.9rem;
    }
`;
document.head.appendChild(adminStyle);

// Initialize real-time updates
setTimeout(() => {
    startAdminDataUpdates();
}, 2000);

// Export functions for external use
window.adminDashboard = {
    showNotification: showAdminNotification,
    updateKPI: function(cardSelector, newValue) {
        const card = document.querySelector(cardSelector);
        if (card) {
            const number = card.querySelector('.admin-kpi-number');
            const originalText = number.textContent;
            animateAdminCounter(number, parseInt(originalText.replace(/[^\d]/g, '')), newValue, newValue.toString());
        }
    },
    refreshCharts: function() {
        initializeAdminCharts();
    }
};