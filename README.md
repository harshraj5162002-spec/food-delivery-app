# Food Delivery App (tier 3/4 cities and villages)

Two folders:
- `backend/`  Node.js + Express + MongoDB + Socket.io (API, live updates, AI call assistant)
- `frontend/` React + Vite (customer app, shop dashboard, rider page)

## Run on your laptop
1. Install Node.js 20 and MongoDB (or use a free MongoDB Atlas connection string)
2. Backend:
   ```
   cd backend
   npm install
   copy .env.example to .env and fill PORT, MONGO_URI, JWT_SECRET, BOT_API_KEY
   npm run seed      (optional: demo shops, menu, customer, rider. Password: demo123)
   npm run dev
   ```
3. Frontend (new terminal):
   ```
   cd frontend
   npm install
   npm run dev
   ```
4. Open http://localhost:5173 (demo QR menu: /m/sharma-dhaba-demo)

Each folder has its own README with details. Twilio, ANTHROPIC_API_KEY and hosting are needed only for the AI call assistant and going live.
