# File Tree: FInDash-Pribadi

Dibuat dari `git ls-files` (file yang dilacak git). File lokal seperti `.env`
dan `server/serviceAccountKey.json` sengaja tidak dicantumkan.

```
├── api/
│   ├── admin-users.js
│   ├── ask.js
│   └── package.json
├── docs/
│   └── superpowers/
│       ├── plans/
│       │   └── 2026-08-01-calendar-page.md
│       └── specs/
│           └── 2026-08-01-calendar-page-design.md
├── public/
│   └── favicon.svg
├── scripts/
│   ├── migrate-category.mjs
│   ├── seed-mastercategory.mjs
│   └── verify-utils.mjs
├── server/
│   ├── package-lock.json
│   ├── package.json
│   └── server.js
├── src/
│   ├── components/
│   │   ├── CategoryBudgetBoard.jsx
│   │   ├── CategoryBudgetHint.jsx
│   │   ├── MobileBottomNav.jsx
│   │   ├── PrivacyNotice.jsx
│   │   ├── QuickAddSheet.jsx
│   │   ├── ResetDataModal.jsx
│   │   ├── Spinner.jsx
│   │   └── UserWhitelist.jsx
│   ├── context/
│   │   ├── FirestoreContext.jsx
│   │   ├── OfflineQueue.js
│   │   └── ThemeContext.jsx
│   ├── hooks/
│   │   └── useModalA11y.js
│   ├── pages/
│   │   ├── AIChat.jsx
│   │   ├── Analytics.jsx
│   │   ├── Calendar.jsx
│   │   ├── CategoryChart.jsx
│   │   ├── DataExportImport.jsx
│   │   ├── DeleteModal.jsx
│   │   ├── Doughnut.jsx
│   │   ├── EditCategory.jsx
│   │   ├── EditModal.jsx
│   │   ├── ErrorBoundary.jsx
│   │   ├── ExpenseList.jsx
│   │   ├── FinanceChart.jsx
│   │   ├── Header.jsx
│   │   ├── Home.jsx
│   │   ├── IncomeList.jsx
│   │   ├── Login.jsx
│   │   ├── MasterCategory.jsx
│   │   ├── ProtectedRoute.jsx
│   │   ├── SuccessModal.jsx
│   │   └── TransactionDetailModal.jsx
│   ├── utils/
│   │   ├── budget.js
│   │   ├── privacyNotice.js
│   │   └── time.js
│   ├── App.jsx
│   ├── firebase.js
│   ├── index.css
│   └── main.jsx
├── tests/
│   ├── admin-users.test.js
│   └── privacy-notice.test.js
├── .gitignore
├── eslint.config.js
├── FileTree.md
├── index.html
├── package-lock.json
├── package.json
├── README.md
├── vercel.json
└── vite.config.js
```
