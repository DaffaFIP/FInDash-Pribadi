# Calendar Transaction Page Design

## Goal

Add a protected Calendar page that lets the user choose a date and view that day's income and expense transactions in one read-only list.

## Scope

- Add a new `/calendar` route.
- Display a monthly calendar with previous/next month controls.
- Select today by default.
- Show expense and income indicators on calendar dates.
- Show selected-date totals for expense, income, and net balance.
- Show a combined read-only transaction table on desktop and transaction cards on mobile.
- Add Calendar links to desktop and mobile navigation.
- Reuse `FirestoreContext`; do not add a Firestore collection, field, query, or dependency.

## Approaches Considered

### Dedicated Calendar page (selected)

Create a focused page that reads the already-loaded `expense.data` and `income.data`, normalizes both types, and renders the calendar and selected-day list. This avoids importing CRUD-oriented list components that contain filters, pagination, and edit/delete behavior not needed here.

### Reuse existing list components

Add date-filter and read-only props to `ExpenseList` and `IncomeList`. This reduces new table markup but makes a combined list difficult and adds unrelated conditional behavior to large components.

### Query Firestore by calendar period

Fetch data for the visible month or selected date. This could reduce client-side data for very large datasets, but would add query/loading complexity, possible Firestore index requirements, and additional interaction with the existing offline context. It is unnecessary for the current application.

## Architecture

Create `src/pages/Calendar.jsx` as a protected page. Keep calendar rendering, selected-date state, normalization, grouping, and selected-day presentation in this page unless a small helper is clearly reusable.

The page consumes:

- `expense.data`, `expense.loading`, and `expense.error`
- `income.data`, `income.loading`, and `income.error`

The route is wrapped in `ProtectedRoute` in `App.jsx`. The desktop navbar, `MobileHeader` title map, and `MobileBottomNav` receive a Calendar entry.

## Calendar Behavior

- Initial selected date is the user's local current date.
- Initial visible month is the month containing the selected date.
- Previous and next controls move the visible month by one month.
- When changing month, preserve the selected day number when valid; otherwise select the first day of the new month.
- Dates outside the visible month may be rendered as muted leading/trailing cells for calendar continuity, but they are not selectable as transactions for the visible month.
- Today has a distinct outline when it is not selected.
- The selected date has the primary blue fill.
- A red indicator means at least one expense exists for that date; a green indicator means at least one income exists.

## Transaction Data and Display

Normalize the two context arrays into one presentation shape:

- Expense: `type: "expense"`, category from the document, negative red amount.
- Income: `type: "income"`, category label `Income`, positive green amount.

Group and filter dates using local calendar components so a Firestore timestamp does not shift to a neighboring day because of UTC formatting. The selected date list is sorted newest-first, matching the context's existing date ordering.

The selected-day summary shows:

- Total expense
- Total income
- Net (`income - expense`)

The desktop table columns are `Title`, `Date`, `Category`, `Type`, and `Amount`. Mobile uses equivalent cards. No edit or delete action is shown on this page.

If no transactions match the selected date, show a clear empty state. The state is not an error.

## Loading and Error Handling

- While either transaction collection is loading, show a calendar/table loading state.
- If either context exposes an error, show a page-level error message using the existing visual language.
- A missing or invalid transaction date is ignored for calendar grouping rather than crashing the page.
- Existing offline status behavior remains handled by `StatusBanner`; the Calendar page continues to display cached data supplied by the context.

## Responsive Design

- Desktop uses a two-column layout: calendar and selected-day transaction panel.
- Small screens stack the calendar above the transaction panel.
- Desktop transactions use a horizontally scrollable table if needed.
- Mobile transactions use cards so titles, metadata, and signed amounts remain readable.
- Styling follows the existing slate/indigo Tailwind visual language and does not add a CSS dependency.

## Verification

Run `npm run lint` and `npm run build` after implementation. Manually verify:

- `/calendar` redirects when unauthenticated and loads when authenticated.
- Today is selected initially.
- Month navigation and date selection update indicators, summary, and list.
- Expense-only, income-only, mixed, and empty dates render correctly.
- Loading/error/offline cached states remain understandable.
- Desktop and mobile navigation links mark the Calendar page active.
- Desktop table and mobile cards are readable at their respective sizes.
