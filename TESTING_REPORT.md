# PlayStation Manager - Bug Analysis Report

## Overview
Date: April 2026
Tester: Senior Software Engineer / QA
Application: PlayStation Manager v0.0.0

## Architecture Understanding
- **Electron Main Process**: Handles window management, database (SQLite3), IPC handlers
- **React Frontend**: Redux for state management, React Router for navigation
- **Database**: SQLite3 with tables for PlayStations, Sessions, Billing, Products, Debts, Invoices
- **Timer System**: Client-side useDeviceTimer hook with auto-end functionality
- **State Management**: Redux for playstations, localStorage for device state & auth

---

## Critical Bugs Found

### 1. [CRITICAL] Missing IPC Handler for getAvailablePlaystations and getUnAvailablePlaystations
**Location**: `electron/ipc.ts`
**Issue**: Constants defined in `common/constants.ts` but handlers never implemented:
- `IPC.getAvailablePlaystations`
- `IPC.getUnAvailablePlaystations`
- `IPC.createSession`

**Impact**: If any component calls these, the app will crash with "No handler registered" error.

**Fix**: Either remove unused constants or implement handlers.

### 2. [HIGH] usePlaystations.startLimitedSession and startRetroactiveSession are unused but have wrong parameters
**Location**: `src/hooks/usePlaystations.ts:93-148`
**Issue**: 
- `startLimitedSession` passes `DurationMinutes` and `SessionType` which the backend doesn't handle
- `startRetroactiveSession` passes `SessionType` which backend doesn't handle
- These functions are not used anywhere in the app

**Impact**: Dead code that could confuse future developers.

**Fix**: Remove unused functions or integrate them properly.

### 3. [HIGH] IPC.Reserve doesn't properly handle PlayersNumber validation
**Location**: `electron/ipc.ts:273-335`
**Issue**: 
```typescript
const mode = PlayersNumber >= 4 ? 4 : PlayersNumber >= 2 ? 2 : 1;
```
This logic treats 2 players as dual (2), 3 players as dual (2), 4+ as quad (4).
But the UI only allows selecting 1 or 4 players - 2 and 3 are never selectable.

**Impact**: Confusing logic that doesn't match UI capabilities.

### 4. [MEDIUM] Billing calculation doesn't account for player count (single vs dual pricing)
**Location**: `electron/ipc.ts:337-396 (End handler)`
**Issue**: Uses `calculateHourlyPrice(psRow.PlayStationType, session.PlayersNumber)` correctly, but the database stores `HourlyPrice` as a single value per device, not per mode.

**Impact**: Billing might be incorrect if pricing changes between single and dual mode.

### 5. [MEDIUM] Session timer interval cleanup issue in useDeviceTimer
**Location**: `src/hooks/useDeviceTimer.ts:63-117`
**Issue**: 
- The `activeIntervals` map prevents multiple intervals per device
- BUT: If component unmounts and remounts quickly, sessionLoaded might still be false
- The countdown auto-end logic uses a 5-second debounce but the timer keeps ticking

**Impact**: Potential memory leaks or duplicate interval issues.

### 6. [MEDIUM] DevicePage.refreshSessionCost has incorrect dependency array
**Location**: `src/pages/DevicePage.tsx:143-176`
**Issue**: The function depends on `activeSession` and `deviceId` but also uses `currentDevice` which is not in the dependency array.

**Impact**: Could cause stale closure issues where wrong device pricing is used.

### 7. [LOW] Billing calculation precision issues
**Location**: Multiple files
**Issue**: Uses `.toFixed(2)` for display but stores float in database. Potential rounding errors.

### 8. [LOW] Missing error handling in product stock adjustment
**Location**: `src/pages/DevicePage.tsx:200-224`
**Issue**: Stock is reduced before adding to order, but if addOrder fails, stock is already reduced. The rollback might also fail.

**Impact**: Inventory inaccuracy in edge cases.

### 9. [LOW] ReportsPage can make excessive API calls
**Location**: `src/pages/ReportsPage.tsx`
**Issue**: Monthly report fetches data for every day in the month (up to 31 API calls). Yearly report samples every 7 days but could still be many calls.

**Impact**: Performance degradation with large datasets.

### 10. [LOW] Debt search doesn't search by phone number
**Location**: `src/pages/DebtsPage.tsx:94-99`
**Issue**: The placeholder says "بحث بالاسم أو رقم الهاتف" (Search by name or phone) but the filter only checks customerName.

**Fix**: Add phone search:
```typescript
rows = rows.filter(
  (debt) =>
    debt.customerName.toLowerCase().includes(query) ||
    (debt.phone && debt.phone.toLowerCase().includes(query))
);
```

### 11. [LOW] AuthContext uses default credentials that don't match storage defaults
**Location**: `src/context/AuthContext.tsx`
**Issue**: Default credentials are 'admin'/'admin' but electron main.ts sets 'admin'/'password' in storage.

**Impact**: First-time users might be confused about which password to use.

### 12. [MEDIUM] Product quantity input allows negative values
**Location**: `src/pages/ProductsPage.tsx:400-408`
**Issue**: The input has min="0" but no validation prevents negative values in code.

---

## UI/UX Issues

### 13. Limited session countdown doesn't show visual indicator when ending
**Location**: `src/hooks/useDeviceTimer.ts:86-98`
**Issue**: When countdown reaches 0, the auto-end is triggered but there's no visual feedback that the session is ending.

### 14. No confirmation dialog for ending session
**Location**: `src/pages/DevicePage.tsx:360-375`
**Issue**: Clicking "End Session" immediately ends the session without confirmation. Could accidentally lose revenue.

---

## Recommendations

### Performance
1. Add database indexes for frequently queried columns (PlayStationID, SessionStatus, created_at)
2. Implement pagination for SessionsHistoryPage and DebtsPage
3. Cache reports data to reduce API calls

### Security
1. Add rate limiting for login attempts
2. Encrypt sensitive data in localStorage
3. Validate all IPC inputs more strictly

### Reliability
1. Add transaction support for multi-table operations
2. Implement retry logic for failed IPC calls
3. Add more comprehensive error logging

---

## Testing Checklist

- [x] Login with correct credentials
- [x] Login with wrong credentials  
- [ ] Start open session (count up)
- [ ] Start limited session (count down)
- [ ] Start retroactive session
- [ ] Timer updates in real time
- [ ] Auto-end when countdown reaches 0
- [ ] End session button works
- [ ] Add/edit/delete device
- [ ] Device status changes (available/busy/maintenance)
- [ ] Sidebar reflects real-time state
- [ ] Add product
- [ ] Sell product (stock decreases)
- [ ] Prevent negative stock
- [ ] Low stock alert (<=5)
- [ ] Billing calculation correct
- [ ] No billing duplication
- [ ] Add debt
- [ ] Pay debt
- [ ] Correct remaining balance
- [ ] Reports load without crash
- [ ] Reports data accurate
- [ ] Backup works
- [ ] Restore works
