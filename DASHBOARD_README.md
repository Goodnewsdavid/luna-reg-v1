# LUNA Regulator™ Dashboard System

> **⚠️ DEPRECATED**: This document has been superseded by the [Consolidated System Documentation](docs/CONSOLIDATED_SYSTEM.md). Please refer to the consolidated documentation for the most up-to-date information.

## 🔐 Role-Based Access Control

The LUNA platform features four distinct portals with role-based authentication:

**Note**: This system has been consolidated with the Account Management System. See [docs/CONSOLIDATED_SYSTEM.md](docs/CONSOLIDATED_SYSTEM.md) for the complete unified system documentation.

### 1. **Super Admin Portal** (`/admin`)
**Role:** `super-admin`
**Access:** Government regulators and system administrators

**Features:**
- ✅ View and manage all centres, awarding bodies, and LLRs
- ✅ Assign inspections and EQAs (External Quality Assurance)
- ✅ Flag non-compliant centres
- ✅ Export compliance reports (PDF/CSV)
- ✅ User management across all portals
- ✅ System analytics and monitoring

**Demo Account:**
- Email: `admin@luna.gov.uk`
- Password: `admin123`

### 2. **Awarding Body Portal** (`/awarding-body`)
**Role:** `awarding-body`
**Access:** Regulated awarding organizations

**Features:**
- ✅ Submit qualifications for approval
- ✅ Upload EQA/IQA reports
- ✅ View audit history and compliance status
- ✅ Track Stripe payments and invoices (20% Ofqual uplift)
- ✅ Manage approved centres
- ✅ Qualification lifecycle management

**Demo Account:**
- Email: `ab@acme.com`
- Password: `awarding123`

### 3. **Centre Portal** (`/centre`)
**Role:** `centre`
**Access:** Educational centres and training providers

**Features:**
- ✅ Register learners and submit LLRs (Lifelong Learning Records)
- ✅ Upload policies and staff evidence (DBS, safeguarding)
- ✅ View audit reports and regulator notices
- ✅ Compliance tracking and monitoring
- ✅ Student progress management
- ✅ Assessment scheduling

**Demo Account:**
- Email: `centre@cambridge.edu`
- Password: `centre123`

### 4. **Public Portal** (`/public`)
**Role:** `public` (No authentication required)
**Access:** General public, students, employers

**Features:**
- ✅ Search approved centres
- ✅ View public audit summaries
- ✅ Download LUNA verified certificates and badges
- ✅ Qualification verification system
- ✅ Transparency reports
- ✅ Public database browsing

**Demo Account:**
- Email: `user@example.com`
- Password: `public123`

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Setup
Copy the environment template:
```bash
cp .env.example .env.local
```

### 3. Start Development Server
```bash
npm run dev
```

Visit `http://localhost:3000` to access the platform.

## 🎯 Dashboard Features

### **Real-time Metrics**
Each portal displays role-specific metrics:
- **Admin:** Total users, organizations, active audits, pending complaints
- **Awarding Body:** Active qualifications, approved centres, pending payments
- **Centre:** Student count, compliance score, pending assessments
- **Public:** Available qualifications, approved centres, awarding bodies

### **Navigation Structure**
All authenticated portals include sidebar navigation:
- 📊 Dashboard (overview and metrics)
- 📄 Learning Records (LLR management)
- 🛡️ Audits (compliance tracking)
- 💳 Payments (Stripe integration with Ofqual fees)
- 📢 Appeals (formal appeals process)
- ⚠️ Complaints (issue reporting and resolution)
- ⚙️ Settings (user and organization settings)

### **LUNA Branding**
The platform features consistent LUNA branding with diagonal gradients:

```jsx
<span className="luna-l">L</span>
<span className="luna-u">U</span>
<span className="luna-n">N</span>
<span className="luna-a">A</span>
```

Each letter has a unique gradient from blue to pink.

## 🔥 Key Components

### **Authentication System**
- Role-based access control with Firebase Auth
- Custom claims for granular permissions
- Automatic routing based on user role
- 2FA support ready for implementation

### **Dashboard Layout**
- Responsive sidebar navigation
- Header with user context and sign-out
- Role-specific metric cards
- Activity feeds and recent actions

### **Data Management**
- Real-time Firestore integration
- Custom hooks for data fetching (`useDocument`, `useCollection`)
- Optimistic updates and loading states
- Error handling and retry logic

### **Security Features**
- Route protection with `ProtectedRoute` component
- Firestore security rules with encryption
- Role-based data access patterns
- Audit logging for all actions

## 💳 Payment Integration

### **Stripe Setup**
The platform integrates Stripe with automatic 20% uplift on Ofqual fees:

```typescript
export const OFQUAL_FEES = {
  RECOGNITION_APPLICATION: 2500, // £25.00 base + 20% = £30.00
  QUALIFICATION_SUBMISSION: 480,  // £4.80 base + 20% = £5.76
  ASSESSMENT_REVIEW: 960,         // £9.60 base + 20% = £11.52
  // ... more fees
}
```

### **Invoice Generation**
- Automatic invoice creation
- PDF generation with LUNA branding
- Webhook processing for payment events
- Failed payment handling and retry logic

## 🛡️ Security & Compliance

### **Data Protection**
- End-to-end encryption for sensitive data
- GDPR compliant data handling
- Field-level encryption for PII
- Secure key management

### **Audit Trail**
- Comprehensive logging of all actions
- Tamper-proof audit records
- Compliance reporting capabilities
- Real-time monitoring and alerts

### **Access Control**
- Role-based permissions system
- Resource-level access controls
- Organization-scoped data access
- Session management and timeouts

## 🔧 Development Guide

### **Adding New Roles**
1. Update `UserRole` type in `src/lib/auth.ts`
2. Add role permissions to `ROLE_PERMISSIONS`
3. Create new portal directory under `src/app/`
4. Update `ProtectedRoute` allowedRoles arrays
5. Add role-specific metrics to `useDashboardMetrics`

### **Creating New Portal Pages**
1. Use `DashboardLayout` component for consistency
2. Wrap with `ProtectedRoute` for security
3. Include role-specific metrics with `MetricCard`
4. Add navigation links to sidebar
5. Implement real-time data with Firestore hooks

### **Customizing Metrics**
Metrics are fetched in `useDashboardMetrics` hook:

```typescript
const { metrics, loading } = useDashboardMetrics('role-name', organizationId)
```

Add new metrics by extending the switch statement in the hook.

## 📱 Responsive Design

The dashboard is fully responsive with:
- Mobile-first design approach
- Collapsible sidebar navigation
- Touch-friendly interface elements
- Adaptive layouts for all screen sizes

## 🚀 Deployment

### **Firebase Hosting**
```bash
npm run build
npm run export
firebase deploy
```

### **Environment Variables**
Required environment variables for production:
- Firebase configuration
- Stripe API keys
- SMTP settings for emails
- Encryption keys

### **Domain Setup**
Ready for `.org` or `.org.uk` domain linking with:
- HTTPS enforcement
- Security headers
- Performance optimization
- SEO meta tags

## 📊 Analytics & Monitoring

The platform includes:
- Real-time user analytics
- Performance monitoring
- Error tracking with Sentry
- Custom event logging
- Compliance reporting

## 🆘 Support & Troubleshooting

### **Common Issues**
1. **Authentication Errors:** Check Firebase configuration
2. **Permission Denied:** Verify Firestore security rules
3. **Payment Failures:** Check Stripe webhook configuration
4. **Data Not Loading:** Verify network connectivity and API keys

### **Debug Mode**
Set `NODE_ENV=development` for enhanced logging and error messages.

---

**LUNA Regulator™** - Advanced Qualifications Regulatory Platform with Role-Based Dashboards