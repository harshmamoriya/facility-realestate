// ============================================
// VENDOR FORM VALIDATION - UPDATED
// ============================================

// Clear vendor form errors
function clearVendorFormErrors() {
    document.querySelectorAll('.VEN-field-error').forEach(el => el.remove());
    document.querySelectorAll('[name^="VEN-"], .VEN-form-input, .VEN-form-select, .VEN-form-textarea').forEach(input => {
        input.classList.remove('VEN-error');
        input.parentElement.classList.remove('VEN-has-error');
    });
}

// Show error for vendor field
function showVendorFieldError(fieldName, errorMessage) {
    const input = document.querySelector(`[name="${fieldName}"]`);
    if (!input) {
        console.warn(`Field not found: ${fieldName}`);
        return;
    }
    
    input.classList.add('VEN-error');
    const formGroup = input.closest('.SER-form-group');
    if (formGroup) {
        formGroup.classList.add('VEN-has-error');
    }
    
    let errorEl = formGroup ? formGroup.querySelector('.VEN-field-error') : null;
    
    if (!errorEl) {
        errorEl = document.createElement('div');
        errorEl.className = 'VEN-field-error';
        
        if (formGroup) {
            const helpText = formGroup.querySelector('.SER-help-text');
            if (helpText) {
                helpText.parentNode.insertBefore(errorEl, helpText.nextSibling);
            } else {
                formGroup.appendChild(errorEl);
            }
        } else {
            input.parentNode.insertBefore(errorEl, input.nextSibling);
        }
    }
    
    errorEl.innerHTML = `<i class="fas fa-exclamation-circle"></i> ${errorMessage}`;
    
    const firstError = document.querySelector('.VEN-error');
    if (firstError && firstError === input) {
        firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => firstError.focus(), 300);
    }
}

// Real-time validation for vendor fields
function setupVendorRealtimeValidation() {
    // Username validation
    const usernameInput = document.querySelector('input[name="username"]');
    if (usernameInput) {
        usernameInput.addEventListener('blur', function() {
            const value = this.value.trim();
            clearFieldError('username');
            
            if (!value) {
                showVendorFieldError('username', 'Username is required');
            } else if (value.length < 3) {
                showVendorFieldError('username', 'Username must be at least 3 characters');
            } else if (!/^[a-zA-Z0-9_-]+$/.test(value)) {
                showVendorFieldError('username', 'Username can only contain letters, numbers, hyphens and underscores');
            }
        });
    }

    // Email validation
    const emailInput = document.querySelector('input[name="email"]');
    if (emailInput) {
        emailInput.addEventListener('blur', function() {
            const value = this.value.trim();
            clearFieldError('email');
            
            if (!value) {
                showVendorFieldError('email', 'Email is required');
            } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                showVendorFieldError('email', 'Please enter a valid email');
            }
        });
    }

    // Password validation
    const passwordInput = document.querySelector('input[name="password"]');
    if (passwordInput) {
        passwordInput.addEventListener('blur', function() {
            const value = this.value;
            clearFieldError('password');
            
            if (!value) {
                showVendorFieldError('password', 'Password is required');
            } else if (value.length < 8) {
                showVendorFieldError('password', 'Password must be at least 8 characters');
            }
        });
    }

    // Confirm password validation
    const confirmInput = document.querySelector('input[name="confirm_password"]');
    if (confirmInput) {
        confirmInput.addEventListener('blur', function() {
            const password = document.querySelector('input[name="password"]').value;
            const value = this.value;
            clearFieldError('confirm_password');
            
            if (!value) {
                showVendorFieldError('confirm_password', 'Please confirm password');
            } else if (value !== password) {
                showVendorFieldError('confirm_password', 'Passwords do not match');
            }
        });
    }

    // Phone number validation
    const phoneInputs = document.querySelectorAll('input[type="tel"]');
    phoneInputs.forEach(input => {
        input.addEventListener('blur', function() {
            const value = this.value.trim();
            const fieldName = this.getAttribute('name');
            clearFieldError(fieldName);
            
            if (value && !/^\+?[0-9]{10,15}$/.test(value.replace(/\s|-/g, ''))) {
                showVendorFieldError(fieldName, 'Invalid phone number format');
            }
        });
    });

    // Pincode validation
    const pincodeInput = document.querySelector('input[name="pincode"]');
    if (pincodeInput) {
        pincodeInput.addEventListener('blur', function() {
            const value = this.value.trim();
            clearFieldError('pincode');
            
            if (!value) {
                showVendorFieldError('pincode', 'Pincode is required');
            } else if (!/^[0-9]{6}$/.test(value)) {
                showVendorFieldError('pincode', 'Pincode must be exactly 6 digits');
            }
        });
    }

    // Years of experience validation
    const experienceInput = document.querySelector('input[name="years_of_experience"]');
    if (experienceInput) {
        experienceInput.addEventListener('blur', function() {
            const value = parseInt(this.value) || 0;
            clearFieldError('years_of_experience');
            
            if (value < 0) {
                showVendorFieldError('years_of_experience', 'Years cannot be negative');
            } else if (value > 100) {
                showVendorFieldError('years_of_experience', 'Years seems unrealistic');
            }
        });
    }
}

function clearFieldError(fieldName) {
    const input = document.querySelector(`[name="${fieldName}"]`);
    if (!input) return;
    
    const formGroup = input.closest('.SER-form-group');
    const errorEl = formGroup ? formGroup.querySelector('.VEN-field-error') : null;
    
    if (errorEl) errorEl.remove();
    input.classList.remove('VEN-error');
    if (formGroup) formGroup.classList.remove('VEN-has-error');
}

// Validate vendor form
function validateVendorForm() {
    clearVendorFormErrors();
    let isValid = true;
    
    // Required fields
    const requiredFields = [
        { name: 'username', label: 'Username' },
        { name: 'email', label: 'Email' },
        { name: 'password', label: 'Password' },
        { name: 'confirm_password', label: 'Confirm Password' },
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
    
    requiredFields.forEach(field => {
        const input = document.querySelector(`[name="${field.name}"]`);
        if (!input || !input.value.trim()) {
            showVendorFieldError(field.name, `${field.label} is required`);
            isValid = false;
        }
    });
    
    // Email format
    const emailInput = document.querySelector('[name="email"]');
    if (emailInput && emailInput.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value)) {
        showVendorFieldError('email', 'Please enter a valid email');
        isValid = false;
    }
    
    // Password match
    const passwordInput = document.querySelector('[name="password"]');
    const confirmInput = document.querySelector('[name="confirm_password"]');
    if (passwordInput && confirmInput && passwordInput.value !== confirmInput.value) {
        showVendorFieldError('confirm_password', 'Passwords do not match');
        isValid = false;
    }
    
    // Password length
    if (passwordInput && passwordInput.value.length < 8) {
        showVendorFieldError('password', 'Password must be at least 8 characters');
        isValid = false;
    }
    
    // Phone formats
    const phoneFields = ['phone_number', 'secondary_contact_phone', 'Emergency_contact_phone'];
    phoneFields.forEach(fieldName => {
        const input = document.querySelector(`[name="${fieldName}"]`);
        if (input && input.value && !/^\+?[0-9]{10,15}$/.test(input.value.replace(/\s|-/g, ''))) {
            showVendorFieldError(fieldName, 'Invalid phone number format');
            isValid = false;
        }
    });
    
    // Pincode format
    const pincodeInput = document.querySelector('[name="pincode"]');
    if (pincodeInput && pincodeInput.value && !/^[0-9]{6}$/.test(pincodeInput.value)) {
        showVendorFieldError('pincode', 'Pincode must be exactly 6 digits');
        isValid = false;
    }
    
    // Username format
    const usernameInput = document.querySelector('[name="username"]');
    if (usernameInput && usernameInput.value && !/^[a-zA-Z0-9_-]+$/.test(usernameInput.value)) {
        showVendorFieldError('username', 'Invalid username format');
        isValid = false;
    }
    
    return isValid;
}

// Collect vendor form data
function collectVendorFormData() {
    const form = document.getElementById('VEN-vendorForm');
    if (!form) return {};
    
    const formData = new FormData(form);
    
    return {
        username: formData.get('username').trim(),
        email: formData.get('email').trim(),
        password: formData.get('password'),
        first_name: formData.get('first_name').trim(),
        last_name: formData.get('last_name').trim(),
        phone_number: formData.get('phone_number').trim(),
        registration_number: formData.get('registration_number')?.trim() || null,
        secondary_contact_phone: formData.get('secondary_contact_phone')?.trim() || null,
        Emergency_contact_name: formData.get('Emergency_contact_name').trim(),
        Emergency_contact_phone: formData.get('Emergency_contact_phone').trim(),
        address_line_1: formData.get('address_line_1').trim(),
        address_line_2: formData.get('address_line_2')?.trim() || '',
        city: formData.get('city').trim(),
        state: formData.get('state').trim(),
        pincode: formData.get('pincode').trim(),
        years_of_experience: parseInt(formData.get('years_of_experience')) || 0,
        is_active: form.querySelector('[name="is_active"]').checked
    };
}

// Add vendor error styles
function addVendorErrorStyles() {
    if (document.getElementById('ven-error-styles')) return;
    
    const style = document.createElement('style');
    style.id = 'ven-error-styles';
    style.textContent = `
        .SER-form-input.VEN-error,
        .SER-form-select.VEN-error,
        .SER-form-textarea.VEN-error {
            border-color: #f56565 !important;
            background-color: #fff5f5 !important;
            box-shadow: 0 0 0 3px rgba(245, 101, 101, 0.1) !important;
        }
        
        .SER-form-input.VEN-error:focus,
        .SER-form-select.VEN-error:focus,
        .SER-form-textarea.VEN-error:focus {
            border-color: #f56565 !important;
            box-shadow: 0 0 0 3px rgba(245, 101, 101, 0.2) !important;
        }
        
        .VEN-field-error {
            display: flex;
            align-items: center;
            gap: 6px;
            margin-top: 6px;
            padding: 8px 12px;
            background-color: #fff5f5;
            border-left: 3px solid #f56565;
            border-radius: 4px;
            color: #c53030;
            font-size: 13px;
            font-weight: 500;
            animation: slideDown 0.2s ease;
        }
        
        .VEN-field-error i {
            color: #f56565;
            flex-shrink: 0;
        }
        
        .SER-form-group.VEN-has-error .SER-form-label {
            color: #c53030;
        }
        
        .SER-form-group.VEN-has-error .SER-form-label.SER-required::after {
            color: #f56565;
        }
        
        @keyframes slideDown {
            from {
                opacity: 0;
                transform: translateY(-10px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
    `;
    document.head.appendChild(style);
}

// Initialize vendor validation
document.addEventListener('DOMContentLoaded', function() {
    // Only initialize if vendor page
    if (!document.getElementById('VEN-vendorForm')) return;
    
    addVendorErrorStyles();
    setupVendorRealtimeValidation();
    
    // Clear errors on modal open
    const createBtn = document.getElementById('VEN-createVendorBtn');
    if (createBtn) {
        createBtn.addEventListener('click', () => {
            setTimeout(clearVendorFormErrors, 100);
        });
    }
    
    // Clear field error on input
    document.addEventListener('input', function(e) {
        if (e.target.matches('[name^="username"], [name^="email"], [name^="password"], [name^="first_name"], [name^="last_name"], [name^="phone_number"], [name^="Emergency_contact"], [name^="registration"], [name^="secondary"], [name^="address"], [name^="city"], [name^="state"], [name^="pincode"]')) {
            const fieldName = e.target.getAttribute('name');
            if (e.target.value.trim()) {
                clearFieldError(fieldName);
            }
        }
    });
});