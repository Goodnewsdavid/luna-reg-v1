const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
const { db } = require('../config/database');
const { logActivity } = require('../services/auditService');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();

// AI Agent Pool - Simulating thousands of agents like Ofqual
const AI_AGENT_POOL = {
  liveChat: Array.from({ length: 500 }, (_, i) => ({
    id: `chat-agent-${i + 1}`,
    name: `Agent ${i + 1}`,
    type: 'live-chat',
    status: 'available', // available, busy, offline
    specializations: ['general', 'qualifications', 'compliance', 'technical'],
    currentSessions: 0,
    maxSessions: 5,
    language: 'en',
    experience: Math.floor(Math.random() * 5) + 1,
    rating: (Math.random() * 2 + 3).toFixed(1) // 3.0-5.0
  })),
  callCentre: Array.from({ length: 300 }, (_, i) => ({
    id: `call-agent-${i + 1}`,
    name: `Call Agent ${i + 1}`,
    type: 'call-centre',
    status: 'available',
    specializations: ['general', 'urgent', 'complaints', 'technical'],
    currentSessions: 0,
    maxSessions: 3,
    language: 'en',
    experience: Math.floor(Math.random() * 5) + 1,
    rating: (Math.random() * 2 + 3).toFixed(1)
  }))
};

// Initialize AI agents in database
const initializeAIAgents = () => {
  const allAgents = [...AI_AGENT_POOL.liveChat, ...AI_AGENT_POOL.callCentre];
  const db = require('../config/database').getDatabase();
  
  if (db.aiAgents.length === 0) {
    db.aiAgents = allAgents;
    require('../config/database').saveDatabase(db);
  }
};

// Start conversation with AI agent
router.post('/start-conversation', authenticateToken, [
  body('type').isIn(['live-chat', 'call-centre']),
  body('category').optional().isIn(['general', 'qualifications', 'compliance', 'technical', 'urgent', 'complaints'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { type, category = 'general' } = req.body;
    const userId = req.user.userId;

    // Find available agent
    const availableAgents = AI_AGENT_POOL[type === 'live-chat' ? 'liveChat' : 'callCentre']
      .filter(agent => 
        agent.status === 'available' && 
        agent.currentSessions < agent.maxSessions &&
        agent.specializations.includes(category)
      );

    if (availableAgents.length === 0) {
      return res.status(503).json({
        error: 'No agents available at the moment. Please try again in a few minutes.'
      });
    }

    // Select best agent (highest rating, least busy)
    const selectedAgent = availableAgents
      .sort((a, b) => (b.rating - a.rating) || (a.currentSessions - b.currentSessions))[0];

    // Update agent status
    selectedAgent.status = 'busy';
    selectedAgent.currentSessions++;

    // Create conversation
    const conversationId = uuidv4();
    const conversation = {
      id: conversationId,
      userId,
      agentId: selectedAgent.id,
      type,
      category,
      status: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
      metadata: {
        userAgent: req.get('User-Agent'),
        ip: req.ip,
        gdprConsent: true,
        dataClassification: 'personal'
      }
    };

    // Save conversation
    db.createAIConversation(conversation);

    // Log activity
    await logActivity({
      userId,
      action: 'ai_conversation_started',
      details: { type, category, agentId: selectedAgent.id },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      conversationId,
      agent: {
        id: selectedAgent.id,
        name: selectedAgent.name,
        type: selectedAgent.type,
        rating: selectedAgent.rating
      },
      message: 'Connected to AI agent. How can we help you today?'
    });

  } catch (error) {
    console.error('Start conversation error:', error);
    res.status(500).json({ error: 'Failed to start conversation' });
  }
});

// Send message to AI agent
router.post('/send-message', authenticateToken, [
  body('conversationId').notEmpty(),
  body('message').trim().isLength({ min: 1, max: 1000 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: 'Validation failed',
        details: errors.array()
      });
    }

    const { conversationId, message } = req.body;
    const userId = req.user.userId;

    // Get conversation
    const conversations = db.getAIConversations({ userId });
    const conversation = conversations.find(c => c.id === conversationId);

    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    if (conversation.status !== 'active') {
      return res.status(400).json({ error: 'Conversation is not active' });
    }

    // Add user message
    const userMessage = {
      id: uuidv4(),
      type: 'user',
      content: message,
      timestamp: new Date().toISOString()
    };

    conversation.messages.push(userMessage);
    conversation.updatedAt = new Date().toISOString();

    // Generate AI response
    const aiResponse = await generateAIResponse(message, conversation);

    // Add AI message
    const aiMessage = {
      id: uuidv4(),
      type: 'ai',
      content: aiResponse.content,
      timestamp: new Date().toISOString(),
      confidence: aiResponse.confidence,
      suggestedActions: aiResponse.suggestedActions
    };

    conversation.messages.push(aiMessage);
    conversation.updatedAt = new Date().toISOString();

    // Save conversation
    const dbData = require('../config/database').getDatabase();
    const convIndex = dbData.aiConversations.findIndex(c => c.id === conversationId);
    if (convIndex !== -1) {
      dbData.aiConversations[convIndex] = conversation;
      require('../config/database').saveDatabase(dbData);
    }

    // Log activity
    await logActivity({
      userId,
      action: 'ai_message_sent',
      details: { conversationId, messageLength: message.length },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      message: aiMessage,
      conversation: {
        id: conversation.id,
        status: conversation.status,
        messageCount: conversation.messages.length
      }
    });

  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

// End conversation
router.post('/end-conversation', authenticateToken, [
  body('conversationId').notEmpty()
], async (req, res) => {
  try {
    const { conversationId } = req.body;
    const userId = req.user.userId;

    // Get conversation
    const conversations = db.getAIConversations({ userId });
    const conversation = conversations.find(c => c.id === conversationId);

    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    // Update conversation status
    conversation.status = 'ended';
    conversation.endedAt = new Date().toISOString();
    conversation.updatedAt = new Date().toISOString();

    // Free up agent
    const agent = [...AI_AGENT_POOL.liveChat, ...AI_AGENT_POOL.callCentre]
      .find(a => a.id === conversation.agentId);
    
    if (agent) {
      agent.currentSessions = Math.max(0, agent.currentSessions - 1);
      if (agent.currentSessions === 0) {
        agent.status = 'available';
      }
    }

    // Save conversation
    const dbData = require('../config/database').getDatabase();
    const convIndex = dbData.aiConversations.findIndex(c => c.id === conversationId);
    if (convIndex !== -1) {
      dbData.aiConversations[convIndex] = conversation;
      require('../config/database').saveDatabase(dbData);
    }

    // Log activity
    await logActivity({
      userId,
      action: 'ai_conversation_ended',
      details: { conversationId, duration: conversation.messages.length },
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.json({
      message: 'Conversation ended successfully',
      conversation: {
        id: conversation.id,
        status: conversation.status,
        messageCount: conversation.messages.length,
        duration: conversation.endedAt
      }
    });

  } catch (error) {
    console.error('End conversation error:', error);
    res.status(500).json({ error: 'Failed to end conversation' });
  }
});

// Get conversation history
router.get('/conversations', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const conversations = db.getAIConversations({ userId: req.user.userId });

    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedConversations = conversations.slice(startIndex, endIndex);

    res.json({
      conversations: paginatedConversations.map(conv => ({
        id: conv.id,
        type: conv.type,
        category: conv.category,
        status: conv.status,
        createdAt: conv.createdAt,
        endedAt: conv.endedAt,
        messageCount: conv.messages.length
      })),
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: conversations.length,
        pages: Math.ceil(conversations.length / limit)
      }
    });

  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({ error: 'Failed to get conversations' });
  }
});

// Get specific conversation
router.get('/conversations/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const conversations = db.getAIConversations({ userId: req.user.userId });
    const conversation = conversations.find(c => c.id === id);

    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    res.json({ conversation });

  } catch (error) {
    console.error('Get conversation error:', error);
    res.status(500).json({ error: 'Failed to get conversation' });
  }
});

// Generate AI response based on message content
const generateAIResponse = async (message, conversation) => {
  const lowerMessage = message.toLowerCase();
  
  // Qualification-related queries
  if (lowerMessage.includes('qualification') || lowerMessage.includes('certificate')) {
    return {
      content: "I can help you with qualification information. LUNA SEN Regulator oversees SEN-specific qualifications for neurodiverse learners aged 14-16. Would you like information about specific qualifications, registration requirements, or certification processes?",
      confidence: 0.95,
      suggestedActions: [
        { action: 'view_qualifications', label: 'View Available Qualifications' },
        { action: 'check_requirements', label: 'Check Registration Requirements' }
      ]
    };
  }

  // Compliance queries
  if (lowerMessage.includes('compliance') || lowerMessage.includes('inspection')) {
    return {
      content: "I can assist with compliance matters. Our compliance team ensures all centres meet SEN-specific standards. Are you looking for information about upcoming inspections, compliance requirements, or reporting procedures?",
      confidence: 0.90,
      suggestedActions: [
        { action: 'view_compliance', label: 'View Compliance Status' },
        { action: 'schedule_inspection', label: 'Schedule Inspection' }
      ]
    };
  }

  // Registration queries
  if (lowerMessage.includes('register') || lowerMessage.includes('application')) {
    return {
      content: "I can guide you through the registration process. Whether you're a centre, awarding body, or learner, I can help you understand the requirements and next steps. What type of registration are you interested in?",
      confidence: 0.88,
      suggestedActions: [
        { action: 'start_registration', label: 'Start Registration' },
        { action: 'check_status', label: 'Check Application Status' }
      ]
    };
  }

  // Technical support
  if (lowerMessage.includes('technical') || lowerMessage.includes('problem') || lowerMessage.includes('issue')) {
    return {
      content: "I'm here to help with technical issues. Can you describe the specific problem you're experiencing? I can guide you through troubleshooting steps or escalate to our technical team if needed.",
      confidence: 0.85,
      suggestedActions: [
        { action: 'technical_support', label: 'Get Technical Support' },
        { action: 'report_issue', label: 'Report Issue' }
      ]
    };
  }

  // General greeting
  if (lowerMessage.includes('hello') || lowerMessage.includes('hi') || lowerMessage.includes('help')) {
    return {
      content: "Hello! I'm your LUNA SEN Regulator AI assistant. I can help you with qualifications, compliance, registration, technical support, and general inquiries. How can I assist you today?",
      confidence: 0.92,
      suggestedActions: [
        { action: 'view_services', label: 'View Our Services' },
        { action: 'contact_support', label: 'Contact Support' }
      ]
    };
  }

  // Default response
  return {
    content: "I understand you're looking for assistance. While I may not have specific information about that topic, I can help you with qualifications, compliance, registration, or connect you with the right department. Could you provide more details about what you need help with?",
    confidence: 0.70,
    suggestedActions: [
      { action: 'general_inquiry', label: 'General Inquiry' },
      { action: 'contact_human', label: 'Speak to Human Agent' }
    ]
  };
};

// Initialize AI agents on module load
initializeAIAgents();

module.exports = router;
