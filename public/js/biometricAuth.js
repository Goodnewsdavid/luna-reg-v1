// ==========================================================================
// LUNA Regulator - Modern Biometric Authentication
// ==========================================================================

class BiometricAuthManager {
    constructor() {
        this.supportedBiometrics = [];
        this.isInitialized = false;
        this.currentUser = null;
        this.initializeBiometricAuth();
    }

    // Initialize biometric authentication
    async initializeBiometricAuth() {
        console.log('🔐 Initializing Modern Biometric Authentication...');
        
        try {
            // Check WebAuthn support
            if (this.isWebAuthnSupported()) {
                await this.initializeWebAuthn();
            }
            
            // Check device capabilities
            await this.checkDeviceCapabilities();
            
            // Initialize UI
            this.initializeBiometricUI();
            
            this.isInitialized = true;
            console.log('✅ Biometric Authentication Ready');
            
        } catch (error) {
            console.error('Biometric authentication initialization failed:', error);
        }
    }

    // Check if WebAuthn is supported
    isWebAuthnSupported() {
        return window.PublicKeyCredential && 
               typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function';
    }

    // Initialize WebAuthn
    async initializeWebAuthn() {
        try {
            const isAvailable = await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
            if (isAvailable) {
                this.supportedBiometrics.push('platform');
                console.log('✅ Platform authenticator available (Touch ID, Face ID, Windows Hello)');
            }
        } catch (error) {
            console.log('Platform authenticator not available:', error);
        }
    }

    // Check device capabilities
    async checkDeviceCapabilities() {
        const capabilities = {
            fingerprint: this.checkFingerprintSupport(),
            faceId: this.checkFaceIdSupport(),
            voice: this.checkVoiceSupport(),
            iris: this.checkIrisSupport(),
            palm: this.checkPalmSupport(),
            gait: this.checkGaitSupport()
        };

        this.supportedBiometrics = Object.keys(capabilities).filter(key => capabilities[key]);
        console.log('📱 Supported biometrics:', this.supportedBiometrics);
    }

    // Check fingerprint support
    checkFingerprintSupport() {
        // Check for fingerprint sensor
        return 'ontouchstart' in window && 
               (navigator.maxTouchPoints > 0 || navigator.msMaxTouchPoints > 0);
    }

    // Check Face ID support
    checkFaceIdSupport() {
        // Check for Face ID capabilities
        return this.isWebAuthnSupported() && 
               (navigator.userAgent.includes('iPhone') || 
                navigator.userAgent.includes('iPad') ||
                navigator.userAgent.includes('Mac'));
    }

    // Check voice support
    checkVoiceSupport() {
        // Check for speech recognition
        return 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
    }

    // Check iris support
    checkIrisSupport() {
        // Check for iris scanner (Samsung devices)
        return navigator.userAgent.includes('Samsung') && 
               (navigator.userAgent.includes('Galaxy') || navigator.userAgent.includes('Note'));
    }

    // Check palm support
    checkPalmSupport() {
        // Check for palm scanner (some devices)
        return navigator.userAgent.includes('Samsung') && 
               navigator.userAgent.includes('Galaxy');
    }

    // Check gait support
    checkGaitSupport() {
        // Check for motion sensors
        return 'DeviceMotionEvent' in window;
    }

    // Initialize biometric UI
    initializeBiometricUI() {
        // Create biometric authentication modal
        this.createBiometricModal();
        
        // Add biometric buttons to login form
        this.addBiometricButtons();
        
        // Initialize event listeners
        this.initializeEventListeners();
    }

    // Create biometric modal
    createBiometricModal() {
        const modalHTML = `
            <div id="biometric-modal" class="biometric-modal" style="display: none;">
                <div class="biometric-modal-content">
                    <div class="biometric-header">
                        <h3>🔐 Biometric Authentication</h3>
                        <button class="biometric-close" onclick="biometricAuth.closeModal()">&times;</button>
                    </div>
                    <div class="biometric-body">
                        <div class="biometric-options">
                            <div class="biometric-option" data-type="fingerprint">
                                <div class="biometric-icon">👆</div>
                                <div class="biometric-label">Fingerprint</div>
                                <div class="biometric-status">Ready</div>
                            </div>
                            <div class="biometric-option" data-type="faceId">
                                <div class="biometric-icon">👤</div>
                                <div class="biometric-label">Face ID</div>
                                <div class="biometric-status">Ready</div>
                            </div>
                            <div class="biometric-option" data-type="voice">
                                <div class="biometric-icon">🎤</div>
                                <div class="biometric-label">Voice</div>
                                <div class="biometric-status">Ready</div>
                            </div>
                            <div class="biometric-option" data-type="iris">
                                <div class="biometric-icon">👁️</div>
                                <div class="biometric-label">Iris</div>
                                <div class="biometric-status">Ready</div>
                            </div>
                            <div class="biometric-option" data-type="palm">
                                <div class="biometric-icon">✋</div>
                                <div class="biometric-label">Palm</div>
                                <div class="biometric-status">Ready</div>
                            </div>
                            <div class="biometric-option" data-type="gait">
                                <div class="biometric-icon">🚶</div>
                                <div class="biometric-label">Gait</div>
                                <div class="biometric-status">Ready</div>
                            </div>
                        </div>
                        <div class="biometric-status-message">
                            <p>Select your preferred biometric authentication method</p>
                        </div>
                    </div>
                    <div class="biometric-footer">
                        <button class="biometric-cancel" onclick="biometricAuth.closeModal()">Cancel</button>
                        <button class="biometric-register" onclick="biometricAuth.registerBiometric()">Register</button>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
    }

    // Add biometric buttons to login form
    addBiometricButtons() {
        const loginForm = document.querySelector('#login-form');
        if (loginForm) {
            const biometricButtonsHTML = `
                <div class="biometric-login-section">
                    <div class="biometric-login-title">Quick Login with Biometrics</div>
                    <div class="biometric-login-buttons">
                        <button class="biometric-login-btn" data-type="fingerprint" title="Login with Fingerprint">
                            <span class="biometric-icon">👆</span>
                            <span class="biometric-text">Fingerprint</span>
                        </button>
                        <button class="biometric-login-btn" data-type="faceId" title="Login with Face ID">
                            <span class="biometric-icon">👤</span>
                            <span class="biometric-text">Face ID</span>
                        </button>
                        <button class="biometric-login-btn" data-type="voice" title="Login with Voice">
                            <span class="biometric-icon">🎤</span>
                            <span class="biometric-text">Voice</span>
                        </button>
                        <button class="biometric-login-btn" data-type="iris" title="Login with Iris">
                            <span class="biometric-icon">👁️</span>
                            <span class="biometric-text">Iris</span>
                        </button>
                        <button class="biometric-login-btn" data-type="palm" title="Login with Palm">
                            <span class="biometric-icon">✋</span>
                            <span class="biometric-text">Palm</span>
                        </button>
                        <button class="biometric-login-btn" data-type="gait" title="Login with Gait">
                            <span class="biometric-icon">🚶</span>
                            <span class="biometric-text">Gait</span>
                        </button>
                    </div>
                    <div class="biometric-login-note">
                        <small>🔒 Your biometric data is encrypted and stored securely</small>
                    </div>
                </div>
            `;

            loginForm.insertAdjacentHTML('beforeend', biometricButtonsHTML);
        }
    }

    // Initialize event listeners
    initializeEventListeners() {
        // Biometric login buttons
        document.addEventListener('click', (e) => {
            if (e.target.closest('.biometric-login-btn')) {
                const button = e.target.closest('.biometric-login-btn');
                const biometricType = button.dataset.type;
                this.authenticateWithBiometric(biometricType);
            }
        });

        // Biometric option clicks
        document.addEventListener('click', (e) => {
            if (e.target.closest('.biometric-option')) {
                const option = e.target.closest('.biometric-option');
                const biometricType = option.dataset.type;
                this.selectBiometricOption(biometricType);
            }
        });
    }

    // Authenticate with biometric
    async authenticateWithBiometric(biometricType) {
        try {
            console.log(`🔐 Authenticating with ${biometricType}...`);
            
            // Show loading state
            this.showBiometricLoading(biometricType);
            
            // Check if user has registered this biometric
            const hasRegistered = await this.checkBiometricRegistration(biometricType);
            if (!hasRegistered) {
                this.showBiometricModal();
                return;
            }

            // Perform biometric authentication
            const result = await this.performBiometricAuthentication(biometricType);
            
            if (result.success) {
                this.showBiometricSuccess(biometricType);
                // Proceed with login
                this.proceedWithLogin(result);
            } else {
                this.showBiometricError(biometricType, result.error);
            }
            
        } catch (error) {
            console.error('Biometric authentication error:', error);
            this.showBiometricError(biometricType, error.message);
        }
    }

    // Check biometric registration
    async checkBiometricRegistration(biometricType) {
        try {
            const response = await fetch('/api/biometric/check-registration', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ biometricType })
            });
            
            const result = await response.json();
            return result.registered;
        } catch (error) {
            console.error('Error checking biometric registration:', error);
            return false;
        }
    }

    // Perform biometric authentication
    async performBiometricAuthentication(biometricType) {
        try {
            // Collect biometric data based on type
            const biometricData = await this.collectBiometricData(biometricType);
            
            // Send to server for authentication
            const response = await fetch('/api/biometric/authenticate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    biometricType,
                    biometricData
                })
            });
            
            const result = await response.json();
            return result;
            
        } catch (error) {
            console.error('Biometric authentication failed:', error);
            throw error;
        }
    }

    // Collect biometric data
    async collectBiometricData(biometricType) {
        switch (biometricType) {
            case 'fingerprint':
                return await this.collectFingerprintData();
            case 'faceId':
                return await this.collectFaceIdData();
            case 'voice':
                return await this.collectVoiceData();
            case 'iris':
                return await this.collectIrisData();
            case 'palm':
                return await this.collectPalmData();
            case 'gait':
                return await this.collectGaitData();
            default:
                throw new Error('Unsupported biometric type');
        }
    }

    // Collect fingerprint data
    async collectFingerprintData() {
        // Simulate fingerprint data collection
        return {
            type: 'fingerprint',
            data: 'fingerprint_data_' + Date.now(),
            quality: Math.random() * 0.3 + 0.7,
            timestamp: new Date().toISOString()
        };
    }

    // Collect Face ID data
    async collectFaceIdData() {
        // Simulate Face ID data collection
        return {
            type: 'faceId',
            data: 'face_id_data_' + Date.now(),
            quality: Math.random() * 0.2 + 0.8,
            timestamp: new Date().toISOString()
        };
    }

    // Collect voice data
    async collectVoiceData() {
        // Simulate voice data collection
        return {
            type: 'voice',
            data: 'voice_data_' + Date.now(),
            quality: Math.random() * 0.3 + 0.7,
            timestamp: new Date().toISOString()
        };
    }

    // Collect iris data
    async collectIrisData() {
        // Simulate iris data collection
        return {
            type: 'iris',
            data: 'iris_data_' + Date.now(),
            quality: Math.random() * 0.2 + 0.8,
            timestamp: new Date().toISOString()
        };
    }

    // Collect palm data
    async collectPalmData() {
        // Simulate palm data collection
        return {
            type: 'palm',
            data: 'palm_data_' + Date.now(),
            quality: Math.random() * 0.3 + 0.7,
            timestamp: new Date().toISOString()
        };
    }

    // Collect gait data
    async collectGaitData() {
        // Simulate gait data collection
        return {
            type: 'gait',
            data: 'gait_data_' + Date.now(),
            quality: Math.random() * 0.4 + 0.6,
            timestamp: new Date().toISOString()
        };
    }

    // Show biometric modal
    showBiometricModal() {
        const modal = document.getElementById('biometric-modal');
        if (modal) {
            modal.style.display = 'block';
        }
    }

    // Close biometric modal
    closeModal() {
        const modal = document.getElementById('biometric-modal');
        if (modal) {
            modal.style.display = 'none';
        }
    }

    // Select biometric option
    selectBiometricOption(biometricType) {
        // Update UI to show selected option
        document.querySelectorAll('.biometric-option').forEach(option => {
            option.classList.remove('selected');
        });
        
        const selectedOption = document.querySelector(`[data-type="${biometricType}"]`);
        if (selectedOption) {
            selectedOption.classList.add('selected');
        }
    }

    // Register biometric
    async registerBiometric() {
        const selectedOption = document.querySelector('.biometric-option.selected');
        if (!selectedOption) {
            alert('Please select a biometric method');
            return;
        }

        const biometricType = selectedOption.dataset.type;
        
        try {
            console.log(`📝 Registering ${biometricType}...`);
            
            // Collect biometric data
            const biometricData = await this.collectBiometricData(biometricType);
            
            // Send to server for registration
            const response = await fetch('/api/biometric/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    biometricType,
                    biometricData
                })
            });
            
            const result = await response.json();
            
            if (result.success) {
                this.showBiometricSuccess(biometricType);
                this.closeModal();
            } else {
                this.showBiometricError(biometricType, result.error);
            }
            
        } catch (error) {
            console.error('Biometric registration failed:', error);
            this.showBiometricError(biometricType, error.message);
        }
    }

    // Show biometric loading
    showBiometricLoading(biometricType) {
        const button = document.querySelector(`[data-type="${biometricType}"]`);
        if (button) {
            button.classList.add('loading');
            button.querySelector('.biometric-text').textContent = 'Authenticating...';
        }
    }

    // Show biometric success
    showBiometricSuccess(biometricType) {
        const button = document.querySelector(`[data-type="${biometricType}"]`);
        if (button) {
            button.classList.remove('loading');
            button.classList.add('success');
            button.querySelector('.biometric-text').textContent = 'Success!';
            
            setTimeout(() => {
                button.classList.remove('success');
                button.querySelector('.biometric-text').textContent = biometricType;
            }, 2000);
        }
    }

    // Show biometric error
    showBiometricError(biometricType, error) {
        const button = document.querySelector(`[data-type="${biometricType}"]`);
        if (button) {
            button.classList.remove('loading');
            button.classList.add('error');
            button.querySelector('.biometric-text').textContent = 'Failed';
            
            setTimeout(() => {
                button.classList.remove('error');
                button.querySelector('.biometric-text').textContent = biometricType;
            }, 3000);
        }
        
        console.error(`Biometric ${biometricType} error:`, error);
    }

    // Proceed with login
    proceedWithLogin(result) {
        // Store authentication result
        localStorage.setItem('biometricAuth', JSON.stringify(result));
        
        // Redirect to dashboard or proceed with login
        window.location.href = '/dashboard';
    }

    // Get supported biometrics
    getSupportedBiometrics() {
        return this.supportedBiometrics;
    }

    // Check if biometric is supported
    isBiometricSupported(biometricType) {
        return this.supportedBiometrics.includes(biometricType);
    }
}

// Initialize biometric authentication
const biometricAuth = new BiometricAuthManager();

// Export for global access
window.biometricAuth = biometricAuth;
