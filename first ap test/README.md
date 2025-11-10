# Virgil's Plumbing Service App

- Frontend: Vite + React (TypeScript), holographic HUD + radar.
- Backend: Express + Prisma (PostgreSQL).

## Backend (PostgreSQL)
```bash
cd backend
copy .env.example .env  # set DATABASE_URL to your Neon/Render PG url
npm ci
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

## Frontend
```bash
cd ../frontend
copy .env.example .env   # VITE_API_BASE_URL=http://localhost:4000
npm ci
npm run dev -- --host
```

Open on iPhone (same Wi‑Fi): http://YOUR_PC_IP:5173 and Add to Home Screen.