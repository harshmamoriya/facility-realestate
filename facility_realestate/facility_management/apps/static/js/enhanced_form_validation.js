// Enhanced Form Validation Functions

// Clear all form errors
function clearFormErrors() {
    // Remove all error messages
    document.querySelectorAll('.SER-field-error').forEach(el => el.remove());
    
    // Remove error classes from inputs
    document.querySelectorAll('.SER-form-input, .SER-form-select, .SER-form-textarea').forEach(input => {
        input.classList.remove('SER-error');
        input.parentElement.classList.remove('SER-has-error');
    });
}

// Show error for a specific field
function showFieldError(fieldName, errorMessage) {
    // Find the input field
    const input = document.querySelector(`[name="${fieldName}"]`);
    if (!input) {
        console.warn(`Field not found: ${fieldName}`);
        return;
    }
    
    // Add error class to input
    input.classList.add('SER-error');
    
    // Add error class to parent form group
    const formGroup = input.closest('.SER-form-group');
    if (formGroup) {
        formGroup.classList.add('SER-has-error');
    }
    
    // Check if error message already exists
    let errorEl = formGroup ? formGroup.querySelector('.SER-field-error') : null;
    
    if (!errorEl) {
        // Create error message element
        errorEl = document.createElement('div');
        errorEl.className = 'SER-field-error';
        
        // Insert after the input
        if (formGroup) {
            // Find the best place to insert (after input or help text)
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
    
    // Scroll to first error
    const firstError = document.querySelector('.SER-error');
    if (firstError && firstError === input) {
        firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => firstError.focus(), 300);
    }
}

// Show multiple field errors from API response
function showFieldErrors(errors) {
    clearFormErrors();
    
    // Handle different error response formats
    let errorFields = {};
    
    if (errors.errors) {
        errorFields = errors.errors;
    } else if (errors.error && typeof errors.error === 'object') {
        errorFields = errors.error;
    } else if (typeof errors === 'object') {
        errorFields = errors;
    }
    
    // Map of API field names to form field names
    const fieldMapping = {
        'name': 'name',
        'sku': 'sku',
        'category': 'category',
        'pricing_type': 'pricing_type',
        'price': 'price',
        'starts_from': 'starts_from',
        'duration_minutes': 'duration_minutes',
        'description': 'description',
        'unit_label': 'unit_label',
        'pre_required_days': 'pre_required_days',
        'currency': 'currency'
    };
    
    let hasErrors = false;
    
    // Display each field error
    Object.entries(errorFields).forEach(([field, messages]) => {
        const formFieldName = fieldMapping[field] || field;
        const errorMessage = Array.isArray(messages) ? messages.join(', ') : messages;
        
        if (errorMessage && errorMessage !== 'object') {
            showFieldError(formFieldName, errorMessage);
            hasErrors = true;
        }
    });
    
    return hasErrors;
}

// Real-time validation for specific fields
function setupRealtimeValidation() {
    // SKU validation - check format and uniqueness
    const skuInput = document.querySelector('input[name="sku"]');
    let skuTimeout;
    
    if (skuInput) {
        skuInput.addEventListener('input', function() {
            const value = this.value.trim().toUpperCase();
            this.value = value;
            
            // Clear previous error for this field
            const existingError = this.closest('.SER-form-group')?.querySelector('.SER-field-error');
            if (existingError) existingError.remove();
            this.classList.remove('SER-error');
            this.closest('.SER-form-group')?.classList.remove('SER-has-error');
            
            // Basic format validation
            if (value && !/^[A-Z0-9-_]+$/.test(value)) {
                showFieldError('sku', 'SKU can only contain uppercase letters, numbers, hyphens and underscores');
                return;
            }
            
            // Debounce API check for duplicate SKU
            clearTimeout(skuTimeout);
            if (value.length >= 3) {
                skuTimeout = setTimeout(async () => {
                    await checkSkuAvailability(value);
                }, 800);
            }
        });
    }
    
    // Name validation
    const nameInput = document.querySelector('input[name="name"]');
    if (nameInput) {
        nameInput.addEventListener('blur', function() {
            const value = this.value.trim();
            const existingError = this.closest('.SER-form-group')?.querySelector('.SER-field-error');
            if (existingError) existingError.remove();
            this.classList.remove('SER-error');
            
            if (!value) {
                showFieldError('name', 'Service name is required');
            } else if (value.length < 3) {
                showFieldError('name', 'Service name must be at least 3 characters');
            } else if (value.length > 200) {
                showFieldError('name', 'Service name must not exceed 200 characters');
            }
        });
    }
    
    // Price validation
    const priceInput = document.querySelector('input[name="price"]');
    if (priceInput) {
        priceInput.addEventListener('blur', function() {
            const value = parseFloat(this.value);
            const existingError = this.closest('.SER-form-group')?.querySelector('.SER-field-error');
            if (existingError) existingError.remove();
            this.classList.remove('SER-error');
            
            const pricingType = document.querySelector('select[name="pricing_type"]').value;
            if (pricingType && pricingType !== 'negotiable') {
                if (!this.value || value <= 0) {
                    showFieldError('price', 'Price must be greater than 0');
                } else if (value > 10000000) {
                    showFieldError('price', 'Price seems too high. Please verify.');
                }
            }
        });
    }
    
    // Starts from validation
    const startsFromInput = document.querySelector('input[name="starts_from"]');
    if (startsFromInput) {
        startsFromInput.addEventListener('blur', function() {
            const value = parseFloat(this.value);
            const existingError = this.closest('.SER-form-group')?.querySelector('.SER-field-error');
            if (existingError) existingError.remove();
            this.classList.remove('SER-error');
            
            const pricingType = document.querySelector('select[name="pricing_type"]').value;
            if (pricingType === 'negotiable') {
                if (!this.value || value <= 0) {
                    showFieldError('starts_from', 'Starting price must be greater than 0');
                } else if (value > 10000000) {
                    showFieldError('starts_from', 'Starting price seems too high. Please verify.');
                }
            }
        });
    }
    
    // Duration validation
    const durationInput = document.querySelector('input[name="duration_minutes"]');
    if (durationInput) {
        durationInput.addEventListener('blur', function() {
            const value = parseInt(this.value);
            const existingError = this.closest('.SER-form-group')?.querySelector('.SER-field-error');
            if (existingError) existingError.remove();
            this.classList.remove('SER-error');
            
            if (!this.value || value <= 0) {
                showFieldError('duration_minutes', 'Duration must be at least 1 minute');
            } else if (value > 1440) {
                showFieldError('duration_minutes', 'Duration cannot exceed 24 hours (1440 minutes)');
            }
        });
    }
    
    // Category validation
    const categorySelect = document.querySelector('select[name="category"]');
    if (categorySelect) {
        categorySelect.addEventListener('change', function() {
            const existingError = this.closest('.SER-form-group')?.querySelector('.SER-field-error');
            if (existingError) existingError.remove();
            this.classList.remove('SER-error');
            
            if (!this.value) {
                showFieldError('category', 'Please select a category');
            }
        });
    }
    
    // Pricing type validation
    const pricingTypeSelect = document.querySelector('select[name="pricing_type"]');
    if (pricingTypeSelect) {
        pricingTypeSelect.addEventListener('change', function() {
            const existingError = this.closest('.SER-form-group')?.querySelector('.SER-field-error');
            if (existingError) existingError.remove();
            this.classList.remove('SER-error');
            
            if (!this.value) {
                showFieldError('pricing_type', 'Please select a pricing type');
            }
        });
    }
}


// Track validation state
const validationState = {
    skuChecking: false,
    skuValid: true,
    skuErrorMessage: ''
};

// Check SKU availability via API
async function checkSkuAvailability(sku, excludeId = null) {
    console.log('Checking SKU availability for:', sku);
    validationState.skuChecking = true;
    
    try {
        const token = getAuthToken();
        let endpoint = `${API_CONFIG.BASE_URL}/check-sku/?sku=${encodeURIComponent(sku)}`;
        
        // Add exclude_id if provided (for edit operations)
        if (excludeId) {
            endpoint += `&exclude_id=${excludeId}`;
        }
        
        const response = await fetch(endpoint, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
        console.log('SKU check response:', response);
        
        if (response.ok) {
            const data = await response.json();
            console.log('SKU check data:', data);
            
            if (data.exists || data.available === false) {
                validationState.skuValid = false;
                validationState.skuErrorMessage = 'This SKU is already in use. Please choose a different one.';
                showFieldError('sku', validationState.skuErrorMessage);
            } else {
                // SKU is valid - clear any previous error
                validationState.skuValid = true;
                validationState.skuErrorMessage = '';
                const skuInput = document.querySelector('input[name="sku"]');
                if (skuInput) {
                    skuInput.classList.remove('SER-error');
                    skuInput.closest('.SER-form-group')?.classList.remove('SER-has-error');
                    const existingError = skuInput.closest('.SER-form-group')?.querySelector('.SER-field-error');
                    if (existingError) existingError.remove();
                }
            }
        } else {
            console.error('SKU check failed with status:', response.status);
            validationState.skuValid = false;
            validationState.skuErrorMessage = 'Could not verify SKU. Please try again.';
        }
    } catch (error) {
        console.error('Error checking SKU:', error);
        validationState.skuValid = false;
        validationState.skuErrorMessage = 'Network error while checking SKU';
    } finally {
        validationState.skuChecking = false;
    }
}

// Real-time validation for specific fields
function setupRealtimeValidation() {
    // SKU validation - check format and uniqueness
    const skuInput = document.querySelector('input[name="sku"]');
    let skuTimeout;
    
    if (skuInput) {
        skuInput.addEventListener('input', function() {
            const value = this.value.trim().toUpperCase();
            this.value = value;
            
            // Clear previous error for this field
            const existingError = this.closest('.SER-form-group')?.querySelector('.SER-field-error');
            if (existingError) existingError.remove();
            this.classList.remove('SER-error');
            this.closest('.SER-form-group')?.classList.remove('SER-has-error');
            
            // Reset validation state
            validationState.skuValid = true;
            validationState.skuErrorMessage = '';
            
            // Basic format validation
            if (value && !/^[A-Z0-9-_]+$/.test(value)) {
                validationState.skuValid = false;
                validationState.skuErrorMessage = 'SKU can only contain uppercase letters, numbers, hyphens and underscores';
                showFieldError('sku', validationState.skuErrorMessage);
                return;
            }
            
            // Debounce API check for duplicate SKU
            clearTimeout(skuTimeout);
            if (value.length >= 3) {
                skuTimeout = setTimeout(async () => {
                    await checkSkuAvailability(value);
                }, 800);
            }
        });
        
        // Check SKU on blur as well
        skuInput.addEventListener('blur', function() {
            const value = this.value.trim();
            if (value.length >= 3 && !validationState.skuChecking) {
                checkSkuAvailability(value);
            }
        });
    }
    
    // Name validation
    const nameInput = document.querySelector('input[name="name"]');
    if (nameInput) {
        nameInput.addEventListener('blur', function() {
            const value = this.value.trim();
            const existingError = this.closest('.SER-form-group')?.querySelector('.SER-field-error');
            if (existingError) existingError.remove();
            this.classList.remove('SER-error');
            
            if (!value) {
                showFieldError('name', 'Service name is required');
            } else if (value.length < 3) {
                showFieldError('name', 'Service name must be at least 3 characters');
            } else if (value.length > 200) {
                showFieldError('name', 'Service name must not exceed 200 characters');
            }
        });
    }
    
    // Price validation
    const priceInput = document.querySelector('input[name="price"]');
    if (priceInput) {
        priceInput.addEventListener('blur', function() {
            const value = parseFloat(this.value);
            const existingError = this.closest('.SER-form-group')?.querySelector('.SER-field-error');
            if (existingError) existingError.remove();
            this.classList.remove('SER-error');
            
            const pricingType = document.querySelector('select[name="pricing_type"]').value;
            if (pricingType && pricingType !== 'negotiable') {
                if (!this.value || value <= 0) {
                    showFieldError('price', 'Price must be greater than 0');
                } else if (value > 10000000) {
                    showFieldError('price', 'Price seems too high. Please verify.');
                }
            }
        });
    }
    
    // Starts from validation
    const startsFromInput = document.querySelector('input[name="starts_from"]');
    if (startsFromInput) {
        startsFromInput.addEventListener('blur', function() {
            const value = parseFloat(this.value);
            const existingError = this.closest('.SER-form-group')?.querySelector('.SER-field-error');
            if (existingError) existingError.remove();
            this.classList.remove('SER-error');
            
            const pricingType = document.querySelector('select[name="pricing_type"]').value;
            if (pricingType === 'negotiable') {
                if (!this.value || value <= 0) {
                    showFieldError('starts_from', 'Starting price must be greater than 0');
                } else if (value > 10000000) {
                    showFieldError('starts_from', 'Starting price seems too high. Please verify.');
                }
            }
        });
    }
    
    // Duration validation
    const durationInput = document.querySelector('input[name="duration_minutes"]');
    if (durationInput) {
        durationInput.addEventListener('blur', function() {
            const value = parseInt(this.value);
            const existingError = this.closest('.SER-form-group')?.querySelector('.SER-field-error');
            if (existingError) existingError.remove();
            this.classList.remove('SER-error');
            
            if (!this.value || value <= 0) {
                showFieldError('duration_minutes', 'Duration must be at least 1 minute');
            } else if (value > 1440) {
                showFieldError('duration_minutes', 'Duration cannot exceed 24 hours (1440 minutes)');
            }
        });
    }
    
    // Category validation
    const categorySelect = document.querySelector('select[name="category"]');
    if (categorySelect) {
        categorySelect.addEventListener('change', function() {
            const existingError = this.closest('.SER-form-group')?.querySelector('.SER-field-error');
            if (existingError) existingError.remove();
            this.classList.remove('SER-error');
            
            if (!this.value) {
                showFieldError('category', 'Please select a category');
            }
        });
    }
    
    // Pricing type validation
    const pricingTypeSelect = document.querySelector('select[name="pricing_type"]');
    if (pricingTypeSelect) {
        pricingTypeSelect.addEventListener('change', function() {
            const existingError = this.closest('.SER-form-group')?.querySelector('.SER-field-error');
            if (existingError) existingError.remove();
            this.classList.remove('SER-error');
            
            if (!this.value) {
                showFieldError('pricing_type', 'Please select a pricing type');
            }
        });
    }
}

// Enhanced validate service form
async function validateServiceForm() {
    clearFormErrors();
    let isValid = true;
    
    const name = document.querySelector('input[name="name"]');
    const sku = document.querySelector('input[name="sku"]');
    const category = document.querySelector('select[name="category"]');
    const pricingType = document.querySelector('select[name="pricing_type"]');
    const price = document.querySelector('input[name="price"]');
    const startsFrom = document.querySelector('input[name="starts_from"]');
    const duration = document.querySelector('input[name="duration_minutes"]');
    
    // Name validation
    if (!name || !name.value.trim()) {
        showFieldError('name', 'Service name is required');
        isValid = false;
    } else if (name.value.trim().length < 3) {
        showFieldError('name', 'Service name must be at least 3 characters');
        isValid = false;
    }
    
    // SKU validation - check format first
    if (!sku || !sku.value.trim()) {
        showFieldError('sku', 'SKU is required');
        isValid = false;
    } else if (!/^[A-Z0-9-_]+$/.test(sku.value.trim())) {
        showFieldError('sku', 'SKU can only contain uppercase letters, numbers, hyphens and underscores');
        isValid = false;
    } else {
        // If format is valid, check for duplicates
        if (!validationState.skuValid && validationState.skuErrorMessage) {
            showFieldError('sku', validationState.skuErrorMessage);
            isValid = false;
        } else if (validationState.skuChecking) {
            // Still checking - wait a moment
            showFieldError('sku', 'Verifying SKU availability...');
            isValid = false;
        }
    }
    
    // Category validation
    if (!category || !category.value) {
        showFieldError('category', 'Please select a category');
        isValid = false;
    }
    
    // Pricing type validation
    if (!pricingType || !pricingType.value) {
        showFieldError('pricing_type', 'Please select a pricing type');
        isValid = false;
    }
    
    // Pricing validation based on type
    if (pricingType && pricingType.value) {
        if (pricingType.value === 'negotiable') {
            if (!startsFrom || !startsFrom.value || parseFloat(startsFrom.value) <= 0) {
                showFieldError('starts_from', 'Starting price must be greater than 0 for negotiable services');
                isValid = false;
            }
        } else {
            if (!price || !price.value || parseFloat(price.value) <= 0) {
                showFieldError('price', 'Price must be greater than 0');
                isValid = false;
            }
        }
    }
    
    // Duration validation
    if (!duration || !duration.value || parseInt(duration.value) <= 0) {
        showFieldError('duration_minutes', 'Duration must be at least 1 minute');
        isValid = false;
    }
    
    return isValid;
}

async function createService(formData) {
    const saveBtn = document.getElementById('SER-saveBtn');
    
    // First validate the form including SKU check
    const isValid = await validateServiceForm();
    
    if (!isValid) {
        showNotification('Please fix all errors in the form', 'error');
        return;
    }
    
    // Wait for any pending SKU checks
    if (validationState.skuChecking) {
        showNotification('Please wait while we verify the SKU...', 'info');
        // Wait up to 2 seconds for SKU check to complete
        let attempts = 0;
        while (validationState.skuChecking && attempts < 20) {
            await new Promise(resolve => setTimeout(resolve, 100));
            attempts++;
        }
    }
    
    // Final check: ensure SKU is valid
    if (!validationState.skuValid) {
        showNotification('SKU validation failed. Please check and try again.', 'error');
        return;
    }
    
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
        
        const result = await response.json();
        console.log('Create service response:', result);
        
        if (response.ok || response.status === 201) {
            // Success
            showNotification(result.message || 'Service created successfully!', 'success');
            closeServiceModal();
            setTimeout(() => loadServices(), 500);
        } else {
            // Handle validation errors with inline field errors
            if (result.errors || result.error) {
                const hasFieldErrors = showFieldErrors(result);
                
                if (hasFieldErrors) {
                    showNotification('Please fix the errors in the form', 'error');
                } else {
                    const errorMessage = result.message || result.detail || 'Failed to create service';
                    showNotification(errorMessage, 'error');
                }
            } else {
                const errorMessage = result.message || result.detail || 'Failed to create service';
                showNotification(errorMessage, 'error');
            }
        }
    } catch (error) {
        console.error('Error creating service:', error);
        showNotification(`Network error: ${error.message}`, 'error');
    } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<i class="fas fa-save"></i> Create Service';
    }
}

// Add CSS styles for error states
function addErrorStyles() {
    if (document.getElementById('ser-error-styles')) return;
    
    const style = document.createElement('style');
    style.id = 'ser-error-styles';
    style.textContent = `
        /* Error input styles */
        .SER-form-input.SER-error,
        .SER-form-select.SER-error,
        .SER-form-textarea.SER-error {
            border-color: #f56565 !important;
            background-color: #fff5f5 !important;
            box-shadow: 0 0 0 3px rgba(245, 101, 101, 0.1) !important;
        }
        
        .SER-form-input.SER-error:focus,
        .SER-form-select.SER-error:focus,
        .SER-form-textarea.SER-error:focus {
            border-color: #f56565 !important;
            box-shadow: 0 0 0 3px rgba(245, 101, 101, 0.2) !important;
        }
        
        /* Error message styles */
        .SER-field-error {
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
        
        .SER-field-error i {
            color: #f56565;
            flex-shrink: 0;
        }
        
        /* Error form group */
        .SER-form-group.SER-has-error .SER-form-label {
            color: #c53030;
        }
        
        .SER-form-group.SER-has-error .SER-form-label.SER-required::after {
            color: #f56565;
        }
        
        /* Animation for error messages */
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
        
        /* Validation success state (optional) */
        .SER-form-input.SER-success,
        .SER-form-select.SER-success {
            border-color: #48bb78 !important;
            background-color: #f0fff4 !important;
        }
        
        /* Required field indicator */
        .SER-form-label.SER-required::after {
            content: " *";
            color: #f56565;
            font-weight: bold;
        }
    `;
    document.head.appendChild(style);
}

// Initialize enhanced validation
document.addEventListener('DOMContentLoaded', function() {
    // Add error styles
    addErrorStyles();
    
    // Setup real-time validation
    setupRealtimeValidation();
    
    // Clear errors when modal opens
    const openBtn = document.getElementById('ASer-createServiceBtn');
    if (openBtn) {
        openBtn.addEventListener('click', () => {
            setTimeout(clearFormErrors, 100);
        });
    }
    
    // Clear field error on input
    document.addEventListener('input', function(e) {
        if (e.target.matches('.SER-form-input, .SER-form-select, .SER-form-textarea')) {
            const existingError = e.target.closest('.SER-form-group')?.querySelector('.SER-field-error');
            if (existingError && e.target.value.trim()) {
                existingError.remove();
                e.target.classList.remove('SER-error');
                e.target.closest('.SER-form-group')?.classList.remove('SER-has-error');
            }
        }
    });
});