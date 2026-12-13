# Food Delivery Frontend (React + Vite)

Mobile-first, Hindi/English, light (no images) for slow networks.

## Run
1. Start the backend (port 5000)
2. `npm install`
3. `npm run dev` and open http://localhost:5173
   (development proxies `/api` and live updates to the backend; for production set `VITE_API_URL`)

## Screens
- **Home**: restaurants by village and shop type (dhaba, sweets, kirana, sabzi, medical)
- **Menu / cart** (`/m/:slug`, same link as the QR code): delivery or self pickup, village-wise fee, pre-booking, cash or khata
- **Track** (`/track/:id`): live status steps, pickup code, cancel before the shop accepts
- **Login / register**: customer or shop owner
- **Shop dashboard**: live orders (accept, preparing, ready, deliver with pickup code), phone order entry, menu manager, open/close switch

## Added: khata and delivery zones
- **Shop dashboard, Khata tab**: give a customer khata with a limit (by phone), see who owes what, record payments, change limits
- **Shop dashboard, Settings tab**: delivery fee, free delivery above, minimum order, opening hours, delivery or pickup on/off, and **village-wise delivery fee**
- **Customer, Khata page** (`/khata`): what I owe at each shop

## Added: order sound, riders
- **New-order sound**: tap "Turn on new-order sound" once on the Orders tab (browsers need one tap). New orders then beep and vibrate.
- **Riders tab**: create rider accounts; in Orders, delivery orders get a "Choose rider" dropdown
- **Rider page** (`/rider`): rider logs in with phone and password, sees assigned deliveries, marks picked up and delivered, and sees today's earnings and cash to hand over
