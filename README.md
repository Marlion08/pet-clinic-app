# S.S Pet Clinic - AI-Powered Pet Companion App

AI-powered pet companion app for pet owners and veterinary clinics.

## 🏗️ Architecture

This is a **Turborepo monorepo** with the following structure:

```
pet-clinic/
├── apps/
│   ├── user/          # Pet owner PWA (Next.js) - Port 3000
│   └── admin/         # Clinic dashboard (Next.js) - Port 3001
├── packages/
│   ├── ui/            # Shared UI components
│   ├── firebase/      # Firebase services & config
│   ├── ai/            # Gemini AI services
│   ├── types/         # Shared TypeScript types
│   ├── utils/         # Common utilities
│   └── i18n/          # Internationalization (EN/TA)
├── firebase/
│   ├── firestore.rules
│   ├── storage.rules
│   └── functions/     # Cloud Functions
└── docs/              # Feature specs & API docs
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- pnpm 9+
- Firebase CLI (`npm i -g firebase-tools`)

### Setup

1. **Clone and install dependencies:**
   ```bash
   pnpm install
   ```

2. **Configure environment:**
   ```bash
   cp .env.example .env.local
   # Fill in your Firebase config and API keys
   ```

3. **Start development servers:**
   ```bash
   # Both apps
   pnpm dev

   # User app only
   pnpm dev:user

   # Admin app only
   pnpm dev:admin
   ```

4. **Start Firebase emulators (optional):**
   ```bash
   pnpm firebase:emulators
   ```

## 📦 Packages

### `@pet-clinic/types`
Shared TypeScript type definitions for:
- Users, Pets, Consultations
- Store, Orders, Inventory
- Community, Posts, Comments

### `@pet-clinic/firebase`
Firebase client SDK services:
- Authentication (Phone OTP, Google SSO, Magic Link)
- Firestore operations (users, pets, appointments, etc.)
- Storage for media files

### `@pet-clinic/ai`
Gemini AI integration:
- Pet onboarding assistance
- AI consultations with rate limiting
- Journal analysis & health scoring
- Content generation for admin
- Semantic search capabilities

### `@pet-clinic/ui`
Shared React components:
- Button, Input, Badge, Avatar
- PetAvatar with risk color rings
- HealthScoreBadge
- Toast notifications
- Form components

### `@pet-clinic/i18n`
Internationalization:
- English (en)
- Tamil (ta)
- Extensible for more Indian languages

### `@pet-clinic/utils`
Utility functions:
- Formatting (phone, currency, date, pet age)
- Validation (phone, email, PIN code, OTP)
- Helper functions
- Constants

## 🔥 Firebase Configuration

### Project: `pet-clinic-app-86acb`

### Services:
- **Authentication**: Phone OTP + Google SSO
- **Firestore**: asia-south1 region
- **Storage**: Media files
- **Hosting**: Multi-site (user + admin)
- **Functions**: Background tasks

### Emulators:
- Auth: localhost:9099
- Firestore: localhost:8080
- Storage: localhost:9199
- Functions: localhost:5001
- Hosting: localhost:5000

## 🎯 Features Roadmap

See the planning document for the complete feature breakdown by phases:
- Phase 1: Foundation (Auth, User Registration)
- Phase 2: Pet Profiles
- Phase 3: Consultations & Appointments
- Phase 4: Journaling & Monitoring
- Phase 5: Store & Inventory
- Phase 6: Community
- Phase 7-10: Additional features

## 🚢 Deployment

### Firebase Hosting

```bash
# Build both apps
pnpm build

# Deploy to Firebase
pnpm firebase:deploy
```

### CI/CD

GitHub Actions workflow is configured for:
- Lint and type checking on PR
- Auto-deploy on merge to main

## 📄 License

Private - S.S Pet Clinic, Madurai
