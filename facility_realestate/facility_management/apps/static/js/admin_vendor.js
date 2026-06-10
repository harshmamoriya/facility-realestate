// ============================================
// VENDOR MANAGEMENT JAVASCRIPT - CORRECTED VERSION
// ============================================

(function() {
    'use strict';
    
    const VENDOR_API = {
        BASE_URL: '/core/admin/vendors',
        ENDPOINTS: {
            LIST: '/',
            CREATE: '/',
            DETAIL: (id) => `/${id}/`,
            UPDATE: (id) => `/${id}/`,
            DELETE: (id) => `/${id}/`,
        }
    };

    let currentVendorId = null;
    let currentVendorData = null;

    // ============================================
    // UTILITY FUNCTIONS
    // ============================================
    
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
        return localStorage.getItem('authToken') || getCookie('authToken') || 
               "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0b2tlbl90eXBlIjoiYWNjZXNzIiwiZXhwIjoxNzYxNTY5Njk3LCJpYXQiOjE3NjE1NjYwOTcsImp0aSI6IjYyZDMzZGIwNDNmZDQ0ZDI5ODA1ODZjYWUyNDlhNjM4IiwidXNlcl9pZCI6IjEifQ.kH7T0VYGW1yUD4moRC0mrhsy6c3idE_nH_47bu_iu2Q";
    }
   
    function showNotification(message, type = 'info') {
        const existing = document.querySelector('.ven-notification');
        if (existing) existing.remove();
        
        const notification = document.createElement('div');
        notification.className = `ven-notification ven-notification-${type}`;
        
        const icon = type === 'success' ? 'check-circle' : 
                     type === 'error' ? 'exclamation-circle' : 'info-circle';
        
        notification.innerHTML = `<i class="fas fa-${icon}"></i><span>${message}</span>`;
        
        Object.assign(notification.style, {
            position: 'fixed', top: '20px', right: '20px', padding: '16px 24px',
            background: type === 'success' ? '#48bb78' : type === 'error' ? '#f56565' : '#4299e1',
            color: 'white', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.15)',
            zIndex: '10000', display: 'flex', alignItems: 'center', gap: '12px',
            fontSize: '14px', fontWeight: '500', animation: 'slideInRight 0.3s ease'
        });
        
        document.body.appendChild(notification);
        setTimeout(() => {
            notification.style.animation = 'slideOutRight 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    function formatDate(dateString) {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
    }

    function formatTime(dateString) {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    }

    // ============================================
    // API FUNCTIONS
    // ============================================
    
    async function fetchVendors(filters = {}) {
        try {
            const token = getAuthToken();
            const params = new URLSearchParams();
            
            if (filters.search) params.append('search', filters.search);
            if (filters.is_active !== undefined) params.append('is_active', filters.is_active);
            if (filters.ordering) params.append('ordering', filters.ordering);
            
            const url = `${VENDOR_API.BASE_URL}${VENDOR_API.ENDPOINTS.LIST}${params.toString() ? '?' + params : ''}`;
            
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            
            const data = await response.json();
            return Array.isArray(data) ? data : (data.results || data.data || []);
        } catch (error) {
            console.error('Error fetching vendors:', error);
            showNotification('Failed to load vendors', 'error');
            return [];
        }
    }

    async function fetchVendorDetail(vendorId) {
        try {
            const token = getAuthToken();
            const url = `${VENDOR_API.BASE_URL}${VENDOR_API.ENDPOINTS.DETAIL(vendorId)}`;
            
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            
            if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
            
            const result = await response.json();
            return result.data || result;
        } catch (error) {
            console.error('Error fetching vendor detail:', error);
            showNotification('Failed to load vendor details', 'error');
            return null;
        }
    }

    async function createVendor(formData) {
        const saveBtn = document.getElementById('VEN-saveBtn');
        if (!saveBtn) return false;
        
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creating...';
        
        try {
            const token = getAuthToken();
            const url = `${VENDOR_API.BASE_URL}${VENDOR_API.ENDPOINTS.CREATE}`;
            
            console.log('Creating vendor:', formData);
            
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                    'X-CSRFToken': getCookie('csrftoken')
                },
                body: JSON.stringify(formData)
            });
            
            const result = await response.json();
            
            if (response.ok || response.status === 201) {
                showNotification('Vendor created successfully!', 'success');
                closeVendorModal();
                setTimeout(() => loadVendors(), 500);
                return true;
            } else {
                if (result.errors || result.error) {
                    showVendorFieldErrors(result);
                } else {
                    showNotification(result.message || 'Failed to create vendor', 'error');
                }
                return false;
            }
        } catch (error) {
            console.error('Error creating vendor:', error);
            showNotification(`Error: ${error.message}`, 'error');
            return false;
        } finally {
            saveBtn.disabled = false;
            saveBtn.innerHTML = '<i class="fas fa-save"></i> <span id="VEN-saveBtnText">Create Vendor</span>';
        }
    }

    async function updateVendor(vendorId, formData) {
        const saveBtn = document.getElementById('VEN-saveBtn');
        if (!saveBtn) return false;
        
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Updating...';
        
        try {
            const token = getAuthToken();
            const url = `${VENDOR_API.BASE_URL}${VENDOR_API.ENDPOINTS.UPDATE(vendorId)}`;
            
            // Remove password if empty (for updates)
            if (!formData.password) {
                delete formData.password;
            }
            
            const response = await fetch(url, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                    'X-CSRFToken': getCookie('csrftoken')
                },
                body: JSON.stringify(formData)
            });
            
            const result = await response.json();
            
            if (response.ok) {
                showNotification('Vendor updated successfully!', 'success');
                closeVendorModal();
                setTimeout(() => {
                    loadVendors();
                    if (currentVendorId === vendorId) showVendorDetail(vendorId);
                }, 500);
                return true;
            } else {
                if (result.errors || result.error) {
                    showVendorFieldErrors(result);
                } else {
                    showNotification(result.message || 'Failed to update vendor', 'error');
                }
                return false;
            }
        } catch (error) {
            console.error('Error updating vendor:', error);
            showNotification(`Error: ${error.message}`, 'error');
            return false;
        } finally {
            saveBtn.disabled = false;
            saveBtn.innerHTML = '<i class="fas fa-save"></i> <span id="VEN-saveBtnText">Update Vendor</span>';
        }
    }

    async function deleteVendor(vendorId) {
        if (!confirm('Are you sure you want to delete this vendor?')) return;
        
        try {
            const token = getAuthToken();
            const url = `${VENDOR_API.BASE_URL}${VENDOR_API.ENDPOINTS.DELETE(vendorId)}`;
            
            const response = await fetch(url, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'X-CSRFToken': getCookie('csrftoken')
                }
            });
            
            if (response.ok || response.status === 204) {
                showNotification('Vendor deleted successfully!', 'success');
                closeVendorDetail();
                setTimeout(() => loadVendors(), 500);
            } else {
                showNotification('Failed to delete vendor', 'error');
            }
        } catch (error) {
            console.error('Error deleting vendor:', error);
            showNotification(`Error: ${error.message}`, 'error');
        }
    }

    async function toggleVendorService(vendorId, serviceId, isEnabled, defaultPrice) {
        try {
            const token = getAuthToken();
            const url = `/core/admin/vendors/${vendorId}/services/assign/`;
            
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'X-CSRFToken': getCookie('csrftoken')
                },
                body: JSON.stringify({
                    service_id: serviceId,
                    is_available: isEnabled,
                    vendor_price: defaultPrice
                })
            });
            
            const result = await response.json();
            
            if (response.ok || response.status === 201) {
                showNotification(
                    result.message || (isEnabled ? 'Service enabled for vendor' : 'Service disabled for vendor'),
                    'success'
                );
            } else {
                throw new Error(result.error || 'Failed to update service');
            }
            
        } catch (error) {
            console.error('Error toggling service:', error);
            showNotification(error.message || 'Failed to update service', 'error');
            
            // Revert checkbox if it's available in the event
            if (window.event && window.event.target) {
                window.event.target.checked = !isEnabled;
            }
        }
    }

    async function toggleVendorStatus() {
        if (!currentVendorData) return;
        
        const vendorId = currentVendorData.id;
        const newStatus = !currentVendorData.is_active;
        const action = newStatus ? 'activate' : 'deactivate';
        
        if (!confirm(`Are you sure you want to ${action} this vendor?`)) return;
        
        try {
            const token = getAuthToken();
            const response = await fetch(`${VENDOR_API.BASE_URL}${VENDOR_API.ENDPOINTS.UPDATE(vendorId)}`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                    'X-CSRFToken': getCookie('csrftoken')
                },
                body: JSON.stringify({ is_active: newStatus })
            });
            
            if (response.ok) {
                showNotification(`Vendor ${action}d successfully!`, 'success');
                currentVendorData.is_active = newStatus;
                populateVendorDetails(currentVendorData);
                loadVendors();
            } else {
                throw new Error(`Failed to ${action} vendor`);
            }
        } catch (error) {
            console.error('Error toggling vendor status:', error);
            showNotification(`Failed to ${action} vendor`, 'error');
        }
    }

    // ============================================
    // FORM VALIDATION & ERROR HANDLING
    // ============================================
    
    function showVendorFieldErrors(response) {
       console.log("Validation Errors:", response);

    Object.entries(response).forEach(([field, messages]) => {

        const errorMsg = Array.isArray(messages)
            ? messages.join(', ')
            : messages;

        showNotification(errorMsg, 'error');

        const input = document.querySelector(`[name="${field}"]`);

        if (input) {

            input.style.border = '1px solid red';

            let oldError = input.parentElement.querySelector('.field-error');
            if (oldError) oldError.remove();

            const errorDiv = document.createElement('div');
            errorDiv.className = 'field-error';
            errorDiv.style.color = 'red';
            errorDiv.style.fontSize = '12px';
            errorDiv.style.marginTop = '5px';
            errorDiv.textContent = errorMsg;

            input.parentElement.appendChild(errorDiv);
        }
    });
}

    function validateVendorForm() {
        // This function will be called from the external validation script
        if (typeof window.validateVendorForm === 'function') {
            return window.validateVendorForm();
        }
        
        // Fallback basic validation
        const requiredFields = [
            { name: 'username', label: 'Username' },
            { name: 'email', label: 'Email' },
            { name: 'password', label: 'Password' },
            { name: 'first_name', label: 'First Name' },
            { name: 'last_name', label: 'Last Name' },
            { name: 'phone_number', label: 'Phone Number' },
            { name: 'Emergency_contact_name', label: 'Emergency Contact Name' },
            { name: 'Emergency_contact_phone', label: 'Emergency Contact Phone' },
            { name: 'address_line_1', label: 'Address Line 1' },
            { name: 'city', label: 'City' },
            { name: 'state', label: 'State' },
            { name: 'pincode', label: 'Pincode' }
        ];
        
        for (const field of requiredFields) {
            const input = document.querySelector(`[name="${field.name}"]`);
            if (!input || !input.value.trim()) {
                showNotification(`${field.label} is required`, 'error');
                input?.focus();
                return false;
            }
        }
        
        return true;
    }

    function collectVendorFormData() {
        // This function will be called from the external validation script
        if (typeof window.collectVendorFormData === 'function') {
            return window.collectVendorFormData();
        }
        
        // Fallback data collection
        const form = document.getElementById('VEN-vendorForm');
        if (!form) return {};
        
        const formData = new FormData(form);
        
        return {
            username: formData.get('username')?.trim() || '',
            email: formData.get('email')?.trim() || '',
            password: formData.get('password') || '',
            first_name: formData.get('first_name')?.trim() || '',
            last_name: formData.get('last_name')?.trim() || '',
            phone_number: formData.get('phone_number')?.trim() || '',
            registration_number: formData.get('registration_number')?.trim() || null,
            secondary_contact_phone: formData.get('secondary_contact_phone')?.trim() || null,
            Emergency_contact_name: formData.get('Emergency_contact_name')?.trim() || '',
            Emergency_contact_phone: formData.get('Emergency_contact_phone')?.trim() || '',
            address_line_1: formData.get('address_line_1')?.trim() || '',
            address_line_2: formData.get('address_line_2')?.trim() || '',
            city: formData.get('city')?.trim() || '',
            state: formData.get('state')?.trim() || '',
            pincode: formData.get('pincode')?.trim() || '',
            years_of_experience: parseInt(formData.get('years_of_experience')) || 0,
            is_active: form.querySelector('[name="is_active"]')?.checked || true
        };
    }

    // ============================================
    // MODAL MANAGEMENT
    // ============================================
    
   function openVendorModal(isEdit = false) {
    const modal = document.getElementById('VEN-vendorModal');
    if (!modal) return;

    modal.classList.add('SER-active');
    document.body.style.overflow = 'hidden';
    
    if (!isEdit) {
        resetVendorForm();
        generateUsername();
    }
}
function closeVendorModal() {
    const modal = document.getElementById('VEN-vendorModal');
    if (!modal) return;

    modal.classList.remove('SER-active');
    document.body.style.overflow = '';          // ✅ restore background scroll
    resetVendorForm();

    if (typeof window.clearVendorFormErrors === 'function') {
        window.clearVendorFormErrors();
    }
}

    function resetVendorForm() {
        const form = document.getElementById('VEN-vendorForm');
        if (!form) return;
        
        form.reset();
        document.getElementById('VEN-vendorId').value = '';
        document.getElementById('VEN-modalTitle').textContent = 'Create Vendor';
        document.getElementById('VEN-saveBtnText').textContent = 'Create Vendor';
        
        const usernameInput = form.querySelector('[name="username"]');
        if (usernameInput) usernameInput.readOnly = false;
        
        const passwordInput = form.querySelector('[name="password"]');
        if (passwordInput) passwordInput.setAttribute('required', 'required');
        
        const confirmPasswordInput = form.querySelector('[name="confirm_password"]');
        if (confirmPasswordInput) confirmPasswordInput.setAttribute('required', 'required');
        
        form.querySelector('[name="is_active"]').checked = true;
    }

    function generateUsername() {
        const firstNameInput = document.querySelector('[name="first_name"]');
        const usernameInput = document.querySelector('[name="username"]');
        
        if (!usernameInput || !firstNameInput) return;
        
        const updateUsername = () => {
            const firstName = firstNameInput.value.trim().toLowerCase();
            if (firstName && !usernameInput.value) {
                const randomNum = Math.floor(1000 + Math.random() * 9000);
                usernameInput.value = `${firstName}${randomNum}`;
            }
        };
        
        firstNameInput.addEventListener('blur', updateUsername);
    }

    async function editVendor(vendorId) {
        const vendor = await fetchVendorDetail(vendorId);
        if (!vendor) return;
        
        document.getElementById('VEN-vendorId').value = vendor.id;
        document.getElementById('VEN-modalTitle').textContent = 'Edit Vendor';
        document.getElementById('VEN-saveBtnText').textContent = 'Update Vendor';
        
        const form = document.getElementById('VEN-vendorForm');
        const userInfo = vendor.user || {};
        
        // Populate user fields
        form.querySelector('[name="username"]').value = userInfo.username || '';
        form.querySelector('[name="email"]').value = userInfo.email || '';
        form.querySelector('[name="first_name"]').value = userInfo.first_name || '';
        form.querySelector('[name="last_name"]').value = userInfo.last_name || '';
        form.querySelector('[name="phone_number"]').value = userInfo.phone_number || '';
        
        // Populate vendor fields
        form.querySelector('[name="registration_number"]').value = vendor.registration_number || '';
        form.querySelector('[name="secondary_contact_phone"]').value = vendor.secondary_contact_phone || '';
        form.querySelector('[name="Emergency_contact_name"]').value = vendor.Emergency_contact_name || '';
        form.querySelector('[name="Emergency_contact_phone"]').value = vendor.Emergency_contact_phone || '';
        form.querySelector('[name="address_line_1"]').value = vendor.address_line_1 || '';
        form.querySelector('[name="address_line_2"]').value = vendor.address_line_2 || '';
        form.querySelector('[name="city"]').value = vendor.city || '';
        form.querySelector('[name="state"]').value = vendor.state || '';
        form.querySelector('[name="pincode"]').value = vendor.pincode || '';
        form.querySelector('[name="years_of_experience"]').value = vendor.years_of_experience || 0;
        form.querySelector('[name="is_active"]').checked = vendor.is_active;
        
        // Make username read-only and password optional for edit
        form.querySelector('[name="username"]').readOnly = true;
        form.querySelector('[name="password"]').value = '';
        form.querySelector('[name="password"]').removeAttribute('required');
        form.querySelector('[name="confirm_password"]').value = '';
        form.querySelector('[name="confirm_password"]').removeAttribute('required');
        
        openVendorModal(true);
        if (currentVendorId) closeVendorDetail();
    }

    // ============================================
    // VENDOR DETAIL MODAL
    // ============================================
    
    function populateVendorDetails(vendor) {
        const userInfo = vendor.user || {};
        
        // Header
        const nameEl = document.getElementById('VEN-detailName');
        const typeEl = document.getElementById('VEN-detailType');
        if (nameEl) nameEl.textContent = `${userInfo.first_name || ''} ${userInfo.last_name || ''}`.trim();
        if (typeEl) typeEl.textContent = vendor.registration_number || 'Vendor';
        
        // Status badge
        const statusBadge = document.getElementById('VEN-detailStatus');
        const toggleBtn = document.getElementById('VEN-toggleStatusBtn');
        
        if (vendor.is_active) {
            if (statusBadge) {
                statusBadge.className = 'soc-status-badge active';
                statusBadge.innerHTML = '<i class="fas fa-circle"></i><span>Active</span>';
            }
            if (toggleBtn) {
                toggleBtn.innerHTML = '<i class="fas fa-power-off"></i> Deactivate Vendor';
                toggleBtn.className = 'soc-toggle-status-btn';
            }
        } else {
            if (statusBadge) {
                statusBadge.className = 'soc-status-badge inactive';
                statusBadge.innerHTML = '<i class="fas fa-circle"></i><span>Inactive</span>';
            }
            if (toggleBtn) {
                toggleBtn.innerHTML = '<i class="fas fa-check-circle"></i> Activate Vendor';
                toggleBtn.className = 'soc-toggle-status-btn activate';
            }
        }
        
        // Populate fields
        const fields = {
            'VEN-detailContact': `${userInfo.first_name || ''} ${userInfo.last_name || ''}`.trim(),
            'VEN-detailPhone': userInfo.phone_number || 'N/A',
            'VEN-detailSecondaryPhone': vendor.secondary_contact_phone || 'N/A',
            'VEN-detailEmail': userInfo.email || 'N/A',
            'VEN-detailRegNo': vendor.registration_number || 'N/A',
            'VEN-detailLocation': `${vendor.city}, ${vendor.state} - ${vendor.pincode}`,
            'VEN-detailAreas': `${vendor.address_line_1}${vendor.address_line_2 ? ', ' + vendor.address_line_2 : ''}`,
            'VEN-detailExperience': `${vendor.years_of_experience} years`,
            'VEN-detailRating': vendor.average_rating ? `${parseFloat(vendor.average_rating).toFixed(1)} ⭐` : 'No ratings',
            'VEN-detailCreatedAt': formatDate(vendor.created_at) + ' at ' + formatTime(vendor.created_at)
        };
        
        Object.entries(fields).forEach(([id, value]) => {
            const el = document.getElementById(id);
            if (el) el.textContent = value;
        });
    }

    async function showVendorDetail(vendorId) {
        currentVendorId = vendorId;
        const modal = document.getElementById('VEN-detailModal');
        if (!modal) return;
        
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
        
        try {
            const vendor = await fetchVendorDetail(vendorId);
            if (!vendor) return;
            
            currentVendorData = vendor;
            populateVendorDetails(vendor);
            await loadVendorServices(vendorId);
            
        } catch (error) {
            console.error('Error loading vendor details:', error);
            showNotification('Failed to load vendor details', 'error');
            closeVendorDetail();
        }
    }

    function closeVendorDetail() {
        const modal = document.getElementById('VEN-detailModal');
        if (!modal) return;
        modal.classList.remove('active');
        document.body.style.overflow = '';
        currentVendorId = null;
        currentVendorData = null;
    }

    async function loadVendorServices(vendorId) {
        const servicesList = document.getElementById('VEN-servicesList');
        if (!servicesList) return;
        
        servicesList.innerHTML = `
            <div class="soc-services-loading">
                <i class="fas fa-spinner fa-spin"></i>
                <p>Loading services...</p>
            </div>
        `;
        
        try {
            const token = getAuthToken();
            
            const servicesResponse = await fetch('/core/admin/service/get-create-service/', {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            
            if (!servicesResponse.ok) throw new Error('Failed to fetch services');
            
            const servicesData = await servicesResponse.json();
            const allServices = servicesData.results || servicesData.data || servicesData;
            
            const vendorServicesResponse = await fetch(`/core/admin/vendors/${vendorId}/services/`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });
            
            let enabledServiceIds = new Set();
            if (vendorServicesResponse.ok) {
                const vendorServicesData = await vendorServicesResponse.json();
                const vendorServices = vendorServicesData.data || vendorServicesData.results || vendorServicesData;
                vendorServices.forEach(vs => {
                    if (vs.is_available) enabledServiceIds.add(vs.service);
                });
            }
            
            const serviceCount = document.getElementById('VEN-serviceCount');
            if (serviceCount) {
                serviceCount.textContent = `${allServices.length} Service${allServices.length !== 1 ? 's' : ''} Available`;
            }
            
            if (allServices.length === 0) {
                servicesList.innerHTML = `<div class="soc-services-loading"><i class="fas fa-inbox"></i><p>No services available</p></div>`;
                return;
            }
            
            servicesList.innerHTML = allServices.map(service => {
                const isEnabled = enabledServiceIds.has(service.id);
                return `
                    <div class="soc-service-item" data-service-id="${service.id}">
                        <div class="soc-service-info">
                            <span class="soc-service-name">${service.name}</span>
                            <span class="soc-service-category">
                                <i class="fas fa-tag"></i>
                                ${service.category_name || 'Uncategorized'}
                            </span>
                        </div>
                        <label class="soc-service-toggle">
                            <input type="checkbox" ${isEnabled ? 'checked' : ''}
                                   onchange="window.VendorManager.toggleVendorService(${vendorId}, ${service.id}, this.checked, ${service.price || 0})">
                            <span class="soc-toggle-slider"></span>
                        </label>
                    </div>
                `;
            }).join('');
            
            setupVendorServiceSearch();
            
        } catch (error) {
            console.error('Error loading services:', error);
            servicesList.innerHTML = `<div class="soc-services-loading"><i class="fas fa-exclamation-circle" style="color: #ef4444;"></i><p>Failed to load services</p></div>`;
        }
    }

    function setupVendorServiceSearch() {
        const searchInput = document.getElementById('VEN-serviceSearchInput');
        if (!searchInput) return;
        
        // Remove any existing listeners
        const newSearchInput = searchInput.cloneNode(true);
        searchInput.parentNode.replaceChild(newSearchInput, searchInput);
        
        newSearchInput.addEventListener('input', function(e) {
            const searchTerm = e.target.value.toLowerCase();
            const serviceItems = document.querySelectorAll('.soc-service-item');
            
            serviceItems.forEach(item => {
                const serviceName = item.querySelector('.soc-service-name')?.textContent.toLowerCase() || '';
                const categoryName = item.querySelector('.soc-service-category')?.textContent.toLowerCase() || '';
                
                if (serviceName.includes(searchTerm) || categoryName.includes(searchTerm)) {
                    item.style.display = 'flex';
                } else {
                    item.style.display = 'none';
                }
            });
        });
    }

    // ============================================
    // RENDERING FUNCTIONS
    // ============================================
    
    function generateStars(rating) {
        const numRating = parseFloat(rating) || 0;
        const fullStars = Math.floor(numRating);
        const hasHalfStar = numRating % 1 >= 0.5;
        const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);
        
        let stars = '';
        for (let i = 0; i < fullStars; i++) stars += '<i class="fas fa-star" style="color: #f59e0b;"></i>';
        if (hasHalfStar) stars += '<i class="fas fa-star-half-alt" style="color: #f59e0b;"></i>';
        for (let i = 0; i < emptyStars; i++) stars += '<i class="far fa-star" style="color: #d1d5db;"></i>';
        
        return `<span style="display: flex; gap: 2px;">${stars} <strong style="margin-left: 6px;">${numRating.toFixed(1)}</strong></span>`;
    }

    function renderVendorsTable(vendors) {
        const tbody = document.getElementById('VEN-vendorsTableBody');
        const emptyState = document.getElementById('VEN-emptyState');
        
        if (!tbody) return;
        
        if (vendors.length === 0) {
            tbody.innerHTML = '';
            if (emptyState) emptyState.style.display = 'flex';
            return;
        }
        
        if (emptyState) emptyState.style.display = 'none';
        
        tbody.innerHTML = vendors.map(vendor => {
            const userInfo = vendor.user || {};
            const statusClass = vendor.is_active ? 'soc-status-active' : 'soc-status-inactive';
            const statusIcon = vendor.is_active ? 'fa-check-circle' : 'fa-times-circle';
            const statusText = vendor.is_active ? 'Active' : 'Inactive';
            const ratingStars = generateStars(vendor.average_rating || 0);
            const fullName = `${userInfo.first_name || ''} ${userInfo.last_name || ''}`.trim() || 'N/A';
            
            return `
                <tr class="soc-row" data-vendor-id="${vendor.id}">
                    <td class="soc-td">
                        <div class="soc-society-info">
                            <div class="soc-society-icon"><i class="fas fa-user-tie"></i></div>
                            <div class="soc-society-details">
                                <span class="soc-society-name">${fullName}</span>
                                <span class="soc-society-location">${userInfo.username || 'N/A'}</span>
                            </div>
                        </div>
                    </td>
                    <td class="soc-td">
                        <span class="soc-badge">${vendor.registration_number || 'N/A'}</span>
                    </td>
                    <td class="soc-td">
                        <div style="display: flex; flex-direction: column; gap: 4px;">
                            <span><i class="fas fa-phone" style="color: #6b7280; margin-right: 6px;"></i>${userInfo.phone_number || 'N/A'}</span>
                            <span><i class="fas fa-envelope" style="color: #6b7280; margin-right: 6px;"></i>${userInfo.email || 'N/A'}</span>
                        </div>
                    </td>
                    <td class="soc-td">
                        <div style="display: flex; flex-direction: column; gap: 2px;">
                            <span>${vendor.city}, ${vendor.state}</span>
                            <small style="color: #6b7280;">${vendor.pincode}</small>
                        </div>
                    </td>
                    <td class="soc-td">
                        <span class="soc-status ${statusClass}">
                            <i class="fas ${statusIcon}"></i>
                            ${statusText}
                        </span>
                    </td>
                    <td class="soc-td">
                        <div style="display: flex; flex-direction: column; align-items: center; gap: 4px;">
                            <div>${ratingStars}</div>
                            <small style="color: #6b7280;">${vendor.years_of_experience} yrs exp</small>
                        </div>
                    </td>
                    <td class="soc-td soc-actions">
                        <button class="soc-action-btn soc-view-btn" onclick="window.VendorManager.showVendorDetail(${vendor.id})" title="View">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="soc-action-btn soc-edit-btn" onclick="window.VendorManager.editVendor(${vendor.id})" title="Edit">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="soc-action-btn soc-delete-btn" onclick="window.VendorManager.deleteVendor(${vendor.id})" title="Delete">
                            <i class="fas fa-trash"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    function updateStats(vendors) {
        const totalVendors = vendors.length;
        const activeVendors = vendors.filter(v => v.is_active).length;
        const inactiveVendors = totalVendors - activeVendors;
        const totalRating = vendors.reduce((sum, v) => sum + parseFloat(v.average_rating || 0), 0);
        const avgRating = totalVendors > 0 ? (totalRating / totalVendors).toFixed(1) : '0.0';
        
        const totalEl = document.getElementById('VEN-totalVendors');
        const approvedEl = document.getElementById('VEN-approvedVendors');
        const pendingEl = document.getElementById('VEN-pendingVendors');
        const avgRatingEl = document.getElementById('VEN-avgRating');
        
        if (totalEl) totalEl.textContent = totalVendors;
        if (approvedEl) approvedEl.textContent = activeVendors;
        if (pendingEl) pendingEl.textContent = inactiveVendors;
        if (avgRatingEl) avgRatingEl.textContent = avgRating;
    }

    async function loadVendors(filters = {}) {
        const tbody = document.getElementById('VEN-vendorsTableBody');
        if (tbody) {
            tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; padding: 40px;"><i class="fas fa-spinner fa-spin"></i> Loading vendors...</td></tr>';
        }
        
        const vendors = await fetchVendors(filters);
        renderVendorsTable(vendors);
        updateStats(vendors);
    }

    // ============================================
    // EVENT LISTENERS & INITIALIZATION
    // ============================================
    
    function setupEventListeners() {
        const createBtn = document.getElementById('VEN-createVendorBtn');
        const closeBtn = document.getElementById('VEN-closeModal');
        const cancelBtn = document.getElementById('VEN-cancelBtn');
        const saveBtn = document.getElementById('VEN-saveBtn');
        const vendorModal = document.getElementById('VEN-vendorModal');
        const detailModal = document.getElementById('VEN-detailModal');
        const toggleStatusBtn = document.getElementById('VEN-toggleStatusBtn');
        
        if (createBtn) createBtn.addEventListener('click', openVendorModal);
        if (closeBtn) closeBtn.addEventListener('click', closeVendorModal);
        if (cancelBtn) cancelBtn.addEventListener('click', closeVendorModal);
        if (toggleStatusBtn) toggleStatusBtn.addEventListener('click', toggleVendorStatus);
        
        if (saveBtn) {
            saveBtn.addEventListener('click', async () => {
                if (!validateVendorForm()) return;
                
                const formData = collectVendorFormData();
                const vendorIdInput = document.getElementById('VEN-vendorId');
                const vendorId = vendorIdInput ? vendorIdInput.value : '';
                
                if (vendorId) {
                    await updateVendor(vendorId, formData);
                } else {
                    await createVendor(formData);
                }
            });
        }
        
        // Search functionality
        let searchTimeout;
        const searchInput = document.getElementById('VEN-searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                clearTimeout(searchTimeout);
                searchTimeout = setTimeout(() => {
                    const statusFilter = document.getElementById('VEN-statusFilter');
                    const sortBy = document.getElementById('VEN-sortBy');
                    const status = statusFilter ? statusFilter.value : '';
                    const ordering = sortBy ? sortBy.value : '';
                    loadVendors({ search: e.target.value, status, ordering });
                }, 500);
            });
        }
        
        // Status filter
        const statusFilter = document.getElementById('VEN-statusFilter');
        if (statusFilter) {
            statusFilter.addEventListener('change', (e) => {
                const searchVal = searchInput ? searchInput.value : '';
                const sortBy = document.getElementById('VEN-sortBy');
                const ordering = sortBy ? sortBy.value : '';
                let is_active = undefined;
                
                if (e.target.value === 'approved') is_active = 'true';
                else if (e.target.value === 'pending') is_active = 'false';
                
                loadVendors({ search: searchVal, is_active, ordering });
            });
        }
        
        // Sort by
        const sortBy = document.getElementById('VEN-sortBy');
        if (sortBy) {
            sortBy.addEventListener('change', (e) => {
                const searchVal = searchInput ? searchInput.value : '';
                const statusVal = statusFilter ? statusFilter.value : '';
                loadVendors({ search: searchVal, status: statusVal, ordering: e.target.value });
            });
        }
        
        // Close modals on overlay click
        if (vendorModal) {
            vendorModal.addEventListener('click', (e) => {
                if (e.target.id === 'VEN-vendorModal') closeVendorModal();
            });
        }
        
        if (detailModal) {
            detailModal.addEventListener('click', (e) => {
                if (e.target.id === 'VEN-detailModal') closeVendorDetail();
            });
        }
    }

    // Initialize on DOM load
    document.addEventListener('DOMContentLoaded', function() {
        console.log('Vendor management initializing...');
        
        // Only run if we're on the vendor page
        const vendorTableBody = document.getElementById('VEN-vendorsTableBody');
        if (!vendorTableBody) {
            console.log('Not on vendor page, skipping initialization');
            return;
        }
        
        // Load vendors and setup
        loadVendors();
        setupEventListeners();
        
        console.log('Vendor management initialized successfully');
    });

    // ============================================
    // EXPOSE PUBLIC API
    // ============================================
    
    window.VendorManager = {
        showVendorDetail,
        closeVendorDetail,
        editVendor,
        deleteVendor,
        toggleVendorService,
        toggleVendorStatus,
        loadVendors,
        openVendorModal,
        closeVendorModal
    };

})();