# Calendar Transaction Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a protected, responsive `/calendar` page that selects a date and displays that day's income and expense transactions in one read-only view.

**Architecture:** Create one focused `Calendar.jsx` page that consumes the already-loaded `FirestoreContext` arrays, normalizes expense and income records into a shared presentation shape, and owns visible-month and selected-date state. Register the page in `App.jsx` and add matching desktop/mobile navigation entries; do not add Firestore queries, schema fields, dependencies, or CRUD behavior.

**Tech Stack:** React 19 JSX, `react-router-dom` v7, existing `FirestoreContext`, `lucide-react`, Tailwind CSS CDN utilities, ESLint, Vite.

## Global Constraints

- Initial selected date is the user's local current date.
- Use a combined read-only transaction table on desktop and equivalent cards on mobile.
- Use local calendar components for date grouping so Firestore timestamps do not shift across dates because of UTC formatting.
- Reuse `FirestoreContext`; do not add a Firestore collection, field, query, or dependency.
- Keep existing slate/indigo styling and existing offline `StatusBanner` behavior.
- Ignore malformed or missing transaction dates instead of crashing the page.
- No edit or delete action is shown on this page.
- Verify with `npm run lint` and `npm run build`; the repository has no test framework or test script.

---

### Task 1: Build the Calendar Page

**Files:**
- Create: `src/pages/Calendar.jsx`

**Interfaces:**
- Consumes: `useFirestore()` values `expense.data`, `expense.loading`, `expense.error`, `income.data`, `income.loading`, and `income.error`.
- Produces: default export `Calendar()` rendered by the protected route in Task 2.

- [ ] **Step 1: Define local date helpers and page state**

In `src/pages/Calendar.jsx`, use local calendar dates and keep the date state independent from Firestore query state:

```jsx
const today = new Date();
const [selectedDate, setSelectedDate] = useState(
  new Date(today.getFullYear(), today.getMonth(), today.getDate())
);
const [visibleMonth, setVisibleMonth] = useState(
  new Date(today.getFullYear(), today.getMonth(), 1)
);
```

Add helpers with explicit behavior:

- `dateKey(date)` returns `YYYY-MM-DD` from local `getFullYear()`, `getMonth() + 1`, and `getDate()` values.
- `isValidDate(value)` returns true only for a `Date` whose time is not `NaN`.
- `daysInMonth(year, month)` returns `new Date(year, month + 1, 0).getDate()`.
- `formatCurrency(value)` uses `Number(value).toLocaleString("id-ID")`.

- [ ] **Step 2: Normalize and group transaction records**

Combine the two context arrays with `useMemo` into records shaped as:

```jsx
{
  id,
  title,
  amount: Number(amount) || 0,
  Date,
  category,
  type: "expense" | "income",
  dateKey,
}
```

For expense records use the stored category and `type: "expense"`. For income records use `category: "Income"` and `type: "income"`. Skip records whose `Date` is not a valid `Date`. Build a second `useMemo` map keyed by `dateKey` so calendar indicators do not scan every transaction for every cell.

- [ ] **Step 3: Generate the visible month grid**

Create a `useMemo` list of 42 calendar cells for the visible month:

- Start at the Sunday before or on the first day of the visible month.
- Include leading and trailing cells needed to complete six weeks.
- Mark cells outside the visible month as muted and non-selectable.
- For each in-month cell, read the grouped map to render red expense and green income dots.
- Mark today with an outline and `selectedDate` with the primary blue fill.

Use buttons for selectable dates with an accessible label containing the full local date. Buttons outside the month should be non-interactive, or rendered as non-button muted cells.

- [ ] **Step 4: Implement month navigation and date selection**

Add previous/next month handlers that move `visibleMonth` by one month. Preserve the selected day number when it exists in the destination month; otherwise select the destination month's first day. Clicking an in-month cell sets `selectedDate` to that cell and keeps the visible month unchanged.

- [ ] **Step 5: Render the page and selected-date panel**

Render a responsive page using the existing slate/indigo Tailwind language:

- Page heading and a secondary `Jump to today` button that restores today as both selected date and visible month.
- Calendar card with month label, previous/next buttons, Sunday-first weekday labels, date grid, and expense/income legend.
- Selected-date panel with formatted date, expense total, income total, and net total (`income - expense`).
- A combined desktop table with `Title`, `Date`, `Category`, `Type`, and `Amount` columns.
- Mobile cards containing the same information and signed color-coded amounts.
- Empty state when the selected date has no records.
- Skeleton blocks while either expense or income is loading.
- Error message if either context has an error.

Do not include edit/delete controls. Keep all display data derived from context state so offline cached data and pending records remain visible through the existing provider.

- [ ] **Step 6: Run page-level static verification**

Run:

```text
npm run lint
```

Expected: PASS. Fix only Calendar-specific lint issues before continuing.

- [ ] **Step 7: Commit the page**

```text
git add src/pages/Calendar.jsx
git commit -m "feat: add calendar transaction page"
```

### Task 2: Register the Route and Navigation

**Files:**
- Modify: `src/App.jsx:9-17, 41-49, 158-183, 194-234`
- Modify: `src/components/MobileBottomNav.jsx:1-74`

**Interfaces:**
- Consumes: default `Calendar` export from `src/pages/Calendar.jsx`.
- Produces: authenticated `/calendar` route and active Calendar navigation entries on desktop and mobile.

- [ ] **Step 1: Add the Calendar import and route**

Import `Calendar` in `App.jsx` and add this route inside the existing `Routes` block:

```jsx
<Route
  path="/calendar"
  element={
    <ProtectedRoute user={user}>
      <Calendar />
    </ProtectedRoute>
  }
/>
```

Place it alongside the other protected application routes.

- [ ] **Step 2: Add the mobile header title**

Add `"/calendar": "Calendar"` to `titleMap` in `MobileHeader` so the mobile page header reflects the active page.

- [ ] **Step 3: Add the desktop navigation link**

Add a `Link` to `/calendar` next to the existing Home/Add Data/AI links. Match existing typography and hover classes without changing the navbar layout behavior.

- [ ] **Step 4: Add the mobile bottom navigation item**

Import the `CalendarDays` icon from `lucide-react`, add `/calendar` to the active-path check, and add a Calendar link using the same active/inactive classes as the existing navigation items. Keep the existing add FAB centered and ensure the four navigation destinations plus FAB fit the current flex layout.

- [ ] **Step 5: Run integration static verification**

Run:

```text
npm run lint
npm run build
```

Expected: both commands PASS with the new route and navigation wired.

- [ ] **Step 6: Commit route and navigation changes**

```text
git add src/App.jsx src/components/MobileBottomNav.jsx
git commit -m "feat: link calendar page in app navigation"
```

### Task 3: Manual Responsive and Behavior Verification

**Files:**
- No new files.

**Interfaces:**
- Consumes: the `/calendar` route and UI from Tasks 1-2.
- Produces: verified behavior against the approved design.

- [ ] **Step 1: Start the frontend**

Run:

```text
npm run dev:fe
```

Open the Vite URL and authenticate with an existing Firebase user.

- [ ] **Step 2: Verify protected routing and navigation**

Check that an unauthenticated visit to `/calendar` redirects to `/login`. After authentication, verify the desktop Calendar link, mobile Calendar link, mobile header title, and active navigation styling.

- [ ] **Step 3: Verify calendar behavior with real records**

Check all of these cases:

- Today is selected on first load.
- Previous and next month controls update the month.
- Changing to a shorter month preserves the day when valid and falls back to day one when invalid.
- Clicking a date updates the selected-date heading, totals, indicators, and list.
- Expense-only, income-only, mixed, and empty dates show the expected colors and empty state.
- Records near local midnight stay on the local calendar date shown by the app.

- [ ] **Step 4: Verify loading, errors, and offline data**

Confirm that loading does not render a broken table, context errors are visible, the existing offline banner remains present, and cached/pending transactions can still appear.

- [ ] **Step 5: Verify responsive layouts**

Check a desktop viewport for the two-column calendar/table layout and a mobile viewport for stacked layout, date grid readability, transaction cards, and bottom-nav clearance. Confirm no horizontal overflow except the intentionally scrollable desktop table.

- [ ] **Step 6: Run final verification**

Run:

```text
npm run lint
npm run build
```

Expected: PASS with no new warnings that indicate Calendar-specific problems.
