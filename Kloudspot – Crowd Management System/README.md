# Kloudspot Crowd Management System

An Angular single-page dashboard for monitoring venue occupancy, visitor trends, demographics, alerts, and entry/exit records.

## Run locally

```bash
npm install
npm start
```

Open `http://localhost:4200` and sign in with the assessment demo account:

- `test@test.com`
- `1234567890`

## Included

- Responsive login screen with guarded routes
- Overview dashboard with occupancy, footfall, dwell time, demographics, zone capacity, and activity alerts
- Crowd entries table with visitor search and pagination
- Service boundaries ready for the assessment API and Socket.IO events
- Production build configuration via Angular CLI

## Backend integration

The app is connected to the supplied staging backend. `AuthService` calls `/api/auth/login`, the interceptor attaches the JWT to protected requests, and `AnalyticsService` loads sites, dashboard analytics, paginated entries, previous-day comparisons, and Socket.IO `live-occupancy`/`alert` events.

The staging analytics server can take several seconds to respond and may return gateway timeouts. The dashboard loads metrics independently so one slow endpoint does not cancel the others.

Build for deployment with:

```bash
npm run build
```
