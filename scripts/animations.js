// ==========================================================================
// LUNA Regulator - Animations JavaScript
// ==========================================================================

class AnimationManager {
    constructor() {
        this.animatedElements = [];
        this.animationOptions = {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        };
        
        this.init();
    }
    
    init() {
        this.setupIntersectionObserver();
        this.setupScrollAnimations();
        this.setupHoverEffects();
        this.setupParallaxEffects();
    }
    
    setupIntersectionObserver() {
        // Create intersection observer for scroll animations
        this.observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    this.animateElement(entry.target);
                }
            });
        }, this.animationOptions);
        
        // Observe all elements that should animate
        this.findAnimatedElements();
    }
    
    findAnimatedElements() {
        const selectors = [
            '.service-card-luna',
            '.ai-dept-card', 
            '.stat-card',
            '.engagement-card',
            '.testimonial-card-pink',
            '.testimonial-card-blue'
        ];
        
        selectors.forEach(selector => {
            const elements = document.querySelectorAll(selector);
            elements.forEach(element => {
                this.animatedElements.push(element);
                this.observer.observe(element);
                
                // Add initial state
                element.style.opacity = '0';
                element.style.transform = 'translateY(30px)';
                element.style.transition = 'opacity 0.6s ease-out, transform 0.6s ease-out';
            });
        });
    }
    
    animateElement(element) {
        element.style.opacity = '1';
        element.style.transform = 'translateY(0)';
        element.classList.add('animated');
    }
    
    setupScrollAnimations() {
        // Add scroll-triggered animations for different sections
        const sections = document.querySelectorAll('section');
        
        sections.forEach((section, index) => {
            // Add staggered animation delay
            const animatedChildren = section.querySelectorAll('.service-card-luna, .ai-dept-card, .stat-card');
            
            animatedChildren.forEach((child, childIndex) => {
                child.style.transitionDelay = `${(index * 0.1) + (childIndex * 0.1)}s`;
            });
        });
    }
    
    setupHoverEffects() {
        // Enhanced hover effects for interactive elements
        const interactiveElements = document.querySelectorAll('.service-card-luna, .ai-dept-card, .stat-card');
        
        interactiveElements.forEach(element => {
            element.addEventListener('mouseenter', () => {
                this.addHoverEffect(element);
            });
            
            element.addEventListener('mouseleave', () => {
                this.removeHoverEffect(element);
            });
        });
    }
    
    addHoverEffect(element) {
        element.style.transform = 'translateY(-8px) scale(1.02)';
        element.style.boxShadow = '0 20px 40px rgba(0, 0, 0, 0.15)';
        
        // Add glow effect
        element.style.boxShadow += ', 0 0 20px rgba(255, 105, 180, 0.3)';
    }
    
    removeHoverEffect(element) {
        element.style.transform = 'translateY(0) scale(1)';
        element.style.boxShadow = '0 4px 10px var(--card-shadow)';
    }
    
    setupParallaxEffects() {
        // Subtle parallax effect for hero section
        const hero = document.querySelector('.hero-luna');
        if (!hero) return;
        
        window.addEventListener('scroll', () => {
            const scrolled = window.pageYOffset;
            const rate = scrolled * -0.5;
            
            hero.style.transform = `translateY(${rate}px)`;
        });
    }
}

// ==========================================================================
// Special Animation Effects
// ==========================================================================

class SpecialEffects {
    constructor() {
        this.init();
    }
    
    init() {
        this.setupGradientAnimation();
        this.setupPulseEffect();
        this.setupTypewriterEffect();
    }
    
    setupGradientAnimation() {
        // Animate gradient text
        const gradientTexts = document.querySelectorAll('.luna-gradient-text');
        
        gradientTexts.forEach(text => {
            text.addEventListener('mouseenter', () => {
                text.style.backgroundSize = '200% 200%';
                text.style.animation = 'gradientShift 2s ease infinite';
            });
            
            text.addEventListener('mouseleave', () => {
                text.style.backgroundSize = '100% 100%';
                text.style.animation = 'none';
            });
        });
        
        // Add CSS animation
        this.addGradientAnimationCSS();
    }
    
    addGradientAnimationCSS() {
        const style = document.createElement('style');
        style.textContent = `
            @keyframes gradientShift {
                0% { background-position: 0% 50%; }
                50% { background-position: 100% 50%; }
                100% { background-position: 0% 50%; }
            }
        `;
        document.head.appendChild(style);
    }
    
    setupPulseEffect() {
        // Add pulse effect to important elements
        const pulseElements = document.querySelectorAll('.btn-primary-luna, .dept-badge');
        
        pulseElements.forEach(element => {
            element.addEventListener('mouseenter', () => {
                element.style.animation = 'pulse 1s infinite';
            });
            
            element.addEventListener('mouseleave', () => {
                element.style.animation = 'none';
            });
        });
        
        // Add pulse CSS
        this.addPulseCSS();
    }
    
    addPulseCSS() {
        const style = document.createElement('style');
        style.textContent = `
            @keyframes pulse {
                0% { transform: scale(1); }
                50% { transform: scale(1.05); }
                100% { transform: scale(1); }
            }
        `;
        document.head.appendChild(style);
    }
    
    setupTypewriterEffect() {
        // Typewriter effect for hero tagline
        const tagline = document.querySelector('.hero-luna .tagline');
        if (!tagline) return;
        
        const text = tagline.textContent;
        tagline.textContent = '';
        tagline.style.overflow = 'hidden';
        tagline.style.borderRight = '2px solid var(--primary)';
        
        let i = 0;
        const typeWriter = () => {
            if (i < text.length) {
                tagline.textContent += text.charAt(i);
                i++;
                setTimeout(typeWriter, 100);
            } else {
                // Remove cursor after typing
                setTimeout(() => {
                    tagline.style.borderRight = 'none';
                }, 1000);
            }
        };
        
        // Start typing after a delay
        setTimeout(typeWriter, 1000);
    }
}

// ==========================================================================
// Performance Optimized Animations
// ==========================================================================

class PerformanceAnimations {
    constructor() {
        this.init();
    }
    
    init() {
        this.setupSmoothScrolling();
        this.setupLazyLoading();
        this.setupReducedMotion();
    }
    
    setupSmoothScrolling() {
        // Smooth scroll for internal links
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', (e) => {
                e.preventDefault();
                const target = document.querySelector(anchor.getAttribute('href'));
                if (target) {
                    target.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                    });
                }
            });
        });
    }
    
    setupLazyLoading() {
        // Lazy load images and other heavy content
        if ('IntersectionObserver' in window) {
            const imageObserver = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        const img = entry.target;
                        img.src = img.dataset.src;
                        img.classList.remove('lazy');
                        imageObserver.unobserve(img);
                    }
                });
            });
            
            document.querySelectorAll('img[data-src]').forEach(img => {
                imageObserver.observe(img);
            });
        }
    }
    
    setupReducedMotion() {
        // Respect user's motion preferences
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            document.documentElement.style.setProperty('--animation-duration', '0.01ms');
            document.documentElement.style.setProperty('--transition-duration', '0.01ms');
        }
    }
}

// ==========================================================================
// Initialize All Animations
// ==========================================================================

document.addEventListener('DOMContentLoaded', function() {
    // Initialize animation managers
    window.animationManager = new AnimationManager();
    window.specialEffects = new SpecialEffects();
    window.performanceAnimations = new PerformanceAnimations();
    
    // Add loading animation
    addLoadingAnimation();
});

function addLoadingAnimation() {
    // Add page load animation
    document.body.style.opacity = '0';
    document.body.style.transition = 'opacity 0.5s ease-in';
    
    setTimeout(() => {
        document.body.style.opacity = '1';
    }, 100);
}

// ==========================================================================
// Export for module usage
// ==========================================================================

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        AnimationManager,
        SpecialEffects,
        PerformanceAnimations,
        addLoadingAnimation
    };
}
