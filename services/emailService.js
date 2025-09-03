const nodemailer = require('nodemailer');

// Email configuration
const emailConfig = {
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: process.env.SMTP_PORT || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER || 'noreply@lunaregulator.org',
    pass: process.env.SMTP_PASS || 'your-app-password'
  }
};

// Create transporter
const transporter = nodemailer.createTransporter(emailConfig);

// Email templates
const emailTemplates = {
  'email-verification': {
    subject: 'Verify your LUNA SEN Regulator account',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #ff69b4, #7ad7f0); padding: 20px; text-align: center;">
          <h1 style="color: white; margin: 0;">LUNA SEN Regulator</h1>
        </div>
        <div style="padding: 30px; background: #f9f9f9;">
          <h2>Welcome to LUNA SEN Regulator!</h2>
          <p>Hello {{firstName}},</p>
          <p>Thank you for registering with LUNA SEN Regulator. To complete your registration, please verify your email address by clicking the button below:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="{{verificationLink}}" style="background: linear-gradient(135deg, #ff69b4, #7ad7f0); color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block;">Verify Email Address</a>
          </div>
          <p>If the button doesn't work, you can copy and paste this link into your browser:</p>
          <p style="word-break: break-all; color: #666;">{{verificationLink}}</p>
          <p>This link will expire in 24 hours.</p>
          <p>Best regards,<br>The LUNA SEN Regulator Team</p>
        </div>
      </div>
    `
  },
  'password-reset': {
    subject: 'Reset your LUNA SEN Regulator password',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #ff69b4, #7ad7f0); padding: 20px; text-align: center;">
          <h1 style="color: white; margin: 0;">LUNA SEN Regulator</h1>
        </div>
        <div style="padding: 30px; background: #f9f9f9;">
          <h2>Password Reset Request</h2>
          <p>Hello {{firstName}},</p>
          <p>We received a request to reset your password. Click the button below to reset it:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="{{resetLink}}" style="background: linear-gradient(135deg, #ff69b4, #7ad7f0); color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block;">Reset Password</a>
          </div>
          <p>If you didn't request this password reset, please ignore this email.</p>
          <p>This link will expire in 1 hour.</p>
          <p>Best regards,<br>The LUNA SEN Regulator Team</p>
        </div>
      </div>
    `
  },
  'account-approved': {
    subject: 'Your LUNA SEN Regulator account has been approved',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #ff69b4, #7ad7f0); padding: 20px; text-align: center;">
          <h1 style="color: white; margin: 0;">LUNA SEN Regulator</h1>
        </div>
        <div style="padding: 30px; background: #f9f9f9;">
          <h2>Account Approved!</h2>
          <p>Hello {{firstName}},</p>
          <p>Great news! Your LUNA SEN Regulator account has been approved. You can now access all features of the platform.</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="{{loginLink}}" style="background: linear-gradient(135deg, #ff69b4, #7ad7f0); color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block;">Sign In Now</a>
          </div>
          <p>Welcome to the LUNA SEN Regulator community!</p>
          <p>Best regards,<br>The LUNA SEN Regulator Team</p>
        </div>
      </div>
    `
  },
  'compliance-notification': {
    subject: 'Compliance Update - LUNA SEN Regulator',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #ff69b4, #7ad7f0); padding: 20px; text-align: center;">
          <h1 style="color: white; margin: 0;">LUNA SEN Regulator</h1>
        </div>
        <div style="padding: 30px; background: #f9f9f9;">
          <h2>Compliance Update</h2>
          <p>Hello {{firstName}},</p>
          <p>{{message}}</p>
          <p>Please log in to your account to view full details and take any required action.</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="{{dashboardLink}}" style="background: linear-gradient(135deg, #ff69b4, #7ad7f0); color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block;">View Dashboard</a>
          </div>
          <p>Best regards,<br>The LUNA SEN Regulator Team</p>
        </div>
      </div>
    `
  }
};

// Send email function
const sendEmail = async ({ to, subject, template, data, html, text }) => {
  try {
    let emailContent = {};

    if (template && emailTemplates[template]) {
      const templateData = emailTemplates[template];
      emailContent.subject = subject || templateData.subject;
      emailContent.html = replaceTemplateVariables(templateData.html, data);
    } else {
      emailContent.subject = subject;
      emailContent.html = html;
      emailContent.text = text;
    }

    const mailOptions = {
      from: `"LUNA SEN Regulator" <${emailConfig.auth.user}>`,
      to,
      ...emailContent
    };

    const result = await transporter.sendMail(mailOptions);
    console.log('Email sent successfully:', result.messageId);
    return result;
  } catch (error) {
    console.error('Email sending failed:', error);
    throw error;
  }
};

// Replace template variables
const replaceTemplateVariables = (template, data) => {
  let html = template;
  for (const [key, value] of Object.entries(data)) {
    const regex = new RegExp(`{{${key}}}`, 'g');
    html = html.replace(regex, value);
  }
  return html;
};

// Send bulk emails
const sendBulkEmail = async (recipients, emailData) => {
  const results = [];
  
  for (const recipient of recipients) {
    try {
      const result = await sendEmail({
        ...emailData,
        to: recipient.email,
        data: { ...emailData.data, ...recipient.data }
      });
      results.push({ email: recipient.email, success: true, messageId: result.messageId });
    } catch (error) {
      results.push({ email: recipient.email, success: false, error: error.message });
    }
  }
  
  return results;
};

// Test email configuration
const testEmailConfig = async () => {
  try {
    await transporter.verify();
    console.log('✅ Email configuration is valid');
    return true;
  } catch (error) {
    console.error('❌ Email configuration error:', error);
    return false;
  }
};

module.exports = {
  sendEmail,
  sendBulkEmail,
  testEmailConfig,
  emailTemplates
};
