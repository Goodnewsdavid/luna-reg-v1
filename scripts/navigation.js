// ==========================================================================
// LUNA Regulator - Navigation JavaScript
// ==========================================================================

class NavigationManager {
    constructor() {
        this.mobileMenuBtn = document.getElementById('mobile-menu-btn');
        this.nav = document.querySelector('nav');
        this.header = document.querySelector('.header-luna');
        this.isMobileMenuOpen = false;
        
        this.init();
    }
    
    init() {
        this.setupMobileMenu();
        this.setupScrollEffects();
        this.setupKeyboardNavigation();
        this.setupFocusManagement();
    }
    
    setupMobileMenu() {
        if (!this.mobileMenuBtn || !this.nav) return;
        
        this.mobileMenuBtn.addEventListener('click', () => {
            this.toggleMobileMenu();
        });
        
        // Close mobile menu when clicking outside
        document.addEventListener('click', (e) => {
            if (!this.nav.contains(e.target) && !this.mobileMenuBtn.contains(e.target)) {
                this.closeMobileMenu();
            }
        });
        
        // Close mobile menu on escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isMobileMenuOpen) {
                this.closeMobileMenu();
            }
        });
    }
    
    toggleMobileMenu() {
        if (this.isMobileMenuOpen) {
            this.closeMobileMenu();
        } else {
            this.openMobileMenu();
        }
    }
    
    openMobileMenu() {
        this.isMobileMenuOpen = true;
        this.nav.classList.add('mobile-menu', 'active');
        this.mobileMenuBtn.setAttribute('aria-expanded', 'true');
        
        // Trap focus within mobile menu
        this.trapFocus();
        
        // Prevent body scroll
        document.body.style.overflow = 'hidden';
    }
    
    closeMobileMenu() {
        this.isMobileMenuOpen = false;
        this.nav.classList.remove('mobile-menu', 'active');
        this.mobileMenuBtn.setAttribute('aria-expanded', 'false');
        
        // Restore body scroll
        document.body.style.overflow = '';
        
        // Return focus to menu button
        this.mobileMenuBtn.focus();
    }
    
    trapFocus() {
        const focusableElements = this.nav.querySelectorAll(
            'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        
        if (focusableElements.length === 0) return;
        
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];
        
        // Focus first element
        firstElement.focus();
        
        // Handle tab key
        this.nav.addEventListener('keydown', (e) => {
            if (e.key === 'Tab') {
                if (e.shiftKey) {
                    if (document.activeElement === firstElement) {
                        e.preventDefault();
                        lastElement.focus();
                    }
                } else {
                    if (document.activeElement === lastElement) {
                        e.preventDefault();
                        firstElement.focus();
                    }
                }
            }
        });
    }
    
    setupScrollEffects() {
        let lastScrollTop = 0;
        const scrollThreshold = 100;
        
        const handleScroll = () => {
            const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
            
            if (scrollTop > scrollThreshold) {
                this.header.classList.add('scrolled');
            } else {
                this.header.classList.remove('scrolled');
            }
            
            // Hide/show header on scroll
            if (scrollTop > lastScrollTop && scrollTop > scrollThreshold) {
                this.header.classList.add('header-hidden');
            } else {
                this.header.classList.remove('header-hidden');
            }
            
            lastScrollTop = scrollTop;
        };
        
        // Throttle scroll events
        const throttledScroll = this.throttle(handleScroll, 16);
        window.addEventListener('scroll', throttledScroll);
    }
    
    setupKeyboardNavigation() {
        // Add keyboard navigation for navigation links
        const navLinks = this.nav.querySelectorAll('.nav-link');
        
        navLinks.forEach(link => {
            link.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    link.click();
                }
            });
        });
    }
    
    setupFocusManagement() {
        // Add focus indicators
        const focusableElements = document.querySelectorAll(
            'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        
        focusableElements.forEach(element => {
            element.addEventListener('focus', () => {
                element.classList.add('focused');
            });
            
            element.addEventListener('blur', () => {
                element.classList.remove('focused');
            });
        });
    }
    
    throttle(func, limit) {
        let inThrottle;
        return function() {
            const args = arguments;
            const context = this;
            if (!inThrottle) {
                func.apply(context, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    }
}

// ==========================================================================
// Navigation Enhancement Functions
// ==========================================================================

function enhanceNavigation() {
    // Add current page indicator
    const currentPath = window.location.pathname;
    const navLinks = document.querySelectorAll('.nav-link');
    
    navLinks.forEach(link => {
        if (link.getAttribute('href') === currentPath || 
            (currentPath === '/' && link.getAttribute('href') === '#home')) {
            link.classList.add('current-page');
            link.setAttribute('aria-current', 'page');
        }
    });
    
    // Add breadcrumb navigation for deep pages
    if (currentPath !== '/' && currentPath !== '/index.html') {
        addBreadcrumbs();
    }
}

function addBreadcrumbs() {
    const breadcrumbContainer = document.createElement('nav');
    breadcrumbContainer.setAttribute('aria-label', 'Breadcrumb');
    breadcrumbContainer.className = 'breadcrumb-nav';
    breadcrumbContainer.style.cssText = `
        background: var(--bg-content-lighter-light);
        padding: 0.75rem 1rem;
        border-bottom: 1px solid var(--border-color-light);
        font-size: 0.875rem;
    `;
    
    const breadcrumbList = document.createElement('ol');
    breadcrumbList.style.cssText = `
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        align-items: center;
        gap: 0.5rem;
    `;
    
    // Home link
    const homeItem = document.createElement('li');
    const homeLink = document.createElement('a');
    homeLink.href = '/';
    homeLink.textContent = 'Home';
    homeLink.style.cssText = `
        color: var(--text-secondary-dark);
        text-decoration: none;
    `;
    homeItem.appendChild(homeLink);
    breadcrumbList.appendChild(homeItem);
    
    // Separator
    const separator = document.createElement('li');
    separator.textContent = '>';
    separator.style.cssText = `
        color: var(--text-secondary-dark);
        margin: 0 0.5rem;
    `;
    breadcrumbList.appendChild(separator);
    
    // Current page
    const currentItem = document.createElement('li');
    currentItem.textContent = getCurrentPageTitle();
    currentItem.style.cssText = `
        color: var(--text-primary-dark);
        font-weight: 500;
    `;
    breadcrumbList.appendChild(currentItem);
    
    breadcrumbContainer.appendChild(breadcrumbList);
    
    // Insert after header
    const header = document.querySelector('.header-luna');
    if (header) {
        header.parentNode.insertBefore(breadcrumbContainer, header.nextSibling);
    }
}

function getCurrentPageTitle() {
    const currentPath = window.location.pathname;
    const pathParts = currentPath.split('/').filter(part => part);
    
    if (pathParts.length === 0) return 'Home';
    
    const lastPart = pathParts[pathParts.length - 1];
    
    // Convert filename to title
    const title = lastPart
        .replace('.html', '')
        .replace(/-/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase());
    
    return title;
}

// ==========================================================================
// Initialize Navigation
// ==========================================================================

document.addEventListener('DOMContentLoaded', function() {
    // Initialize navigation manager
    window.navigationManager = new NavigationManager();
    
    // Enhance navigation
    enhanceNavigation();
});

// ==========================================================================
// Export for module usage
// ==========================================================================

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        NavigationManager,
        enhanceNavigation,
        addBreadcrumbs,
        getCurrentPageTitle
    };
}
