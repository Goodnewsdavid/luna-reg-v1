// Blog System - LUNA SEN Regulator
// Handles blog functionality, article display, month navigation, and category filtering

// Global blog posts data structure
let blogPosts = {};

// Wait for DOM to be ready
document.addEventListener('DOMContentLoaded', function() {
    console.log('Blog Script: DOM Content Loaded - Starting blog functionality...');
    setTimeout(() => {
        try {
            console.log('Blog Script: Forcing blog system initialization...');
            initializeBlogSystem();
            setupBlogDropdowns();
            console.log('Blog Script: Blog dropdowns setup complete');
            console.log('Blog Script: Initialization complete');
        } catch (error) {
            console.error('Blog Script: Error during initialization:', error);
        }
    }, 100);
});

// Also initialize on window load as backup
window.addEventListener('load', function() {
    console.log('Blog Script: Window loaded, checking for dynamic content...');
    try {
        if (Object.keys(blogPosts).length === 0) {
            console.log('Blog Script: Blog system not initialized, forcing initialization...');
            initializeBlogSystem();
        } else {
            console.log('Blog Script: Blog system already initialized, setting up remaining elements...');
        }
        const blogPosts = document.querySelectorAll('.blog-post, .featured-posts .benefit-card');
        if (blogPosts.length > 0) {
            setupBlogDropdowns();
        }
        const monthSlider = document.getElementById('monthSlider');
        if (monthSlider && !monthSlider.hasAttribute('data-initialized')) {
            monthSlider.setAttribute('data-initialized', 'true');
            setupMonthYearNavigation();
        }
        setupNewsletterValidation();
        setupFooterContactActions();
        console.log('Blog Script: Window load setup complete');
    } catch (error) {
        console.error('Blog Script: Error during window load:', error);
    }
});

// Initialize the complete blog system
function initializeBlogSystem() {
    console.log('Blog Script: Initializing blog system...');
    initializeBlogPosts();
    setupMonthYearNavigation();
    setupCategoryFiltering();
    setupBlogDropdowns();
    setupNewsletterValidation();
    setupFooterContactActions();
    console.log('Blog Script: Blog system initialization complete');
}

// Initialize comprehensive blog posts data structure
function initializeBlogPosts() {
    console.log('Blog Script: Initializing blog posts data...');
    
    // Sample blog posts for LUNA SEN Regulator
    blogPosts = {
        2024: {
            12: [
                {
                    id: 'sen-qualification-framework-2024',
                    title: 'The Complete Guide to SEN Qualification Framework 2024',
                    excerpt: 'Discover everything you need to know about our comprehensive SEN qualification framework, from RQF levels to assessment criteria.',
                    content: 'Our SEN qualification framework provides a structured approach to supporting neurodiverse learners aged 14-16. The framework includes detailed assessment criteria, learning outcomes, and progression pathways designed specifically for SEN learners.',
                    category: 'Regulatory Framework',
                    date: 'December 15, 2024',
                    author: 'LUNA Regulatory Team',
                    image: '../assets/blog-framework.jpg',
                    tags: ['SEN', 'Qualifications', 'RQF', 'Framework']
                },
                {
                    id: 'centre-registration-guide',
                    title: '5 Essential Steps to Centre Registration with LUNA',
                    excerpt: 'A step-by-step guide to registering your educational centre with LUNA SEN Regulator.',
                    content: 'Registering your centre with LUNA involves five key steps: initial application, documentation submission, compliance review, site inspection, and final approval. Our AI-powered system streamlines this process.',
                    category: 'Centre Guidance',
                    date: 'December 10, 2024',
                    author: 'LUNA Support Team',
                    image: '../assets/blog-centre.jpg',
                    tags: ['Registration', 'Centre', 'Compliance', 'Guide']
                }
            ],
            11: [
                {
                    id: 'ai-regulatory-support',
                    title: 'Why AI is the Future of SEN Regulatory Support',
                    excerpt: 'Explore how AI technology is revolutionizing SEN regulatory support with instant compliance monitoring.',
                    content: 'AI technology is transforming how educational centres handle regulatory compliance and support for SEN learners. Our advanced AI systems provide real-time monitoring, personalized guidance, and automated reporting.',
                    category: 'AI Technology',
                    date: 'November 28, 2024',
                    author: 'LUNA Tech Team',
                    image: '../assets/blog-ai.jpg',
                    tags: ['AI', 'Technology', 'Compliance', 'Support']
                }
            ]
        },
        2025: {
            9: [
                {
                    id: 'compliance-best-practices',
                    title: 'Compliance Best Practices for SEN Centres',
                    excerpt: 'Essential compliance strategies for educational centres supporting SEN learners.',
                    content: 'Maintaining compliance in SEN education requires ongoing attention to regulatory requirements, quality assurance processes, and learner support mechanisms.',
                    category: 'Compliance',
                    date: 'September 5, 2025',
                    author: 'LUNA Compliance Team',
                    image: '../assets/blog-compliance.jpg',
                    tags: ['Compliance', 'Best Practices', 'SEN', 'Quality']
                }
            ]
        }
    };
    
    console.log('Blog Script: Blog posts data initialized with', Object.keys(blogPosts).length, 'years');
}

// Set up month/year navigation system
function setupMonthYearNavigation() {
    console.log('Blog Script: Setting up month/year navigation...');
    
    const yearSelect = document.getElementById('yearSelect');
    const monthButtons = document.querySelectorAll('.month-btn');
    const articlesContainer = document.querySelector('.articles-container');
    
    if (!yearSelect || !monthButtons.length || !articlesContainer) {
        console.log('Blog Script: Month/year navigation elements not found');
        return;
    }
    
    // Set current year and month
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth() + 1;
    
    yearSelect.value = currentYear;
    setCurrentMonthActive(currentYear, currentMonth);
    updatePostsDisplay(currentYear, currentMonth);
    
    // Year change handler
    yearSelect.addEventListener('change', function() {
        const selectedYear = parseInt(this.value);
        updateMonthCards(selectedYear);
        setCurrentMonthActive(selectedYear, 1);
        updatePostsDisplay(selectedYear, 1);
    });
    
    // Month button handlers
    monthButtons.forEach(button => {
        button.addEventListener('click', function() {
            const year = parseInt(yearSelect.value);
            const month = parseInt(this.dataset.month);
            setCurrentMonthActive(year, month);
            updatePostsDisplay(year, month);
        });
    });
    
    console.log('Blog Script: Month/year navigation setup complete');
}

// Update month cards for selected year
function updateMonthCards(year) {
    console.log('Blog Script: Updating month cards for year', year);
    // This function can be expanded to show/hide months based on available content
}

// Set current month as active
function setCurrentMonthActive(year, month) {
    console.log('Blog Script: Setting month', month, 'as active for year', year);
    
    const monthButtons = document.querySelectorAll('.month-btn');
    monthButtons.forEach(btn => {
        btn.classList.remove('active');
        if (parseInt(btn.dataset.month) === month) {
            btn.classList.add('active');
        }
    });
}

// Get month name from number
function getMonthName(month) {
    const months = ['January', 'February', 'March', 'April', 'May', 'June',
                   'July', 'August', 'September', 'October', 'November', 'December'];
    return months[month - 1];
}

// Update posts display for selected month/year
function updatePostsDisplay(year, month) {
    console.log('Blog Script: Updating posts display for', getMonthName(month), year);
    
    const articlesContainer = document.querySelector('.articles-container');
    if (!articlesContainer) return;
    
    const monthTitle = articlesContainer.querySelector('.month-title');
    if (monthTitle) {
        monthTitle.textContent = `${getMonthName(month)} ${year}`;
    }
    
    // Get posts for the selected month/year
    const posts = blogPosts[year] && blogPosts[year][month] ? blogPosts[year][month] : [];
    
    // Remove existing posts
    const existingPosts = articlesContainer.querySelectorAll('.blog-post-card');
    existingPosts.forEach(post => post.remove());
    
    if (posts.length === 0) {
        // Show no articles message
        const noArticlesMsg = articlesContainer.querySelector('.no-articles-message');
        if (noArticlesMsg) {
            noArticlesMsg.style.display = 'block';
        }
        return;
    }
    
    // Hide no articles message
    const noArticlesMsg = articlesContainer.querySelector('.no-articles-message');
    if (noArticlesMsg) {
        noArticlesMsg.style.display = 'none';
    }
    
    // Create posts grid
    const postsGrid = document.createElement('div');
    postsGrid.className = 'posts-grid';
    
    posts.forEach((post, index) => {
        // Determine card position for hover effects (1=pink, 2=gradient, 3=blue)
        const cardPosition = index + 1; // 1, 2, 3 (not using modulo)
        const cardClass = `blog-post-card card-position-${cardPosition}`;
        
        const postElement = document.createElement('article');
        postElement.className = cardClass;
        postElement.innerHTML = `
            <div class="article-meta">
                <span class="article-date">${post.date}</span>
                <span class="article-category">${post.category}</span>
            </div>
            <div class="article-image">
                <div class="image-placeholder"></div>
            </div>
            <h3 class="article-title">${post.title}</h3>
            <p class="article-excerpt">${post.excerpt}</p>
            <button class="btn-read-article" onclick="expandArticle('${post.id}')">Read Full Article</button>
            <div class="expanded-content" id="content-${post.id}" style="display: none;">
                <h4>${post.title}</h4>
                <p>${post.content}</p>
                <div class="article-tags">
                    ${post.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
                </div>
            </div>
        `;
        
        postsGrid.appendChild(postElement);
    });
    
    articlesContainer.appendChild(postsGrid);
    console.log('Blog Script: Displayed', posts.length, 'posts for', getMonthName(month), year);
}

// Create full article content (FAQ-style expansion)
function createFullArticleContent(post) {
    return `
        <div class="full-article-content">
            <h3>${post.title}</h3>
            <div class="article-meta">
                <span class="article-date">${post.date}</span>
                <span class="article-author">By ${post.author}</span>
                <span class="article-category">${post.category}</span>
            </div>
            <div class="article-content">
                <p>${post.content}</p>
            </div>
            <div class="article-tags">
                ${post.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
            </div>
        </div>
    `;
}

// Set up blog dropdowns (Individual card expansion)
function setupBlogDropdowns() {
    console.log('Blog Script: Setting up blog dropdowns...');
    
    // Handle expandable articles
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('btn-read-article') || e.target.classList.contains('btn-collapse-article')) {
            e.preventDefault();
            const button = e.target;
            const articleCard = button.closest('.featured-article-card, .blog-post-card');
            const expandedContent = articleCard.querySelector('.expanded-content');
            
            if (expandedContent) {
                if (expandedContent.style.display === 'none' || expandedContent.style.display === '') {
                    expandedContent.style.display = 'block';
                    button.textContent = 'Collapse Article';
                    button.classList.remove('btn-read-article');
                    button.classList.add('btn-collapse-article');
                } else {
                    expandedContent.style.display = 'none';
                    button.textContent = 'Read Full Article';
                    button.classList.remove('btn-collapse-article');
                    button.classList.add('btn-read-article');
                }
            }
        }
    });
    
    console.log('Blog Script: Blog dropdowns setup complete');
}

// Set up category filtering system
function setupCategoryFiltering() {
    console.log('Blog Script: Setting up category filtering...');
    
    const categoryButtons = document.querySelectorAll('.category-btn, .btn-view-articles');
    
    categoryButtons.forEach(button => {
        button.addEventListener('click', function(e) {
            e.preventDefault();
            const category = this.dataset.category || this.textContent.trim();
            filterPostsByCategory(category);
        });
    });
    
    console.log('Blog Script: Category filtering setup complete');
}

// Filter posts by category
function filterPostsByCategory(category) {
    console.log('Blog Script: Filtering posts by category:', category);
    
    // This function can be expanded to filter posts based on category
    // For now, it's a placeholder for future functionality
}

// Return to latest articles view
function backToLatestArticles() {
    console.log('Blog Script: Returning to latest articles view');
    
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth() + 1;
    
    const yearSelect = document.getElementById('yearSelect');
    if (yearSelect) {
        yearSelect.value = currentYear;
    }
    
    setCurrentMonthActive(currentYear, currentMonth);
    updatePostsDisplay(currentYear, currentMonth);
}

// Set up newsletter form validation
function setupNewsletterValidation() {
    console.log('Blog Script: Setting up newsletter validation...');
    
    const newsletterForm = document.getElementById('newsletter-form');
    if (!newsletterForm) return;
    
    newsletterForm.addEventListener('submit', function(e) {
        e.preventDefault();
        
        const email = document.getElementById('newsletter-email').value;
        const privacyConsent = document.getElementById('privacy-consent').checked;
        const marketingConsent = document.getElementById('marketing-consent').checked;
        
        if (!email || !privacyConsent) {
            alert('Please fill in all required fields and accept the privacy policy.');
            return;
        }
        
        // Here you would typically send the data to your server
        console.log('Newsletter subscription:', { email, privacyConsent, marketingConsent });
        alert('Thank you for subscribing to our newsletter!');
        
        // Reset form
        newsletterForm.reset();
    });
    
    console.log('Blog Script: Newsletter validation setup complete');
}

// Set up footer contact actions
function setupFooterContactActions() {
    console.log('Blog Script: Setting up footer contact actions...');
    
    // AI Call Center
    const callCenterLinks = document.querySelectorAll('[data-action="ai-call-center"]');
    callCenterLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            openAICallCenter();
        });
    });
    
    // AI Live Chat
    const liveChatLinks = document.querySelectorAll('[data-action="ai-live-chat"]');
    liveChatLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            openAILiveChat();
        });
    });
    
    console.log('Blog Script: Footer contact actions setup complete');
}

// AI Call Center function
function openAICallCenter() {
    console.log('Blog Script: Opening AI Call Center');
    // This would integrate with your existing AI call center functionality
    if (typeof toggleCall === 'function') {
        toggleCall();
    }
}

// AI Live Chat function
function openAILiveChat() {
    console.log('Blog Script: Opening AI Live Chat');
    // This would integrate with your existing AI live chat functionality
    if (typeof toggleChat === 'function') {
        toggleChat();
    }
}

// Expand article function (called from HTML)
function expandArticle(articleId) {
    console.log('Blog Script: Expanding article:', articleId);
    
    const expandedContent = document.getElementById(`content-${articleId}`);
    const button = document.querySelector(`[onclick="expandArticle('${articleId}')"]`);
    
    if (expandedContent && button) {
        if (expandedContent.style.display === 'none' || expandedContent.style.display === '') {
            expandedContent.style.display = 'block';
            button.textContent = 'Collapse Article';
            button.classList.remove('btn-read-article');
            button.classList.add('btn-collapse-article');
        } else {
            expandedContent.style.display = 'none';
            button.textContent = 'Read Full Article';
            button.classList.remove('btn-collapse-article');
            button.classList.add('btn-read-article');
        }
    }
}

console.log('Blog Script: Script loaded successfully');
