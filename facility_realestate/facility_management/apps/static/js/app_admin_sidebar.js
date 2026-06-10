// Admin Sidebar JavaScript
document.addEventListener('DOMContentLoaded', function() {
    // Get sidebar elements
    const adminSidebar = document.getElementById('adminSidebar');
    const adminSidebarOverlay = document.getElementById('adminSidebarOverlay');
    const adminMenuToggle = document.getElementById('adminMenuToggle');
    const adminSidebarClose = document.getElementById('adminSidebarClose');

    // Toggle sidebar on mobile
    function toggleAdminSidebar() {
        adminSidebar.classList.toggle('admin-sidebar-show');
        adminSidebarOverlay.classList.toggle('admin-overlay-show');
        document.body.classList.toggle('admin-sidebar-open');
    }


    // Close sidebar
    function closeAdminSidebar() {
        adminSidebar.classList.remove('admin-sidebar-show');
        adminSidebarOverlay.classList.remove('admin-overlay-show');
        document.body.classList.remove('admin-sidebar-open');
    }

    // Event listeners
    if (adminMenuToggle) {
        adminMenuToggle.addEventListener('click', toggleAdminSidebar);
    }

    if (adminSidebarClose) {
        adminSidebarClose.addEventListener('click', closeAdminSidebar);
    }

    if (adminSidebarOverlay) {
        adminSidebarOverlay.addEventListener('click', closeAdminSidebar);
    }

    // Handle nav item clicks
    const adminNavLinks = document.querySelectorAll('.admin-nav-link');
    adminNavLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            // Remove active class from all nav items
            document.querySelectorAll('.admin-nav-item').forEach(item => {
                item.classList.remove('admin-nav-active');
            });
            
            // Add active class to clicked item's parent
            this.closest('.admin-nav-item').classList.add('admin-nav-active');
            
            // Close sidebar on mobile after selection
            if (window.innerWidth <= 1024) {
                closeAdminSidebar();
            }
        });
    });

    // Handle expand buttons
    const adminNavExpands = document.querySelectorAll('.admin-nav-expand');
    adminNavExpands.forEach(expand => {
        expand.addEventListener('click', function(e) {
            e.preventDefault();
            e.stopPropagation();
            
            const icon = this.querySelector('i');
            if (icon.classList.contains('fa-plus')) {
                icon.classList.remove('fa-plus');
                icon.classList.add('fa-minus');
                // Here you would typically show submenu items
            } else {
                icon.classList.remove('fa-minus');
                icon.classList.add('fa-plus');
                // Here you would typically hide submenu items
            }
        });
    });

    // Handle window resize
    window.addEventListener('resize', function() {
        if (window.innerWidth > 1024) {
            closeAdminSidebar();
        }
    });

    // Escape key to close sidebar
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && adminSidebar.classList.contains('admin-sidebar-show')) {
            closeAdminSidebar();
        }
    });
    

    // Smooth scrolling for sidebar navigation
    adminSidebar.addEventListener('scroll', function() {
        const scrolled = this.scrollTop;
        const header = this.querySelector('.admin-sidebar-header');
        
        if (scrolled > 10) {
            header.style.boxShadow = '0 2px 10px rgba(0, 0, 0, 0.1)';
        } else {
            header.style.boxShadow = 'none';
        }
    });
});