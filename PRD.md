# Product Requirement Document (PRD)

## Project Name: GetDone
**Subtitle**: A One-Stop PWA Platform for Service Booking, Workforce Recruitment, and Local Employment Opportunities
**Status**: Draft / Proposal
**Author**: Antigravity (AI Coding Assistant)
**Date**: June 11, 2026

---

## 1. Executive Summary & Vision

The gig economy and local services sector suffer from fragmented communication, unreliable matching, and high search costs. Customers struggle to find trusted professionals for quick, short-term work (e.g., AC repair, catering, photography), while skilled workers find it difficult to gain visibility, verify their credentials, and build a consistent client base.

**GetDone** bridges this gap as a Progressive Web Application (PWA). It provides a unified platform where a user can seamlessly act as both a **hirer (Client)** and a **provider (Worker/Business)** from a single, verified account. By integrating smart bidding, real-time messaging, booking management, ratings, secure payments, and identity verification, GetDone builds a trusted ecosystem for local services and short-term employment.

---

## 2. Key Problem vs. Solution Mapping

| Key Problem | GetDone Solution |
| :--- | :--- |
| **Trust & Security Issues**: Hard to verify credentials or trust short-term workers. | **User Verification Module**: KYC/identity document submission reviewed by Admins with a visual verification badge. |
| **Account Fragmentation**: Need separate accounts to hire and to seek work. | **Unified User Account**: Toggle-free dual role (Hire and Work) within a single profile. |
| **Informal Matching**: Inefficient booking via word-of-mouth or social media. | **Smart Bidding System**: Clients post custom needs; providers bid with quotes, timelines, and descriptions. |
| **Lack of Project Clarity**: Misunderstandings regarding scope, schedule, or price. | **Real-Time Conversations & Chat**: Built-in chat automatically created when a bid is short-listed or accepted. |
| **Payment Insecurity**: Risk of unpaid work or incomplete services. | **Secure Escrow Payments**: Integration with Razorpay holding/securing funds during "In Progress" states. |
| **Fragmented Booking Progress**: No clear milestone tracker. | **Bookings Module**: Status workflow tracker (Pending -> Accepted -> In Progress -> Completed -> Cancelled). |

---

## 3. Target Audience & Roles

### 3.1 Registered User
A single account type that covers both behaviors:
* **As a Client (Hirer)**:
  * Browse the service marketplace.
  * Post custom requirements (e.g., "Need AC repair today").
  * Receive, compare, and accept bids from providers.
  * Pay for bookings and track progress.
  * Rate and review service providers.
* **As a Provider (Worker/Freelancer/Business)**:
  * Showcase capabilities by creating service listings and portfolios.
  * Browse client-posted requirements.
  * Submit detailed proposals/bids with custom pricing and timelines.
  * Manage booking requests and service delivery.
  * Earn reputation through reviews and admin verification badges.

### 3.2 Administrator (Admin)
Platform governors who manage the marketplace:
* Verify user identity documents.
* Moderate service listings, requirement posts, and reviews.
* Manage disputes between clients and providers.
* Manage service categories.
* Access analytics and system reports.

---

## 4. Module-by-Module Functional Specifications

```mermaid
graph TD
    User([Unified User Account]) --> Hire[Hire Module]
    User --> Work[Work Module]
    Hire --> PostReq[Post Requirements]
    Hire --> SearchServ[Search Service Listings]
    Work --> CreateList[Create Service Listings]
    Work --> BrowseReq[Browse Requirements]
    
    PostReq --> Bidding{Smart Bidding System}
    BrowseReq --> Bidding
    
    Bidding -->|Bid Accepted| Chat[Conversation Module]
    Chat --> Booking[Bookings Module]
    Booking --> Pay[Razorpay Payment Integration]
    Booking --> Complete[Service Completion]
    Complete --> Review[Ratings & Reviews Module]
    
    User --> Profile[Profile & KYC Verification]
    Admin([Admin Module]) -->|Moderates / Verifies| User
```

### 4.1 Unified User Account & Profile Module
* **Registration/Authentication**: Email/Password and social OAuth logins.
* **Profile Management**: Profile picture, bio, contact details, service location (geo-coordinates and address text).
* **Role Fluidity**: Single dashboard displaying client and provider activities side-by-side or toggled, sharing the same wallet, identity verification status, and ratings.
* **Verification (KYC)**:
  * Form to upload identification (Aadhaar, PAN, Passport, or Business Registration).
  * State tracker: `Unverified` -> `Pending Verification` -> `Verified` OR `Rejected`.
  * Rejection reason displayed to user for resubmission.

### 4.2 Hire Module (Client-Side)
* **Search & Browse Marketplace**:
  * Search bar with auto-suggestions.
  * Category-based navigation (e.g., Electronics, Cleaning, Catering, Logistics).
  * Filters: Price range, provider rating, distance (geographical radius), verification status.
* **Service Requirement Posting**:
  * Form fields: Title, category, detailed description, budget range (or hourly rate), location (with map selector), date/time of service, and attachment uploads (e.g., photos of broken appliances).
* **Bid Comparison Dashboard**:
  * View list of bids received for a specific requirement.
  * Compare provider ratings, bid prices, suggested completion dates, and proposals.
  * Actions: "Shortlist", "Decline", "Message", or "Accept & Pay".

### 4.3 Work Module (Provider-Side)
* **Service Listings Creator**:
  * Create listings containing: Title, category, service description, pricing structure (Fixed Price / Hourly Rate), portfolio image gallery, and typical availability calendar.
* **Browse Requirements**:
  * Feed of customer requirements matching the provider's skills and location radius.
  * Filter by category, budget, distance, and post date.
* **Bid Submission Tool**:
  * Form fields: Bid price, expected completion timeline, detailed proposal message, and optional attachment of references.

### 4.4 Smart Bidding System
* **Bid States**: `Submitted` -> `Shortlisted` (opens chat) -> `Accepted` (initiates booking) OR `Rejected`.
* **Dynamic Editing**: Providers can modify bids before acceptance (e.g., if scope changes during chat discussions).

### 4.5 Conversation Module
* **Access Control**: Active chat rooms are automatically provisioned only after a bid is shortlisted or a booking request is initiated.
* **Features**:
  * Real-time text messaging.
  * File sharing (images, PDF invoices, location pins).
  * Integration of booking milestones directly into the chat feed (e.g., "Provider marked job as In Progress").

### 4.6 Bookings Module & Lifecycle
Tracks the state of service execution:
1. **Pending**: Client has accepted the bid/listing but payment is pending, or provider is confirming availability.
2. **Accepted / Paid (Escrowed)**: Booking is scheduled, and payment is secured in the platform's system.
3. **In Progress**: Provider has checked in at the location or started the task.
4. **Completed**: Provider marks the task done, client verifies it, and payment is released.
5. **Cancelled**: Booking is cancelled before start (cancellation policy applies).

```mermaid
stateDiagram-v2
    [*] --> Pending : Bid Accepted / Request Placed
    Pending --> Accepted : Provider Accepts / Payment Secured
    Pending --> Cancelled : Client/Provider Cancels
    Accepted --> In_Progress : Provider Commences Work
    Accepted --> Cancelled : Cancelled (Refund Policy applies)
    In_Progress --> Completed : Provider Completes & Client Confirms
    In_Progress --> Disputed : Dispute Raised (Admin resolves)
    Disputed --> Completed : Refund Adjusted / Released
    Disputed --> Cancelled : Refund Issued to Client
    Completed --> [*]
    Cancelled --> [*]
```

### 4.7 Secure Payments (Razorpay Integration)
* **Deposit**: Secure payments via Razorpay API checkout supporting Cards, UPI, Netbanking, and Wallets.
* **Escrow Mechanism**: Funds are captured and held securely. The platform releases funds to the provider's bank account once both parties mark the booking as `Completed`.
* **Platform Fee**: Configurable percentage commission deducted from the payout before transfer to the provider.

### 4.8 Ratings & Reviews Module
* **Double-Sided Reviews**:
  * Client rates Provider on: Quality of work, punctuality, communication.
  * Provider rates Client on: Clear requirements, payment speed, politeness.
* **Aggregated Scores**: Updates average rating scores on user profiles in real-time.

### 4.9 Real-Time Notifications
* **Channels**: In-app indicator, browser push notifications, and email alerts.
* **Triggers**:
  * New Bid received on Requirement.
  * Bid Selected / Shortlisted.
  * Booking Status changed (Accepted, In Progress, Completed, Cancelled).
  * New chat message.
  * Payment success / Refund updates.
  * Document verification success or rejection.

### 4.10 Progressive Web App (PWA) Requirements
* **Installability**: Web App Manifest (`manifest.json`) configuration with responsive icons (192x192, 512x512).
* **Offline Access**: Service Worker implementation using Workbox:
  * Cache-First strategy for static shells (JS, CSS, HTML assets, Google Fonts).
  * Network-First/Stale-While-Revalidate strategy for service feeds.
  * Offline fallback screen for network loss.
* **Background Sync**: Stash chat messages and bid submissions offline, delivering them when connection is restored.

### 4.11 Admin Monitoring & Moderation Module
* **User Management**: Search users, toggle activation status, ban fraudulent users.
* **Verification Queue**: View uploaded ID documents, compare details, and click "Approve" (grant verified badge) or "Reject" (trigger rejection reason notification).
* **Content Moderation**: Review flag reports on offensive listings, inappropriate requirement descriptions, or spam reviews.
* **Dispute Resolver**: Review chat history and client/provider claims for disputed bookings, with actions to release funds to the provider, refund the client, or split.
* **Analytics Dashboard**: Real-time graphs for: Total active users, daily/monthly booking volume, total revenue generated, Razorpay transaction history, and category demand.

---

## 5. Technical Architecture

### 5.1 Technology Stack Recommendation
* **Frontend**: React (SPA) or Next.js with Vite for high performance, tailwindcss or custom CSS design tokens.
* **Backend**: Node.js with Express.js (REST API + WebSockets for messaging).
* **Database**: PostgreSQL (Relational schema ensures booking integrity and financial tracking) OR MongoDB (flexible listings/requirements details). PostgreSQL is recommended for payment ledgering and explicit status relations.
* **Hosting**: Vercel/Netlify for Frontend, AWS/DigitalOcean/Heroku for Backend Node server, Managed database.
* **Payment Gateway**: Razorpay standard checkout + Razorpay Route (for payouts/vendor splitting).

### 5.2 Page Routing Structure (Frontend)
```
/                         -> Landing Page (Services Marketplace browse, CTAs)
/auth                     -> Combined Register & Login Screen
/dashboard                -> Unified Control Panel (My Jobs, My Services, Wallet summary)
/profile                  -> Profile Settings & Verification Uploads
/services/create          -> Form to list a new service
/services/:id             -> Detailed view of a service listing with Booking CTA
/requirements/post        -> Form to post a client job need
/requirements/:id         -> View requirement detail, bids received, and bid submission
/bookings/:id             -> Milestones tracker, payment info, receipt download
/chat/:bookingId          -> Chat interface between client and provider
/admin                    -> Admin landing (Analytics overview)
/admin/verifications      -> Verification workflow dashboard
/admin/disputes           -> Ticket resolution dashboard
```

---

## 6. Database Schema & Data Models (PostgreSQL Recommendation)

### 6.1 Users Table (`users`)
Holds identity and authentication metadata.
```sql
CREATE TYPE user_role AS ENUM ('user', 'admin');
CREATE TYPE verify_status AS ENUM ('unverified', 'pending', 'verified', 'rejected');

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(20) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    profile_pic_url TEXT,
    bio TEXT,
    location_address TEXT,
    location_lat DECIMAL(9,6),
    location_lng DECIMAL(9,6),
    role user_role DEFAULT 'user',
    verification_status verify_status DEFAULT 'unverified',
    verification_document_url TEXT,
    verification_notes TEXT,
    average_rating DECIMAL(3,2) DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### 6.2 Service Listings Table (`services`)
Offers created by providers.
```sql
CREATE TABLE services (
    id SERIAL PRIMARY KEY,
    provider_id INT REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(100) NOT NULL,
    pricing_type VARCHAR(20) DEFAULT 'fixed', -- 'fixed' or 'hourly'
    price DECIMAL(10,2) NOT NULL,
    availability_schedule JSONB, -- stores working days/hours
    portfolio_images TEXT[], -- array of image URLs
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### 6.3 Requirements Table (`requirements`)
Jobs posted by clients.
```sql
CREATE TYPE req_status AS ENUM ('open', 'assigned', 'closed');

CREATE TABLE requirements (
    id SERIAL PRIMARY KEY,
    client_id INT REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(100) NOT NULL,
    budget DECIMAL(10,2) NOT NULL,
    service_date TIMESTAMP WITH TIME ZONE NOT NULL,
    location_address TEXT NOT NULL,
    location_lat DECIMAL(9,6),
    location_lng DECIMAL(9,6),
    status req_status DEFAULT 'open',
    attachments TEXT[], -- array of photo URLs
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### 6.4 Bids Table (`bids`)
Bids placed by providers on client requirements.
```sql
CREATE TYPE bid_status AS ENUM ('pending', 'shortlisted', 'accepted', 'rejected');

CREATE TABLE bids (
    id SERIAL PRIMARY KEY,
    requirement_id INT REFERENCES requirements(id) ON DELETE CASCADE,
    provider_id INT REFERENCES users(id) ON DELETE CASCADE,
    bid_price DECIMAL(10,2) NOT NULL,
    timeline_days INT NOT NULL,
    proposal_description TEXT NOT NULL,
    status bid_status DEFAULT 'pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(requirement_id, provider_id) -- one bid per requirement per provider
);
```

### 6.5 Bookings Table (`bookings`)
Represents the actual transaction and schedule contract.
```sql
CREATE TYPE booking_status AS ENUM ('pending', 'accepted', 'in_progress', 'completed', 'cancelled', 'disputed');
CREATE TYPE pay_status AS ENUM ('unpaid', 'escrowed', 'released', 'refunded');

CREATE TABLE bookings (
    id SERIAL PRIMARY KEY,
    client_id INT REFERENCES users(id) ON DELETE CASCADE,
    provider_id INT REFERENCES users(id) ON DELETE CASCADE,
    service_id INT REFERENCES services(id) ON DELETE SET NULL, -- optional, if booked from listing
    requirement_id INT REFERENCES requirements(id) ON DELETE SET NULL, -- optional, if booked via bid
    status booking_status DEFAULT 'pending',
    total_price DECIMAL(10,2) NOT NULL,
    razorpay_order_id VARCHAR(100),
    razorpay_payment_id VARCHAR(100),
    payment_status pay_status DEFAULT 'unpaid',
    scheduled_start TIMESTAMP WITH TIME ZONE,
    actual_start TIMESTAMP WITH TIME ZONE,
    actual_end TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### 6.6 Messages Table (`messages`)
Stores communication.
```sql
CREATE TABLE messages (
    id SERIAL PRIMARY KEY,
    booking_id INT REFERENCES bookings(id) ON DELETE CASCADE,
    sender_id INT REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    file_attachment_url TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### 6.7 Reviews Table (`reviews`)
Maintains reviews and reputation feedback.
```sql
CREATE TABLE reviews (
    id SERIAL PRIMARY KEY,
    booking_id INT REFERENCES bookings(id) ON DELETE CASCADE,
    reviewer_id INT REFERENCES users(id) ON DELETE CASCADE,
    reviewee_id INT REFERENCES users(id) ON DELETE CASCADE,
    rating INT CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### 6.8 Notifications Table (`notifications`)
Tracks alerts sent to users.
```sql
CREATE TYPE notification_type AS ENUM ('bid', 'booking', 'message', 'payment', 'review', 'verification');

CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    type notification_type NOT NULL,
    content TEXT NOT NULL,
    reference_id INT, -- links to specific booking_id, bid_id, etc.
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

---

## 7. Key Workflows & User Journeys

### 7.1 "Post-to-Hire" Workflow (Bidding Model)
1. **Client** posts a requirement for catering with budget, locations, and photos.
2. **Providers** in the matching category browse requirements and submit proposals (price, timeline).
3. **Client** receives notifications, compares bids, and decides to shortlist provider "A".
4. System creates a **Booking** in `Pending` state and establishes a **Conversation Channel**.
5. Client and Provider align on details via Chat. Provider adjusts bid if needed.
6. Client clicks "Hire", completing **Razorpay standard payment checkout**.
7. Payment captured -> Booking state transitions to `Accepted` (funds held in platform escrow).
8. At the scheduled time, provider updates state to `In Progress`.
9. Upon successful completion, provider requests completion. Client clicks "Confirm Delivery".
10. Booking transitions to `Completed`. Payout is released to Provider. Both exchange reviews.

### 7.2 "Browse-to-Book" Workflow (Service Listing Model)
1. **Provider** creates a Service Listing for AC repair at $50 fixed fee.
2. **Client** searches listings, finds the service, and clicks "Book Now".
3. Client inputs date/time and makes payment.
4. Booking is created in `Pending` state.
5. Provider receives request, clicks "Accept Booking", shifting state to `Accepted`.
6. Workflow follows execution, confirmation, payout release, and ratings.

---

## 8. Premium UI/UX Design System Specifications

### 8.1 Visual Brand Guidelines
To ensure a modern, premium design that avoids the look of a basic "MVP", the application will enforce the following aesthetic variables:
* **Palette**: Dark Mode prioritized, using rich slate colors paired with neon/emerald highlights.
  * *Primary Color*: HSL Emerald/Teal (`hsl(162, 76%, 40%)`) - signifies work, trust, and currency.
  * *Secondary/Background*: Rich Dark Slate (`hsl(222, 47%, 11%)`) and Slate-Gray card background (`hsl(223, 47%, 16%)`).
  * *Accent Gold*: HSL gold/amber (`hsl(45, 100%, 50%)`) for ratings and verified status.
* **Typography**: Outfit/Inter Google Font for geometric clean layout.
* **Design Accents**: High-blur background panels (glassmorphism), subtle gradients on buttons, scale/grow micro-animations on interactive cards, and zero-flicker skeleton loaders.

### 8.2 Layout Wireframe Concepts

#### Home Screen / Discover
```
+-----------------------------------------------------------+
| [GD Logo]        [Search services or jobs...]    (Avatar) |
+-----------------------------------------------------------+
|  Categories:  (A/C)  (Plumbing)  (Catering)  (Events)     |
+-----------------------------------------------------------+
|  [ TOGGLE: HIRE MODE / WORK MODE ]                        |
+-----------------------------------------------------------+
|  CLIENT FEED (Hire)        |  PROVIDER MARKETPLACE (Work) |
|  - Post Custom Requirement |  - Explore Top Listings      |
|  - Browse incoming bids    |  - Create Service Profile    |
|  - Manage current jobs     |  - Pitch / Submit Bid        |
+-----------------------------------------------------------+
|  Quick Actions:                                           |
|  [ Post a Job Requirement ]      [ List a Service Listing ]|
+-----------------------------------------------------------+
```

---

## 9. Verification & Manual Testing Plan

To confirm the successful implementation of the platform:
1. **User Role Verification**: Test user register -> toggle role views -> ensure client requirements do not clash with provider listing features in user dashboards.
2. **Bidding Engine**: Place a requirement, submit multiple bids, and verify price/timeline data binds perfectly. Verify notifications are generated.
3. **Escrow Payments Integration**: Trigger test transactions with Razorpay sandbox keys and inspect booking table state transitions.
4. **Offline Capability (PWA)**: Build and run Chrome dev tools in offline mode to verify the page loads using caches and queues offline actions.
5. **Admin Monitoring**: Verify admin authentication, view uploaded mock verification PDFs, approve them, and confirm "Verified Badge" is visible on the client/provider user profile immediately.
