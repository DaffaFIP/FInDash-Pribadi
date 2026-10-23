# FInDash-Pribadi — Project Documentation

Personal financial tracking dashboard and analytics application built with **React 19**, **Vite 8**, **Tailwind CSS v4**, **Firebase (Auth & Firestore)**, and a **Streaming AI Financial Assistant** powered by **Google Gemini**.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [Architecture Overview](#3-architecture-overview)
4. [Project Structure](#4-project-structure)
5. [Feature Inventory](#5-feature-inventory)
6. [Authentication & Authorization](#6-authentication--authorization)
7. [Database Documentation](#7-database-documentation)
8. [API & AI Service Documentation](#8-api--ai-service-documentation)
9. [Environment Variables](#9-environment-variables)
10. [Local Development Guide](#10-local-development-guide)
11. [Data Migration & Seeding Scripts](#11-data-migration--seeding-scripts)
12. [Common Development Workflows](#12-common-development-workflows)
13. [Important Design Decisions](#13-important-design-decisions)

---

## 1. Project Overview

### What This Application Does

**FInDash-Pribadi** is a comprehensive personal finance tracking and budgeting platform designed to record, categorize, visualize, and analyze personal financial flows in Indonesian Rupiah (IDR).

Key capabilities include:

- **Dual-Stream Ledger (Expense & Income)**: Log and manage both expenses and incomes with title, custom category, amount formatted in IDR, and WIB-standardized dates.
- **Centralized Offline-First State**: Instant optimistic UI updates backed by Firestore cache and a localStorage-based offline mutation queue (`OfflineQueue.js`), which automatically re-synchronizes when back online.
- **Dynamic Master Categories**: Create, color-code, customize, and edit custom spending categories per user.
- **Multi-View Analytics & Trends**:
  - **Ledger Summary**: Net monthly cashflow (`totalIncome - totalExpense`) with monthly navigation controls.
  - **Interactive Charts**: Income vs Expense timeline comparisons (`FinanceChart.jsx`), category spending trends (`CategoryChart.jsx`), and a 10×10 proportional category breakdown grid (`Doughnut.jsx`).
  - **Financial Calendar**: WIB-aware monthly calendar view (`Calendar.jsx`) showing daily income/expense markers, compact IDR badges (e.g. `38rb`, `9.4 jt`), and day-level transaction inspect modal.
- **AI Financial Assistant**: A real-time conversational advisor (`AIChat.jsx`) leveraging **Google Gemini** via Server-Sent Events (SSE). It streams live reasoning/thought processes followed by concise financial analysis grounded in the user's latest transaction history.
- **Mobile-First UX**: Responsive mobile navigation with a floating action button (FAB) triggering a bottom sheet (`QuickAddSheet.jsx`) for quick expense/income logging on touch devices.
- **Data Portability**: Full two-way Excel (`.xlsx`) data export and import for both Expense and Income ledgers.

### Main Business Purpose & Users

The application is tailored for personal financial health management. Data is user-scoped via Firebase Authentication UID, ensuring each authenticated user maintains an isolated ledger, personal category presets, and private AI chat context.

---

## 2. Technology Stack

### Frontend

| Technology | Version | Purpose | Source |
|---|---|---|---|
| **React** | `^19.2.6` | UI framework with Concurrent Mode & modern hooks | `package.json` |
| **Vite** | `^8.0.12` | Next-generation frontend tooling and bundler | `package.json`, `vite.config.js` |
| **react-router-dom** | `^7.15.1` | Client-side routing and protected route guards | `package.json`, `src/App.jsx` |
| **Tailwind CSS v4** | `^4.3.3` | Utility-first styling via `@tailwindcss/vite` | `vite.config.js`, `src/index.css` |
| **Recharts** | `^3.8.1` | Responsive chart visualizations (Line, Cartesian, Tooltips) | `src/pages/FinanceChart.jsx`, `src/pages/CategoryChart.jsx` |
| **Lucide React** | `^1.16.0` | UI icon suite across mobile and desktop navigation | `package.json` |
| **FontAwesome Free** | `^7.3.0` | Category icon support | `package.json`, `src/main.jsx` |
| **XLSX (SheetJS)** | `^0.18.5` | Excel (.xlsx) workbook export and multi-sheet import | `src/pages/DataExportImport.jsx` |
| **react-markdown** | `^10.1.0` | Markdown rendering for streaming AI responses | `src/pages/AIChat.jsx` |
| **remark-gfm** | `^4.0.1` | GitHub Flavored Markdown support (tables, lists) | `src/pages/AIChat.jsx` |
| **Firebase JS SDK** | `^12.13.0` | Client-side Auth and Firestore with offline cache | `src/firebase.js` |

### Backend & Serverless

| Technology | Version | Purpose | Source |
|---|---|---|---|
| **Express** | `^5.2.1` | Local development backend for AI orchestration | `server/server.js` |
| **Google Gemini API** | `v1beta` | Generative AI completions (`gemini-3.5-flash-lite`) via OpenAI-compatible endpoint | `server/server.js`, `api/ask.js` |
| **Firebase Admin SDK** | `^13.10.0` | Server-side credentials and Firestore access | `server/package.json` |
| **Axios** | `^1.16.1` | Streaming HTTP client for server-side Gemini requests | `server/server.js` |
| **express-rate-limit** | `^8.5.2` | IP-based request rate limiting (30 req/min) | `server/server.js` |
| **CORS** | `^2.8.6` | Cross-Origin Resource Sharing handling | `server/server.js` |
| **Vercel Serverless** | Node.js | Edge-deployed serverless function with SSE streaming | `api/ask.js`, `vercel.json` |

---

## 3. Architecture Overview

### High-Level Architecture

```mermaid
flowchart TD
    subgraph Client["React 19 SPA (Browser)"]
        UI["UI Layer\n(Pages, Modals, QuickAddSheet)"]
        CTX["FirestoreContext\n(Centralized State & Auto Sync)"]
        QUEUE["OfflineQueue\n(localStorage Cache & Retry)"]
        AUTH_CLIENT["Firebase Auth Client"]
        FS_CLIENT["Firestore Client SDK"]
        
        UI --> CTX
        CTX <--> QUEUE
        CTX --> FS_CLIENT
        UI --> AUTH_CLIENT
    end

    subgraph FirebaseServices["Google Firebase Cloud"]
        F_AUTH["Firebase Authentication\n(Email & Password)"]
        F_STORE["Cloud Firestore NoSQL\n(expense, income, mastercategory)"]
    end

    subgraph AIService["AI Assistant Subsystem"]
        subgraph LocalDev["Local Development"]
            EXP_SRV["Express Server (:3001)\n(Memory Map, Token Guard)"]
        end
        subgraph Production["Production Deployment"]
            VERCEL_FN["Vercel Serverless\n(/api/ask)"]
        end
        GEMINI["Google Gemini API\n(generativelanguage.googleapis.com)"]
    end

    AUTH_CLIENT <--> F_AUTH
    FS_CLIENT <--> F_STORE
    
    UI -- "Local AI (SSE)" --> EXP_SRV
    UI -- "Production AI (SSE)" --> VERCEL_FN
    EXP_SRV --> GEMINI
    VERCEL_FN --> GEMINI
```

### Data Flow & Offline Sync Lifecycle

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant App as React UI
    participant Ctx as FirestoreContext
    participant Q as OfflineQueue (localStorage)
    participant FS as Cloud Firestore

    U->>App: Submits transaction (Expense / Income)
    App->>Ctx: addExpense(data) / addIncome(data)

    alt Browser is Online
        Ctx->>FS: addDoc(collection, data)
        FS-->>Ctx: Realtime snapshot update
        Ctx-->>App: UI re-renders with committed record
    else Browser is Offline
        Ctx->>Q: addToQueue({ id, type, collection, data, status: 'pending' })
        Ctx-->>App: Optimistic update with _pending: true flag
        App-->>U: Shows item with 'pending' badge & StatusBanner
        Note over Ctx,FS: Network reconnects (online event triggered)
        Ctx->>Q: Read pending queue items
        loop For each queued item
            Ctx->>FS: setDoc / updateDoc / deleteDoc
            FS-->>Ctx: Acknowledged
            Ctx->>Q: removeFromQueue(item.id)
        end
        Ctx-->>App: Clears pending state & updates status banner
    end
```

### Streaming AI Request Sequence

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant Chat as AIChat.jsx
    participant API as AI Service (Express / Vercel)
    participant Gemini as Google Gemini API

    U->>Chat: Asks: "Berapa total belanja makanan bulan ini?"
    Chat->>API: POST /ask-ai (with question & transaction context)
    API->>Gemini: POST /chat/completions (stream=true)
    
    loop Server-Sent Events (SSE)
        Gemini-->>API: Stream chunks (delta reasoning & delta content)
        API-->>Chat: data: {"type":"reasoning", "text":"..."}
        Chat-->>U: Live thinking process rendered
        API-->>Chat: data: {"type":"content", "text":"..."}
        Chat-->>U: Incremental answer rendered via ReactMarkdown
    end

    API-->>Chat: data: {"type":"done", "content":"..."}
    Chat-->>U: Finished rendering response
```

---

## 4. Project Structure

```
FInDash-Pribadi/
├── api/                                # Vercel Serverless Functions
│   ├── ask.js                          #   Production AI endpoint (Gemini API + SSE streaming)
│   └── package.json                    #   Serverless function metadata
├── docs/                               # Architecture and Feature Specifications
│   └── superpowers/                    #   Design docs and implementation plans
│       ├── plans/                      #     Execution checklists (calendar, mobile UI)
│       └── specs/                      #     Detailed UI/UX specifications
├── public/                             # Public static assets
│   ├── favicon.svg
│   └── icons.svg
├── scripts/                            # Operational & Migration Utilities
│   ├── migrate-category.mjs            #   Firestore batch data migration script
│   └── seed-mastercategory.mjs         #   Default categories seeding script
├── server/                             # Express.js Backend (Local AI orchestration)
│   ├── package.json                    #   Backend dependencies
│   ├── server.js                       #   Express API: /init-ai, /ask-ai (SSE), /provider
│   └── serviceAccountKey.json          #   Firebase Admin credentials
├── src/                                # React Frontend Application
│   ├── components/                     #   Reusable Shared UI Components
│   │   ├── MobileBottomNav.jsx         #     Mobile bottom tab navigation with FAB (+)
│   │   ├── QuickAddSheet.jsx           #     Accessible slide-up drawer for rapid logging
│   │   └── Spinner.jsx                 #     Loading indicator component
│   ├── context/                        #   Application State & Data Layer
│   │   ├── FirestoreContext.jsx        #     Realtime Firestore listener, CRUD, offline sync
│   │   └── OfflineQueue.js             #     localStorage FIFO queue for pending offline writes
│   ├── hooks/                          #   Custom React Hooks
│   │   └── useModalA11y.js             #     A11y hook (Escape to close, focus trapping)
│   ├── pages/                          #   Application Routes & Major Feature Screens
│   │   ├── AddData.jsx                 #     Full transaction entry page (Income / Expense)
│   │   ├── AIChat.jsx                  #     Streaming AI Financial Assistant interface
│   │   ├── Analytics.jsx               #     Consolidated financial analysis hub
│   │   ├── Calendar.jsx                #     WIB-aware financial calendar view
│   │   ├── CategoryChart.jsx           #     Category expense time-series trends (Recharts)
│   │   ├── ChangePassModal.jsx         #     User password change overlay
│   │   ├── DataExportImport.jsx        #     Excel (.xlsx) import/export component
│   │   ├── DeleteModal.jsx             #     Delete confirmation dialog with a11y support
│   │   ├── Doughnut.jsx                #     10x10 proportional category breakdown grid
│   │   ├── EditCategory.jsx            #     Category creator & editor modal with color picker
│   │   ├── EditModal.jsx               #     Transaction edit dialog
│   │   ├── ErrorBoundary.jsx           #     React error boundary fallback screen
│   │   ├── ExpenseList.jsx             #     Searchable, filterable, paginated expense table
│   │   ├── FinanceChart.jsx            #     Income vs Expense comparison chart (Recharts)
│   │   ├── Header.jsx                  #     Monthly ledger summary card & month selector
│   │   ├── Home.jsx                    #     Main dashboard (Ledger summary + transactions)
│   │   ├── IncomeList.jsx              #     Searchable, filterable, paginated income table
│   │   ├── Login.jsx                   #     Auth screen & account profile/settings dashboard
│   │   ├── MasterCategory.jsx          #     Category manager (CRUD with color & icons)
│   │   ├── ProtectedRoute.jsx          #     Route authentication wrapper
│   │   └── SuccessModal.jsx            #     Feedback dialog for successful actions
│   ├── utils/                          #   Utility Functions
│   │   └── time.js                     #     WIB (UTC+7) timezone date normalizers
│   ├── App.jsx                         #   Root component: routing, auth state, layout
│   ├── firebase.js                     #   Client Firebase SDK initialization
│   ├── index.css                       #   Tailwind CSS v4 stylesheet (@import "tailwindcss")
│   └── main.jsx                        #   React application DOM mounting entrypoint
├── .env                                # Root environment configuration (Frontend + Server)
├── .gitignore                          # Git file exclusion rules
├── eslint.config.js                    # ESLint 9/10 flat configuration
├── FileTree.md                         # Reference project file map
├── index.html                          # Vite HTML entry template
├── package.json                        # Root npm manifest & scripts
├── vercel.json                         # Vercel deployment & SPA route rewrite configuration
└── vite.config.js                      # Vite build & Tailwind plugin configuration
```

---

## 5. Feature Inventory

| Feature | Description | Entry Point | Key Files |
|---|---|---|---|
| **User Authentication** | Email/Password login, logout, and auth state persistence via Firebase Auth | `/login` | `src/pages/Login.jsx`, `src/firebase.js`, `src/pages/ProtectedRoute.jsx` |
| **Password Management** | Direct in-app password update dialog using Firebase credential reauthentication | Settings in `/login` | `src/pages/ChangePassModal.jsx` |
| **Monthly Ledger Summary** | Real-time calculation of Total Expense, Total Income, and Net Balance with month navigation controls | `/home` | `src/pages/Header.jsx`, `src/context/FirestoreContext.jsx` |
| **Add Transaction** | Full-form transaction recording supporting both Expense and Income, category picker, IDR currency masking, and date selection | `/adddata` | `src/pages/AddData.jsx`, `src/pages/SuccessModal.jsx` |
| **Quick Add Sheet** | Mobile-first bottom drawer accessible via FAB (+) button with auto-focusing amount input and fast submit | Any screen (Mobile) | `src/components/QuickAddSheet.jsx`, `src/components/MobileBottomNav.jsx` |
| **Expense Ledger** | Paginated table of expenses with full-text search, date-range filters, category filter, sorting, editing, and deletion | `/home` | `src/pages/ExpenseList.jsx`, `src/pages/EditModal.jsx`, `src/pages/DeleteModal.jsx` |
| **Income Ledger** | Dedicated table for incoming revenue tracking with search, date filters, sorting, inline edit, and delete | `/home` | `src/pages/IncomeList.jsx` |
| **Financial Calendar** | Monthly calendar displaying daily income/expense indicators, formatted values (`38rb`, `9.4 jt`), and day click inspect drawer | `/calendar` | `src/pages/Calendar.jsx`, `src/utils/time.js` |
| **Financial Trend Chart** | Comparison line chart of Expenses vs Incomes over customizable time windows (7d, 30d, thisMonth, all-time) | `/analytics` | `src/pages/FinanceChart.jsx` |
| **Category Trend Chart** | Multi-line trend chart showing expenses per category with dynamic color association and category toggling | `/analytics` | `src/pages/CategoryChart.jsx` |
| **Category Distribution Grid** | 10×10 visual proportional breakdown grid representing category spending percentages | `/analytics` | `src/pages/Doughnut.jsx` |
| **Master Category Manager** | Create, update, and delete custom spending categories with color picker and icon presets | Settings in `/login` | `src/pages/MasterCategory.jsx`, `src/pages/EditCategory.jsx` |
| **Excel Export & Import** | Export transactions to multi-sheet Excel file (`FinDash-Data.xlsx`) and import `.xlsx` records back into Firestore | Settings in `/login` | `src/pages/DataExportImport.jsx` |
| **AI Financial Advisor** | Streaming conversational assistant with real-time reasoning and Markdown tables, grounded in transaction data | `/ai` | `src/pages/AIChat.jsx`, `server/server.js`, `api/ask.js` |
| **Offline Data & Queue** | Optimistic mutations with localStorage queuing and automatic background replay upon network reconnection | App-wide | `src/context/FirestoreContext.jsx`, `src/context/OfflineQueue.js` |
| **WIB Time Standardization** | Guarantees consistent date handling under Western Indonesia Time (UTC+7) across all timezones | App-wide | `src/utils/time.js` |
| **Modal Accessibility** | Traps focus inside open dialogs and enables closing via the `Escape` key | All modals | `src/hooks/useModalA11y.js` |
| **Dark Mode Ready** | Comprehensive dark mode styling with Tailwind `dark:` variants across components | App-wide | `src/index.css`, `index.html` |

---

## 6. Authentication & Authorization

### Authentication Architecture

Authentication is powered by **Firebase Authentication** using email and password credentials.

1. **State Persistence**: On initial load, `onAuthStateChanged` in [App.jsx](file:///E:/FInDash-Pribadi/src/App.jsx) detects existing sessions and provides the authenticated `user` object to [FirestoreProvider](file:///E:/FInDash-Pribadi/src/context/FirestoreContext.jsx).
2. **Route Guarding**: All operational routes (`/home`, `/adddata`, `/calendar`, `/analytics`, `/ai`) are guarded by [ProtectedRoute.jsx](file:///E:/FInDash-Pribadi/src/pages/ProtectedRoute.jsx). Unauthenticated requests redirect automatically to `/login`.
3. **Data Isolation**: All Firestore queries strictly scope data using the authenticated user's unique identifier:
   ```javascript
   query(collection(db, "expense"), where("uid", "==", user.uid))
   ```
4. **Password Updates**: Users can update their credentials in [ChangePassModal.jsx](file:///E:/FInDash-Pribadi/src/pages/ChangePassModal.jsx), which prompts for their current password, reauthenticates the user, and applies `updatePassword`.

---

## 7. Database Documentation

### Database Type & Design

The application utilizes **Cloud Firestore** in serverless NoSQL mode. Documents are partitioned across three primary collections:

```mermaid
erDiagram
    USERS {
        string uid PK "Firebase Auth UID"
        string email "User email address"
    }

    EXPENSE {
        string id PK "Auto-generated document ID"
        string uid FK "User UID owner"
        string title "Item name / transaction title"
        number amount "Cost in IDR"
        string category "Name matching mastercategory"
        timestamp Date "Transaction date (WIB)"
    }

    INCOME {
        string id PK "Auto-generated document ID"
        string uid FK "User UID owner"
        string title "Income source title"
        number amount "Earned amount in IDR"
        timestamp Date "Transaction date (WIB)"
    }

    MASTERCATEGORY {
        string id PK "Auto-generated document ID"
        string uid FK "User UID owner"
        string name "Category display name"
        string color "Hex color code (#4F46E5)"
        string icon "Optional icon identifier"
    }

    USERS ||--o{ EXPENSE : owns
    USERS ||--o{ INCOME : owns
    USERS ||--o{ MASTERCATEGORY : defines
```

### Collection Schemas

#### 1. `expense` Collection

| Field | Type | Required | Description |
|---|---|---|---|
| `uid` | `string` | Yes | Firebase Auth UID of the record owner |
| `title` | `string` | Yes | Description of expense (e.g. `"Makan Siang"`) |
| `amount` | `number` | Yes | Expense amount in Indonesian Rupiah |
| `category` | `string` | Yes | Category name linked to `mastercategory` |
| `Date` | `Timestamp` / `Date` | Yes | Date of expenditure |

#### 2. `income` Collection

| Field | Type | Required | Description |
|---|---|---|---|
| `uid` | `string` | Yes | Firebase Auth UID of the record owner |
| `title` | `string` | Yes | Income source name (e.g. `"Gaji Bulanan"`) |
| `amount` | `number` | Yes | Income amount in Indonesian Rupiah |
| `Date` | `Timestamp` / `Date` | Yes | Date income was received |

#### 3. `mastercategory` Collection

| Field | Type | Required | Description |
|---|---|---|---|
| `uid` | `string` | Yes | Firebase Auth UID of the owner |
| `name` | `string` | Yes | Category display label (e.g. `"Pangan"`, `"Transport"`) |
| `color` | `string` | Yes | Hex color value for charts (e.g. `"#4F46E5"`) |
| `icon` | `string` | No | FontAwesome or icon class identifier |

### Offline Queue Item Schema (`OfflineQueue.js`)

When an action occurs without network connectivity, mutations are buffered in `localStorage` under `findash_offline_queue`:

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Client-generated unique mutation identifier (`client_...`) |
| `type` | `"add" \| "update" \| "delete"` | Operation type |
| `collection` | `"expense" \| "income" \| "mastercategory"` | Target Firestore collection |
| `data` | `object` | Mutation payload |
| `docId` | `string` | Firestore document ID (pre-allocated for additions) |
| `status` | `"pending" \| "syncing" \| "failed"` | Synchronization lifecycle state |
| `retryCount` | `number` | Retry attempts counter (up to 3 before marking failed) |
| `createdAt` | `number` | Unix timestamp of offline creation |

---

## 8. API & AI Service Documentation

### AI Architecture

The AI subsystem provides natural language analysis of the user's spending habits. It uses **Google Gemini** (`gemini-3.5-flash-lite`) via an OpenAI-compatible SSE streaming endpoint.

- **Local Development**: Proxied through Express backend at `http://localhost:3001`.
- **Production (Vercel)**: Proxied through Serverless edge function at `/api/ask`.

### Endpoints

#### Express Server (`server/server.js`) — Localhost :3001

##### `POST /init-ai`
Initializes per-user memory context by ingesting the latest user transaction records.
- **Request Body**: `{ "transactions": [{ "title": "...", "amount": 10000, "type": "expense", "category": "Pangan", "date": "..." }] }`
- **Response**: `{ "success": true, "message": "AI initialized" }`

##### `POST /ask-ai`
Streams the AI's reasoning and response for a given question using Server-Sent Events (SSE).
- **Request Body**: `{ "question": "Berapa pengeluaran terbesar saya?" }`
- **SSE Stream Output**:
  - `data: {"type": "reasoning", "text": "Analyzing transactions..."}`
  - `data: {"type": "content", "text": "Pengeluaran terbesar Anda adalah..."}`
  - `data: {"type": "done", "content": "...", "reasoning": "...", "provider": "gemini", "model": "gemini-3.5-flash-lite"}`

##### `GET /provider`
Inspect active provider and configured Gemini model.
- **Response**: `{ "provider": "gemini", "model": "gemini-3.5-flash-lite" }`

---

#### Vercel Serverless Function (`api/ask.js`) — Production

##### `POST /api/ask`
Stateless SSE streaming function for production deployments on Vercel.
- **Request Body**: `{ "messages": [{ "role": "system"|"user", "content": "..." }] }`
- **Headers**:
  - `Content-Type: text/event-stream; charset=utf-8`
- **Stream Output**: Emits identical `reasoning`, `content`, and `done` SSE events directly from Google Gemini.

---

## 9. Environment Variables

The project uses a unified root `.env` file that configures both the frontend Vite build and the local Express server.

### Configuration Reference

```env
# ==========================================
# Frontend Firebase Web Configuration (Vite)
# ==========================================
VITE_FIREBASE_API_KEY=AIzaSy...
VITE_FIREBASE_AUTH_DOMAIN=findash-pribadi.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=findash-pribadi
VITE_FIREBASE_STORAGE_BUCKET=findash-pribadi.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=1234567890
VITE_FIREBASE_APP_ID=1:1234567890:web:...

# ==========================================
# AI Service Configuration
# ==========================================
# Local development AI URL (leave blank in production to use relative /api/ask)
VITE_AI_API_URL=http://localhost:3001

# Google Gemini API Key (Required for server and serverless AI)
GEMINI_API_KEY=AIzaSy...

# Gemini Model Selection (default: gemini-3.5-flash-lite)
GEMINI_MODEL=gemini-3.5-flash-lite

# ==========================================
# Firebase Admin Credentials (Server)
# ==========================================
FIREBASE_PROJECT_ID=findash-pribadi
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-...@findash-pribadi.iam.gserviceaccount.com
# Optional: inline private key JSON string if not using serviceAccountKey.json file
# FIREBASE_SERVICE_ACCOUNT={"type":"service_account",...}

# Optional: CORS allowed origin (defaults to http://localhost:5173)
CORS_ORIGIN=http://localhost:5173
```

---

## 10. Local Development Guide

### Prerequisites

- **Node.js**: v18.0.0 or higher
- **npm**: v9.0.0 or higher
- **Firebase Project**: Firestore and Email/Password Auth enabled
- **Google Gemini API Key**: From [Google AI Studio](https://aistudio.google.com/)

### Step-by-Step Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/DaffaFIP/FInDash-Pribadi.git
   cd FInDash-Pribadi
   ```

2. **Install frontend and backend dependencies**:
   ```bash
   npm install
   cd server && npm install && cd ..
   ```

3. **Configure environment variables**:
   Create or verify your `.env` file in the root directory using the template shown in [Section 9](#9-environment-variables). Ensure `GEMINI_API_KEY` and Firebase credentials are filled.

4. **Add Firebase Admin Service Account Key (for local AI)**:
   Place your Firebase service account JSON file at `server/serviceAccountKey.json`.

5. **Start the development servers**:
   ```bash
   npm run dev
   ```
   This runs both the Vite frontend server on `http://localhost:5173` and the Express AI backend on `http://localhost:3001` concurrently.

### Useful NPM Scripts

| Command | Action |
|---|---|
| `npm run dev` | Installs server deps and starts Vite + Express concurrently |
| `npm run dev:fe` | Starts frontend Vite dev server only (`:5173`) |
| `npm run dev:server` | Starts Express AI server only (`:3001`) |
| `npm run build` | Compiles production assets into `dist/` |
| `npm run preview` | Previews production build locally |
| `npm run lint` | Runs ESLint analysis across the repository |
| `npm run migrate:category` | Executes category migration script |

---

## 11. Data Migration & Seeding Scripts

The project includes standalone utility scripts in `scripts/` to seed initial data and migrate legacy records without requiring external tools:

### 1. Seeding Master Categories (`scripts/seed-mastercategory.mjs`)

Seeds the default Indonesian financial categories for a user (`Pangan`, `Transport`, `Internet`, `Gadget`, `Buku`, `Olahraga`, `Hiburan`, `Lainnya`) with pre-assigned color codes directly via Firestore REST API:

```bash
node scripts/seed-mastercategory.mjs
```

### 2. Category Migration (`scripts/migrate-category.mjs`)

Scans documents in the `expense` collection and patches legacy category names (e.g. migrating legacy `"Jajan"` records to `"Pangan"`):

```bash
npm run migrate:category
# or
node scripts/migrate-category.mjs
```

---

## 12. Common Development Workflows

### Adding a New Screen or Route

1. Create your component in `src/pages/MyFeature.jsx`.
2. Wrap with standard layout styling (`min-h-screen bg-slate-100 dark:bg-slate-900 p-3 sm:p-6`).
3. Register the route in [src/App.jsx](file:///E:/FInDash-Pribadi/src/App.jsx):
   ```jsx
   <Route
     path="/my-feature"
     element={
       <ProtectedRoute user={user}>
         <MyFeature user={user} />
       </ProtectedRoute>
     }
   />
   ```
4. Add desktop nav link in the `<nav>` section and mobile icon in [src/components/MobileBottomNav.jsx](file:///E:/FInDash-Pribadi/src/components/MobileBottomNav.jsx).

### Consuming and Mutating Ledger Data

Do not invoke Firebase Firestore methods directly in UI components. Instead, consume the centralized context hook:

```jsx
import { useFirestore } from "../context/FirestoreContext";

export default function MyComponent() {
  const { 
    expense, 
    income, 
    mastercategory, 
    isOnline, 
    addExpense, 
    deleteExpense 
  } = useFirestore();

  // Access data
  const expenses = expense.data;
  const isLoading = expense.loading;

  // Perform mutations (works seamlessly online and offline)
  const handleCreate = async () => {
    await addExpense({
      title: "Kopi",
      amount: 25000,
      category: "Pangan",
      Date: new Date(),
    });
  };
}
```

---

## 13. Important Design Decisions

### 1. Centralized React Context (`FirestoreContext`) vs External State Library
- **Decision**: Implemented `FirestoreProvider` using native React Context with realtime Firestore `onSnapshot` listeners and `getDocs` cache.
- **Rationale**: Eliminates the overhead and bundle size of Redux or Zustand while solving redundant network fetches across components. All ledger calculations (totals, calendar markers, charts) derive reactively from a single source of truth.

### 2. Offline-First Architecture with Local Storage Queue
- **Decision**: Developed `OfflineQueue.js` for queuing mutations during network dropouts, paired with Firestore's `enableNetwork` and `disableNetwork` lifecycle handlers.
- **Rationale**: Financial tracking apps are frequently used on mobile connections in transit. Users can log expenses with zero latency, even offline; transactions receive an optimistic UI state and automatically flush to Firestore when connectivity returns.

### 3. Tailwind CSS v4 with Vite Integration
- **Decision**: Migrated from legacy CDN scripts to native Tailwind CSS v4 via `@tailwindcss/vite` and `@import "tailwindcss";`.
- **Rationale**: Eliminates runtime script overhead, enables tree-shaking and production bundle optimization, and simplifies dark mode support (`dark:` selector styling) without complex configuration files.

### 4. Google Gemini API with Server-Sent Events (SSE)
- **Decision**: Standardized on Google Gemini (`gemini-3.5-flash-lite`) using SSE streaming for both local Express development and production Vercel serverless deployment.
- **Rationale**: Provides fast, cost-effective inference with native streaming capability. Users observe live thinking/reasoning before the final answer arrives, creating an engaging, responsive chat experience.

### 5. Western Indonesia Time (WIB) Standardization
- **Decision**: Centralized timezone calculations under `src/utils/time.js` (`todayWIB()`, `nowWIB()`).
- **Rationale**: Personal expense date calculations often suffer off-by-one errors when users travel or when servers evaluate UTC timestamps. Normalizing to UTC+7 guarantees date consistency across calendar displays, monthly aggregates, and chart groupings.

---

## License & Credits

- Developed and maintained by **Daffa Faadihilah** ([daffafip.my.id](https://daffafip.my.id)).
- Created for personal financial tracking and analytics.
