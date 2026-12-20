# PARKLY — Find a Spot. Park with Ease.

PARKLY is a full-stack peer-to-peer smart parking marketplace connecting drivers seeking reliable parking in crowded neighborhoods with residential and commercial property owners monetizing unused spaces.

## Tech Stack
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, `@vis.gl/react-google-maps`, `qrcode.react`, `lucide-react`
- **Backend**: Express + Vite (`server.ts`)
- **Database**: PostgreSQL (Cloud SQL) via Drizzle ORM (`src/db/schema.ts`)
- **Authentication**: Firebase Auth (Google Sign-In) + server-signed HMAC-SHA256 & `scrypt` email/demo accounts

## Core Database Schema (`src/db/schema.ts`)
- `users`: Profiles, roles (`seeker`, `owner`, `admin`), active mode switcher, referral code & wallet credits
- `vehicles`: Saved driver vehicles & registration plates
- `parking_listings`: Locations, coordinates, dimensions, pricing (`hourly`, `daily`, `monthly`), EV/CCTV/cover flags, schedules
- `bookings`: Concurrency-safe time-window bookings with unique `PKL-XXXXX` codes, transparent fee/tax breakdown, and QR check-in timestamps
- `transactions`: Payment, owner payout, and refund ledger entries
- `reviews`, `favorites`, `messages`, `notifications`, `disputes`, `platform_settings`

## Demo Accounts
Use the **Sign In** modal's 1-click Demo Role buttons or sign in with email:
- **Driver**: `driver@parkly.demo` / `ParklyDemo@2026`
- **Space Owner**: `owner@parkly.demo` / `ParklyDemo@2026`
- **Marketplace Admin**: `admin@parkly.demo` / `ParklyDemo@2026`


## Local Setup & Development

### Prerequisites
- Node.js and npm installed.
- Git installed.

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/codesnippet-lab/PARKLY.git
   cd PARKLY
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open `http://localhost:3000` in your browser.

### Database Configuration

PARKLY supports two database modes:

- **Embedded SQLite (default):** No PostgreSQL configuration is required. When `SQL_HOST` is not set, PARKLY uses its embedded SQLite database.
- **PostgreSQL:** Set `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_DB_NAME` to connect to an external PostgreSQL database.

For PostgreSQL schema setup, also configure `SQL_ADMIN_USER` and `SQL_ADMIN_PASSWORD`, then run:

```bash
npx drizzle-kit push --config=src/db/drizzle.config.ts --force
```

### Optional Environment Variables

- `VITE_GOOGLE_MAPS_API_KEY`: Enables Google Maps functionality.
- `SESSION_SECRET`: Configures the server session signing secret. A temporary fallback is used when it is not provided.
- `DATA_DIR`: Sets the directory used to persist the embedded SQLite database.
- `PORT`: Configures the server port. Defaults to `3000`.

### Production Build

```bash
npm run build
npm start
```

To check TypeScript:

```bash
npm run lint
```

## Testing Flows
- **Driver Discovery**: Filter by city, covered bay, EV charging, 24/7 access, price, and distance across Map and List views.
- **Overlap Prevention**: Attempt booking the same listing for an overlapping time window to verify server-side transaction conflict protection (`409`).
- **Digital Pass & QR Verification**: Complete a simulated checkout to generate a `PKL-XXXXX` QR pass, then verify arrival in the Owner Studio QR terminal.
- **Admin Commission**: Update the commission percentage in the Admin Console and confirm driver checkout fee calculations and owner payout previews update immediately.
