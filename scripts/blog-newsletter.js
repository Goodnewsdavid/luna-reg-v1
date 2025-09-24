// Blog Newsletter Handler - LUNA SEN Regulator
// Handles newsletter subscription functionality with privacy and marketing consent

class BlogNewsletterHandler {
    constructor() {
        this.form = null;
        this.emailInput = null;
        this.privacyConsent = null;
        this.marketingConsent = null;
        this.submitButton = null;
        this.isSubmitting = false;
        
        console.log('Blog Newsletter Handler: Initializing...');
    }

    init() {
        console.log('Blog Newsletter Handler: Starting initialization...');
        this.setupEventListeners();
        this.setupPrivacyMarketingLogic();
        console.log('Blog Newsletter Handler: Initialization complete');
    }

    setupEventListeners() {
        console.log('Blog Newsletter Handler: Setting up event listeners...');
        
        // Find form elements
        this.form = document.getElementById('newsletter-form');
        if (!this.form) {
            console.log('Blog Newsletter Handler: Newsletter form not found');
            return;
        }

        this.emailInput = document.getElementById('newsletter-email');
        this.privacyConsent = document.getElementById('privacy-consent');
        this.marketingConsent = document.getElementById('marketing-consent');
        this.submitButton = this.form.querySelector('button[type="submit"]');

        if (!this.emailInput || !this.privacyConsent) {
            console.log('Blog Newsletter Handler: Required form elements not found');
            return;
        }

        // Form submission
        this.form.addEventListener('submit', (e) => this.handleSubmit(e));
        
        // Email validation on input
        this.emailInput.addEventListener('input', () => this.validateEmail());
        this.emailInput.addEventListener('blur', () => this.validateEmail());
        
        // Privacy consent change
        this.privacyConsent.addEventListener('change', () => this.validateForm());
        
        // Marketing consent change
        if (this.marketingConsent) {
            this.marketingConsent.addEventListener('change', () => this.setupPrivacyMarketingLogic());
        }

        console.log('Blog Newsletter Handler: Event listeners setup complete');
    }

    setupPrivacyMarketingLogic() {
        console.log('Blog Newsletter Handler: Setting up privacy/marketing logic...');
        
        if (!this.privacyConsent || !this.marketingConsent) return;

        // Auto-check marketing if privacy is checked (common UX pattern)
        this.privacyConsent.addEventListener('change', () => {
            if (this.privacyConsent.checked && !this.marketingConsent.checked) {
                this.showMarketingAutoCheckMessage();
            } else if (!this.privacyConsent.checked) {
                this.removeMarketingAutoCheckMessage();
            }
        });

        // Show hint for marketing consent
        this.marketingConsent.addEventListener('focus', () => {
            if (!this.marketingConsent.checked) {
                this.showMarketingHint();
            }
        });

        this.marketingConsent.addEventListener('change', () => {
            this.removeMarketingMessages();
        });
    }

    showMarketingAutoCheckMessage() {
        this.removeMarketingMessages();
        
        const message = document.createElement('div');
        message.className = 'marketing-auto-check-message';
        message.innerHTML = `
            <small style="color: #7ad7f0; font-size: 0.85em;">
                💡 Tip: You can also opt-in to receive regulatory updates and offers
            </small>
        `;
        
        this.marketingConsent.parentNode.appendChild(message);
        
        setTimeout(() => {
            this.removeMarketingAutoCheckMessage();
        }, 5000);
    }

    removeMarketingAutoCheckMessage() {
        const message = this.form.querySelector('.marketing-auto-check-message');
        if (message) {
            message.remove();
        }
    }

    showMarketingHint() {
        this.removeMarketingMessages();
        
        const hint = document.createElement('div');
        hint.className = 'marketing-hint';
        hint.innerHTML = `
            <small style="color: #ff69b4; font-size: 0.85em;">
                ✨ Stay updated with exclusive regulatory insights and early access to new services
            </small>
        `;
        
        this.marketingConsent.parentNode.appendChild(hint);
    }

    removeMarketingHint() {
        const hint = this.form.querySelector('.marketing-hint');
        if (hint) {
            hint.remove();
        }
    }

    removeMarketingMessages() {
        this.removeMarketingAutoCheckMessage();
        this.removeMarketingHint();
    }

    validateEmail() {
        console.log('Blog Newsletter Handler: Validating email...');
        
        const email = this.emailInput.value.trim();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        
        this.removeEmailError();
        
        if (email && !emailRegex.test(email)) {
            this.showEmailError('Please enter a valid email address');
            return false;
        }
        
        return true;
    }

    showEmailError(message) {
        this.removeEmailError();
        
        const error = document.createElement('div');
        error.className = 'email-error';
        error.style.color = '#ff6b6b';
        error.style.fontSize = '0.85em';
        error.style.marginTop = '5px';
        error.textContent = message;
        
        this.emailInput.parentNode.appendChild(error);
    }

    removeEmailError() {
        const error = this.form.querySelector('.email-error');
        if (error) {
            error.remove();
        }
    }

    async handleSubmit(e) {
        e.preventDefault();
        console.log('Blog Newsletter Handler: Handling form submission...');
        
        if (this.isSubmitting) {
            console.log('Blog Newsletter Handler: Form already submitting, ignoring');
            return;
        }

        if (!this.validateForm()) {
            console.log('Blog Newsletter Handler: Form validation failed');
            return;
        }

        this.setLoadingState(true);
        
        try {
            const formData = this.collectFormData();
            console.log('Blog Newsletter Handler: Collected form data:', formData);
            
            await this.subscribeToNewsletter(formData);
            this.showSuccessMessage();
            this.resetForm();
            
        } catch (error) {
            console.error('Blog Newsletter Handler: Subscription error:', error);
            this.showErrorMessage('Subscription failed. Please try again later.');
        } finally {
            this.setLoadingState(false);
        }
    }

    validateForm() {
        console.log('Blog Newsletter Handler: Validating form...');
        
        const email = this.emailInput.value.trim();
        const privacyChecked = this.privacyConsent.checked;
        
        this.removeEmailError();
        this.removePrivacyError();
        
        let isValid = true;
        
        // Email validation
        if (!email) {
            this.showEmailError('Email address is required');
            isValid = false;
        } else if (!this.validateEmail()) {
            isValid = false;
        }
        
        // Privacy consent validation
        if (!privacyChecked) {
            this.showPrivacyError('You must accept the Privacy Policy and Terms of Service');
            isValid = false;
        }
        
        return isValid;
    }

    showPrivacyError(message) {
        this.removePrivacyError();
        
        const error = document.createElement('div');
        error.className = 'privacy-error';
        error.style.color = '#ff6b6b';
        error.style.fontSize = '0.85em';
        error.style.marginTop = '5px';
        error.textContent = message;
        
        this.privacyConsent.parentNode.appendChild(error);
    }

    removePrivacyError() {
        const error = this.form.querySelector('.privacy-error');
        if (error) {
            error.remove();
        }
    }

    collectFormData() {
        return {
            email: this.emailInput.value.trim(),
            privacyConsent: this.privacyConsent.checked,
            marketingConsent: this.marketingConsent ? this.marketingConsent.checked : false,
            timestamp: new Date().toISOString(),
            source: 'blog-newsletter'
        };
    }

    async subscribeToNewsletter(data) {
        console.log('Blog Newsletter Handler: Subscribing to newsletter...');
        
        // Simulate API call - replace with actual endpoint
        return new Promise((resolve, reject) => {
            setTimeout(() => {
                // Simulate success/failure
                if (Math.random() > 0.1) { // 90% success rate for demo
                    console.log('Blog Newsletter Handler: Newsletter subscription successful');
                    resolve({ success: true, message: 'Successfully subscribed to newsletter' });
                } else {
                    reject(new Error('Subscription service temporarily unavailable'));
                }
            }, 1000);
        });
    }

    showSuccessMessage() {
        console.log('Blog Newsletter Handler: Showing success message');
        
        this.removeMessages();
        
        const success = document.createElement('div');
        success.className = 'newsletter-success';
        success.style.cssText = `
            background: linear-gradient(135deg, #ff69b4, #7ad7f0);
            color: white;
            padding: 15px;
            border-radius: 8px;
            margin-top: 15px;
            text-align: center;
            font-weight: 500;
        `;
        success.innerHTML = `
            <div style="display: flex; align-items: center; justify-content: center; gap: 8px;">
                <svg width="20" height="20" fill="currentColor" viewBox="0 0 20 20">
                    <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"/>
                </svg>
                <span>Successfully subscribed to LUNA SEN Regulator newsletter!</span>
            </div>
        `;
        
        this.form.appendChild(success);
        
        setTimeout(() => {
            this.removeMessages();
        }, 5000);
    }

    showErrorMessage(message) {
        console.log('Blog Newsletter Handler: Showing error message:', message);
        
        this.removeMessages();
        
        const error = document.createElement('div');
        error.className = 'newsletter-error';
        error.style.cssText = `
            background: #ff6b6b;
            color: white;
            padding: 15px;
            border-radius: 8px;
            margin-top: 15px;
            text-align: center;
            font-weight: 500;
        `;
        error.innerHTML = `
            <div style="display: flex; align-items: center; justify-content: center; gap: 8px;">
                <svg width="20" height="20" fill="currentColor" viewBox="0 0 20 20">
                    <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
                </svg>
                <span>${message}</span>
            </div>
        `;
        
        this.form.appendChild(error);
        
        setTimeout(() => {
            this.removeMessages();
        }, 5000);
    }

    removeMessages() {
        const success = this.form.querySelector('.newsletter-success');
        const error = this.form.querySelector('.newsletter-error');
        
        if (success) success.remove();
        if (error) error.remove();
    }

    setLoadingState(loading) {
        console.log('Blog Newsletter Handler: Setting loading state:', loading);
        
        this.isSubmitting = loading;
        
        if (this.submitButton) {
            if (loading) {
                this.submitButton.disabled = true;
                this.submitButton.innerHTML = `
                    <svg width="16" height="16" fill="currentColor" viewBox="0 0 20 20" style="animation: spin 1s linear infinite;">
                        <path fill-rule="evenodd" d="M4 2a1 1 0 011 1v2.101a7.002 7.002 0 0111.601 2.566 1 1 0 11-1.885.666A5.002 5.002 0 005.999 7H9a1 1 0 010 2H4a1 1 0 01-1-1V3a1 1 0 011-1zm.008 9.057a1 1 0 011.276.61A5.002 5.002 0 0014.001 13H11a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0v-2.101a7.002 7.002 0 01-11.601-2.566 1 1 0 01.61-1.276z" clip-rule="evenodd"/>
                    </svg>
                    Subscribing...
                `;
            } else {
                this.submitButton.disabled = false;
                this.submitButton.innerHTML = 'Subscribe';
            }
        }
    }

    resetForm() {
        console.log('Blog Newsletter Handler: Resetting form');
        
        this.form.reset();
        this.removeMessages();
        this.removeEmailError();
        this.removePrivacyError();
        this.removeMarketingMessages();
    }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    console.log('Blog Newsletter Handler: DOM loaded, initializing...');
    new BlogNewsletterHandler().init();
});

// Also initialize on window load as backup
window.addEventListener('load', () => {
    console.log('Blog Newsletter Handler: Window loaded, checking for initialization...');
    if (!document.querySelector('.newsletter-form')) {
        console.log('Blog Newsletter Handler: Newsletter form not found on window load');
    }
});

console.log('Blog Newsletter Handler: Script loaded successfully');
