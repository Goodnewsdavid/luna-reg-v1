// Centre Registration Form Interactive Features
document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('registration-form');
    const inputs = form.querySelectorAll('.form-input, .form-select, .form-textarea');
    const submitButton = document.getElementById('submit-button');
    const progressBar = document.getElementById('progress-bar');
    
    // Form validation rules
    const validationRules = {
        'centre-name': {
            required: true,
            minLength: 2,
            pattern: /^[a-zA-Z0-9\s\-&.,()]+$/,
            message: 'Please enter a valid centre name (2+ characters)'
        },
        'centre-type': {
            required: true,
            message: 'Please select a centre type'
        },
        'address': {
            required: true,
            minLength: 10,
            message: 'Please enter a complete address (10+ characters)'
        },
        'contact-person': {
            required: true,
            minLength: 2,
            pattern: /^[a-zA-Z\s]+$/,
            message: 'Please enter a valid contact person name'
        },
        'email': {
            required: true,
            pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
            message: 'Please enter a valid email address'
        },
        'phone': {
            pattern: /^[\+]?[0-9\s\-\(\)]{10,}$/,
            message: 'Please enter a valid phone number'
        },
        'qualifications': {
            maxLength: 500,
            message: 'Qualifications description must be less than 500 characters'
        }
    };
    
    // Initialize form
    initializeForm();
    
    function initializeForm() {
        // Add event listeners
        inputs.forEach(input => {
            input.addEventListener('blur', validateField);
            input.addEventListener('input', clearError);
            input.addEventListener('focus', addFocusEffect);
        });
        
        form.addEventListener('submit', handleSubmit);
        
        // Update progress on input
        inputs.forEach(input => {
            input.addEventListener('input', updateProgress);
        });
        
        // Initialize progress
        updateProgress();
    }
    
    function validateField(event) {
        const field = event.target;
        const fieldName = field.name;
        const rules = validationRules[fieldName];
        
        if (!rules) return true;
        
        const value = field.value.trim();
        let isValid = true;
        let errorMessage = '';
        
        // Required validation
        if (rules.required && !value) {
            isValid = false;
            errorMessage = rules.message || 'This field is required';
        }
        
        // Min length validation
        if (isValid && rules.minLength && value.length < rules.minLength) {
            isValid = false;
            errorMessage = rules.message || `Minimum ${rules.minLength} characters required`;
        }
        
        // Max length validation
        if (isValid && rules.maxLength && value.length > rules.maxLength) {
            isValid = false;
            errorMessage = rules.message || `Maximum ${rules.maxLength} characters allowed`;
        }
        
        // Pattern validation
        if (isValid && rules.pattern && value && !rules.pattern.test(value)) {
            isValid = false;
            errorMessage = rules.message || 'Please enter a valid format';
        }
        
        // Update field appearance
        updateFieldValidation(field, isValid, errorMessage);
        
        return isValid;
    }
    
    function updateFieldValidation(field, isValid, errorMessage) {
        const fieldGroup = field.closest('.form-group');
        const errorElement = fieldGroup.querySelector('.error-message');
        
        // Remove existing classes
        field.classList.remove('error', 'success');
        
        if (isValid) {
            if (field.value.trim()) {
                field.classList.add('success');
            }
        } else {
            field.classList.add('error');
            
            // Show error message
            if (errorElement) {
                errorElement.textContent = errorMessage;
            } else {
                const errorDiv = document.createElement('div');
                errorDiv.className = 'error-message';
                errorDiv.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                    </svg>
                    ${errorMessage}
                `;
                fieldGroup.appendChild(errorDiv);
            }
        }
    }
    
    function clearError(event) {
        const field = event.target;
        const fieldGroup = field.closest('.form-group');
        const errorElement = fieldGroup.querySelector('.error-message');
        
        if (errorElement) {
            errorElement.remove();
        }
        
        field.classList.remove('error');
    }
    
    function addFocusEffect(event) {
        const field = event.target;
        field.parentElement.classList.add('focused');
    }
    
    function updateProgress() {
        const totalFields = inputs.length;
        let filledFields = 0;
        
        inputs.forEach(input => {
            if (input.value.trim() && !input.classList.contains('error')) {
                filledFields++;
            }
        });
        
        const progress = (filledFields / totalFields) * 100;
        progressBar.style.width = `${progress}%`;
        
        // Update submit button state
        const allValid = Array.from(inputs).every(input => {
            const fieldName = input.name;
            const rules = validationRules[fieldName];
            if (!rules) return true;
            
            if (rules.required && !input.value.trim()) return false;
            if (input.classList.contains('error')) return false;
            
            return true;
        });
        
        submitButton.disabled = !allValid;
    }
    
    async function handleSubmit(event) {
        event.preventDefault();
        
        // Basic validation - just check if required fields are filled
        let isFormValid = true;
        const requiredFields = ['centre-name', 'centre-type', 'address', 'contact-person', 'email'];
        
        requiredFields.forEach(fieldName => {
            const field = form.querySelector(`[name="${fieldName}"]`);
            if (!field || !field.value.trim()) {
                isFormValid = false;
            }
        });
        
        if (!isFormValid) {
            showNotification('Please fill in all required fields', 'error');
            return;
        }
        
        // Show loading state
        submitButton.classList.add('loading');
        submitButton.disabled = true;
        
        try {
            // Simulate API call
            await simulateSubmission();
            
            // Success
            showNotification('Registration submitted successfully!', 'success');
            form.reset();
            updateProgress();
            
            // Reset button
            submitButton.classList.remove('loading');
            submitButton.disabled = false;
            
        } catch (error) {
            // Error
            showNotification('Failed to submit registration. Please try again.', 'error');
            submitButton.classList.remove('loading');
            submitButton.disabled = false;
        }
    }
    
    function simulateSubmission() {
        return new Promise((resolve, reject) => {
            setTimeout(() => {
                // Simulate 90% success rate
                if (Math.random() > 0.1) {
                    resolve();
                } else {
                    reject(new Error('Simulated error'));
                }
            }, 2000);
        });
    }
    
    function showNotification(message, type) {
        // Remove existing notifications
        const existingNotification = document.querySelector('.notification');
        if (existingNotification) {
            existingNotification.remove();
        }
        
        // Create notification
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div class="notification-content">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                    ${type === 'success' ? 
                        '<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>' :
                        '<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>'
                    }
                </svg>
                <span>${message}</span>
            </div>
        `;
        
        // Add styles
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'success' ? '#10b981' : '#ef4444'};
            color: white;
            padding: 1rem 1.5rem;
            border-radius: 12px;
            box-shadow: 0 10px 25px rgba(0, 0, 0, 0.2);
            z-index: 1000;
            animation: slideInRight 0.3s ease-out;
            max-width: 400px;
        `;
        
        document.body.appendChild(notification);
        
        // Auto remove after 5 seconds
        setTimeout(() => {
            notification.style.animation = 'slideOutRight 0.3s ease-out';
            setTimeout(() => notification.remove(), 300);
        }, 5000);
    }
    
    // Add CSS for animations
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
        .notification-content {
            display: flex;
            align-items: center;
            gap: 0.75rem;
        }
        .form-group.focused .form-label {
            color: #ff69b4;
        }
    `;
    document.head.appendChild(style);
});
