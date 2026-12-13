require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const Restaurant = require('./src/models/Restaurant');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: false })); // Twilio webhooks send form data

app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/restaurants', require('./src/routes/restaurants'));
app.use('/api/orders', require('./src/routes/orders'));
app.use('/api/khata', require('./src/routes/khata'));
app.use('/api/voice', require('./src/routes/voice'));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
app.set('io', io);

io.on('connection', (socket) => {
  // Customer tracks one order
  socket.on('track', (orderId) => socket.join(`order:${orderId}`));

  // Restaurant dashboard gets live new orders (token + ownership checked)
  socket.on('watch_restaurant', async ({ restaurantId, token } = {}) => {
    try {
      const user = jwt.verify(token, process.env.JWT_SECRET);
      const r = await Restaurant.findById(restaurantId);
      if (r && (user.role === 'admin' || String(r.owner) === user.id)) {
        socket.join(`restaurant:${restaurantId}`);
      }
    } catch (e) { /* ignore invalid token */ }
  });
});

const PORT = process.env.PORT || 5000;
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => server.listen(PORT, () => console.log(`Server running on port ${PORT}`)))
  .catch((e) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
