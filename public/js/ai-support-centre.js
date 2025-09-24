// AI Support Centre JavaScript Functionality

// Chat Widget Functionality
function toggleChat() {
    const chatWindow = document.getElementById('chat-window');
    const chatWidget = document.getElementById('ai-chat-widget');
    
    if (chatWindow.classList.contains('active')) {
        chatWindow.classList.remove('active');
        chatWidget.style.transform = 'scale(1)';
    } else {
        chatWindow.classList.add('active');
        chatWidget.style.transform = 'scale(1.05)';
        
        // Close call widget if open
        const callWindow = document.getElementById('call-window');
        if (callWindow.classList.contains('active')) {
            callWindow.classList.remove('active');
        }
    }
}

// Call Widget Functionality
function toggleCall() {
    const callWindow = document.getElementById('call-window');
    const callWidget = document.getElementById('ai-call-widget');
    
    if (callWindow.classList.contains('active')) {
        callWindow.classList.remove('active');
        callWidget.style.transform = 'scale(1)';
    } else {
        callWindow.classList.add('active');
        callWidget.style.transform = 'scale(1.05)';
        
        // Close chat widget if open
        const chatWindow = document.getElementById('chat-window');
        if (chatWindow.classList.contains('active')) {
            chatWindow.classList.remove('active');
        }
    }
}

// Chat Input Handling
function handleChatInput(event) {
    if (event.key === 'Enter') {
        sendMessage();
    }
}

function sendMessage() {
    const chatInput = document.getElementById('chat-input');
    const chatMessages = document.getElementById('chat-messages');
    const message = chatInput.value.trim();
    
    if (message) {
        // Add user message
        const userMessage = document.createElement('div');
        userMessage.className = 'user-message';
        userMessage.innerHTML = `
            <div class="message-content" style="background: linear-gradient(135deg, #ff69b4, #7ad7f0); color: white; border-left-color: white;">
                <p>${message}</p>
            </div>
        `;
        chatMessages.appendChild(userMessage);
        
        // Clear input
        chatInput.value = '';
        
        // Scroll to bottom
        chatMessages.scrollTop = chatMessages.scrollHeight;
        
        // Simulate AI response
        setTimeout(() => {
            const aiResponse = generateAIResponse(message);
            const aiMessage = document.createElement('div');
            aiMessage.className = 'ai-message';
            aiMessage.innerHTML = `
                <div class="message-content">
                    <p>${aiResponse}</p>
                </div>
            `;
            chatMessages.appendChild(aiMessage);
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }, 1000);
    }
}

// AI Response Generation
function generateAIResponse(userMessage) {
    const responses = {
        'hello': 'Hello! I\'m your LUNA SEN Regulator AI Assistant. How can I help you with regulatory guidance, compliance, or SEN/neurodiverse education support today?',
        'hi': 'Hi there! I\'m here to help with LUNA Regulator questions. What would you like to know about?',
        'compliance': 'I can help with compliance questions! LUNA Regulator requires centres to meet specific standards for SEN/neurodiverse education. Would you like guidance on qualification standards, centre requirements, or documentation?',
        'qualification': 'For qualification standards, LUNA Regulator focuses on Entry Level 2-3 (Foundation), Level 2 (Intermediate), and Level 3 (Advanced) qualifications specifically designed for SEN/neurodiverse learners. What specific level are you interested in?',
        'centre': 'Centre requirements include proper registration, qualified staff, appropriate facilities, and ongoing compliance monitoring. Are you looking to register a new centre or need help with existing centre requirements?',
        'document': 'Document review services include analysis of policies, procedures, and compliance documentation. I can help identify areas that need attention for regulatory compliance.',
        'support': 'I\'m here to provide 24/7 support! You can ask me about regulations, compliance, qualification standards, centre requirements, or any other LUNA Regulator topics.',
        'default': 'Thank you for your question! I\'m designed to help with LUNA Regulator topics including qualification standards, centre requirements, compliance assistance, and regulatory guidance. Could you be more specific about what you need help with?'
    };
    
    const lowerMessage = userMessage.toLowerCase();
    
    for (const [key, response] of Object.entries(responses)) {
        if (lowerMessage.includes(key)) {
            return response;
        }
    }
    
    return responses.default;
}

// AI Call Functionality
function startAICall(type) {
    const callStatus = document.getElementById('call-status');
    const callOptions = document.querySelectorAll('.call-option');
    
    // Disable all options
    callOptions.forEach(option => {
        option.disabled = true;
        option.style.opacity = '0.5';
    });
    
    // Update status
    callStatus.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: center; gap: 1rem;">
            <div style="width: 20px; height: 20px; border: 2px solid #ff69b4; border-top: 2px solid transparent; border-radius: 50%; animation: spin 1s linear infinite;"></div>
            <p style="margin: 0; color: #ff69b4; font-weight: 600;">Connecting to AI ${type} specialist...</p>
        </div>
    `;
    
    // Simulate connection
    setTimeout(() => {
        callStatus.innerHTML = `
            <div style="text-align: center;">
                <div style="width: 60px; height: 60px; background: linear-gradient(135deg, #10b981, #7ad7f0); border-radius: 50%; margin: 0 auto 1rem; display: flex; align-items: center; justify-content: center;">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="white" style="width: 24px; height: 24px;">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                    </svg>
                </div>
                <p style="margin: 0; color: #10b981; font-weight: 600;">Connected to AI ${type} specialist</p>
                <p style="margin: 0.5rem 0 0; color: #64748b; font-size: 0.9rem;">AI specialist is ready to assist you</p>
            </div>
        `;
        
        // Re-enable options
        callOptions.forEach(option => {
            option.disabled = false;
            option.style.opacity = '1';
        });
    }, 2000);
}

// Add CSS for loading animation
const style = document.createElement('style');
style.textContent = `
    @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
    }
    
    .user-message {
        margin-bottom: 1rem;
        text-align: right;
    }
    
    .user-message .message-content {
        background: linear-gradient(135deg, #ff69b4, #7ad7f0) !important;
        color: white !important;
        border-left-color: white !important;
        margin-left: auto;
        max-width: 80%;
    }
`;
document.head.appendChild(style);

// Initialize widgets on page load
document.addEventListener('DOMContentLoaded', function() {
    // Add click outside to close widgets
    document.addEventListener('click', function(event) {
        const chatWidget = document.getElementById('ai-chat-widget');
        const callWidget = document.getElementById('ai-call-widget');
        
        if (!chatWidget.contains(event.target)) {
            const chatWindow = document.getElementById('chat-window');
            if (chatWindow.classList.contains('active')) {
                chatWindow.classList.remove('active');
            }
        }
        
        if (!callWidget.contains(event.target)) {
            const callWindow = document.getElementById('call-window');
            if (callWindow.classList.contains('active')) {
                callWindow.classList.remove('active');
            }
        }
    });
    
    // Add smooth scrolling for anchor links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
});



