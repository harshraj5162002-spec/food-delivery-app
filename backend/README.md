# Food Delivery Backend (Phase 1 MVP)

Node.js + Express + MongoDB + Socket.io backend for a food delivery app for tier 3/4 cities and villages.

## Run
1. Install Node 18+ and MongoDB (or use a free MongoDB Atlas URI)
2. `npm install`
3. Copy `.env.example` to `.env` and fill the values
4. `npm run dev`

## What works in Phase 1
- Register / login (customer, restaurant), JWT auth
- Restaurant profile, menu, open/closed, delivery and self pickup switches
- QR menu: `GET /api/restaurants/qr/:slug` (no login needed)
- One order endpoint for 4 channels: `app`, `qr`, `call`, `whatsapp`
- Delivery or self pickup (pickup gets a 4-digit code, no delivery fee)
- COD / UPI field, free delivery above a set amount, minimum order
- Prices always calculated on the server
- Live updates with Socket.io

## API
| Method | Path | Who |
|---|---|---|
| POST | /api/auth/register, /api/auth/login | public |
| GET | /api/restaurants?village=&pincode= | public |
| GET | /api/restaurants/qr/:slug | public (QR menu) |
| GET | /api/restaurants/:id/menu | public |
| POST | /api/restaurants | restaurant |
| PATCH | /api/restaurants/:id | owner |
| POST, PATCH | /api/restaurants/:id/menu(/:itemId) | owner |
| POST | /api/orders | app: customer login, qr: guest, call: restaurant/admin, whatsapp: x-bot-key header |
| GET | /api/orders/my | customer |
| GET | /api/orders/restaurant/:restaurantId | owner |
| GET | /api/orders/:id (?phone= for guests) | customer, owner |
| PATCH | /api/orders/:id/status | owner |

Order status flow: placed → accepted → preparing → ready → out_for_delivery → delivered (pickup orders go ready → delivered with the pickup code). Cancel is allowed until preparing.

## Socket.io events
- Customer: emit `track` with orderId, listen `order:update`
- Restaurant: emit `watch_restaurant` with `{restaurantId, token}`, listen `order:new` and `order:update`

## Example: place a QR order (no login)
```
POST /api/orders
{
  "restaurantId": "<id>", "channel": "qr", "fulfilmentType": "pickup",
  "customerName": "Ramesh", "customerPhone": "9876543210",
  "items": [{ "menuItemId": "<id>", "qty": 2, "note": "kam teekha" }]
}
```

## Next (Phase 2)
WhatsApp bot with NLP order parsing, QR image generation, rider assignment, payments.

## Tier 3/4 features (added)
- **Khata (udhaar)**: `paymentMethod: "khata"`. Shop sets a limit per customer phone (`PUT /api/khata/:restaurantId/:phone`), balance goes up with each order, shop records payment (`POST .../settle`). Customer sees dues at `GET /api/khata/my`. Not allowed for anonymous QR orders.
- **Shop types**: restaurant, dhaba, sweets, kirana, sabzi, medical (`?shopType=` filter)
- **Shop timings**: `openTime` / `closeTime` (IST), shop shows `openNow`; closed shops accept only pre-bookings
- **Pre-booking**: `scheduledFor` (30 min to 7 days ahead) for festival, shaadi and bulk orders
- **Village-wise delivery**: `deliveryZones: [{village, fee}]`, delivers only to listed villages
- **Riders**: `POST /api/restaurants/:id/riders`, assign with `PATCH /api/orders/:id/assign`, rider app routes `GET /api/orders/rider/mine` and `/rider/earnings` (earnings and cash to deposit)
- **Reorder**: `GET /api/orders/:id/reorder` returns the same cart with current prices
- **Customer cancel**: `POST /api/orders/:id/cancel` (only before the shop accepts)

## AI call assistant (phone ordering with any normal phone)
A customer calls one number and talks in Hindi. The assistant asks: restaurant name, items, delivery or pickup, address, then confirms and places the order (channel `ai_call`, payment cash).
- Flow: `/api/voice/incoming` → `restaurant` → `items` → `fulfilment` → (`village`) → `address` → `confirm`
- Press 1 on the restaurant question to hear open restaurants, press 1 on the items question to hear the menu. Works with key presses if speech is not understood.
- Setup (Twilio): buy a voice number, set "A call comes in" to `POST https://<PUBLIC_URL>/api/voice/incoming`, fill `.env` (`PUBLIC_URL`, `TWILIO_AUTH_TOKEN`, `BOT_API_KEY`, optional `ANTHROPIC_API_KEY`). For local testing use a tunnel like ngrok as `PUBLIC_URL`.
- Set `nameHi` (Hindi name) on restaurants and menu items so spoken Hindi names match.
- Safety: only Twilio-signed requests are accepted, the model's answers are checked against real menu ids, prices come from the database, and khata is not allowed on phone orders (caller ID can be faked).
