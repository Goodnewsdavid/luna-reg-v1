// Certificate Verification JavaScript

document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('verification-form-element');
    const verifyButton = document.getElementById('verify-button');
    const certificateNumberInput = document.getElementById('certificate-number');
    const centreNameInput = document.getElementById('centre-name');
    const resultsContainer = document.getElementById('results-container');

    // Form submission handler
    form.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const certificateNumber = certificateNumberInput.value.trim();
        const centreName = centreNameInput.value.trim();
        
        // Validate certificate number
        if (!certificateNumber) {
            showError(certificateNumberInput, 'Certificate number is required');
            return;
        }
        
        // Clear any previous errors
        clearErrors();
        
        // Show loading state
        showLoading();
        
        // Simulate API call (replace with actual API call)
        setTimeout(() => {
            hideLoading();
            verifyCertificate(certificateNumber, centreName);
        }, 2000);
    });

    // Input validation
    certificateNumberInput.addEventListener('input', function() {
        clearFieldError(this);
    });

    centreNameInput.addEventListener('input', function() {
        clearFieldError(this);
    });

    // Show loading state
    function showLoading() {
        verifyButton.classList.add('loading');
        verifyButton.textContent = 'Verifying...';
        verifyButton.disabled = true;
    }

    // Hide loading state
    function hideLoading() {
        verifyButton.classList.remove('loading');
        verifyButton.textContent = 'Verify Certificate';
        verifyButton.disabled = false;
    }

    // Show error for specific field
    function showError(input, message) {
        input.classList.add('error');
        
        // Remove existing error message
        const existingError = input.parentNode.querySelector('.form-error');
        if (existingError) {
            existingError.remove();
        }
        
        // Add new error message
        const errorDiv = document.createElement('div');
        errorDiv.className = 'form-error';
        errorDiv.textContent = message;
        input.parentNode.appendChild(errorDiv);
    }

    // Clear field error
    function clearFieldError(input) {
        input.classList.remove('error');
        const errorDiv = input.parentNode.querySelector('.form-error');
        if (errorDiv) {
            errorDiv.remove();
        }
    }

    // Clear all errors
    function clearErrors() {
        const errorInputs = document.querySelectorAll('.form-input.error');
        errorInputs.forEach(input => {
            input.classList.remove('error');
        });
        
        const errorMessages = document.querySelectorAll('.form-error');
        errorMessages.forEach(message => {
            message.remove();
        });
    }

    // Verify certificate (simulate API call)
    function verifyCertificate(certificateNumber, centreName) {
        // This is a simulation - replace with actual API call
        const isValid = Math.random() > 0.3; // 70% success rate for demo
        
        if (isValid) {
            showSuccessResult(certificateNumber, centreName);
        } else {
            showErrorResult(certificateNumber);
        }
    }

    // Show success result
    function showSuccessResult(certificateNumber, centreName) {
        const resultHTML = `
            <div class="service-card-luna">
                <div class="service-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                </div>
                <h4 class="card-title">Certificate Verified Successfully</h4>
                <p class="card-description">
                    Certificate number <strong>${certificateNumber}</strong> has been verified and is authentic.
                    ${centreName ? `<br><br>Centre: <strong>${centreName}</strong>` : ''}
                </p>
                <div class="certificate-details">
                    <h5>Certificate Details:</h5>
                    <ul>
                        <li><strong>Certificate Number:</strong> ${certificateNumber}</li>
                        <li><strong>Status:</strong> Valid and Authentic</li>
                        <li><strong>Issued Date:</strong> ${new Date().toLocaleDateString()}</li>
                        <li><strong>Verification Date:</strong> ${new Date().toLocaleDateString()}</li>
                        ${centreName ? `<li><strong>Centre:</strong> ${centreName}</li>` : ''}
                    </ul>
                </div>
            </div>
        `;
        
        resultsContainer.innerHTML = resultHTML;
        scrollToResults();
    }

    // Show error result
    function showErrorResult(certificateNumber) {
        const resultHTML = `
            <div class="service-card-luna">
                <div class="service-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                </div>
                <h4 class="card-title">Certificate Not Found</h4>
                <p class="card-description">
                    Certificate number <strong>${certificateNumber}</strong> could not be verified. 
                    Please check the certificate number and try again, or contact support if you believe this is an error.
                </p>
                <div class="help-text">
                    <h5>Need Help?</h5>
                    <p>If you're having trouble verifying your certificate, please:</p>
                    <ul>
                        <li>Double-check the certificate number</li>
                        <li>Ensure the certificate was issued by a LUNA-approved centre</li>
                        <li>Contact our support team for assistance</li>
                    </ul>
                </div>
            </div>
        `;
        
        resultsContainer.innerHTML = resultHTML;
        scrollToResults();
    }

    // Scroll to results section
    function scrollToResults() {
        const resultsSection = document.getElementById('verification-results');
        resultsSection.scrollIntoView({ 
            behavior: 'smooth',
            block: 'start'
        });
    }

    // Add some CSS for the certificate details
    const style = document.createElement('style');
    style.textContent = `
        .certificate-details {
            margin-top: 1.5rem;
            padding: 1.5rem;
            background: linear-gradient(145deg, #f8fafc 0%, #ffffff 100%);
            border-radius: 12px;
            border: 1px solid #e2e8f0;
        }
        
        .certificate-details h5 {
            color: #1e293b;
            font-weight: 600;
            margin-bottom: 1rem;
            font-size: 1.1rem;
        }
        
        .certificate-details ul {
            list-style: none;
            padding: 0;
            margin: 0;
        }
        
        .certificate-details li {
            padding: 0.5rem 0;
            border-bottom: 1px solid #f1f5f9;
            color: #64748b;
        }
        
        .certificate-details li:last-child {
            border-bottom: none;
        }
        
        .help-text {
            margin-top: 1.5rem;
            padding: 1.5rem;
            background: linear-gradient(145deg, #fef2f2 0%, #ffffff 100%);
            border-radius: 12px;
            border: 1px solid #fecaca;
        }
        
        .help-text h5 {
            color: #dc2626;
            font-weight: 600;
            margin-bottom: 1rem;
            font-size: 1.1rem;
        }
        
        .help-text ul {
            list-style: none;
            padding: 0;
            margin: 0;
        }
        
        .help-text li {
            padding: 0.5rem 0;
            color: #64748b;
            position: relative;
            padding-left: 1.5rem;
        }
        
        .help-text li::before {
            content: '•';
            color: #dc2626;
            position: absolute;
            left: 0;
            font-weight: bold;
        }
    `;
    document.head.appendChild(style);
});