const jwt = require('jsonwebtoken');

function getUser(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return null;
  try { return jwt.verify(token, process.env.JWT_SECRET); } catch (e) { return null; }
}

exports.optionalAuth = (req, res, next) => { req.user = getUser(req); next(); };

exports.requireAuth = (...roles) => (req, res, next) => {
  const u = getUser(req);
  if (!u) return res.status(401).json({ error: 'Login required' });
  if (roles.length && !roles.includes(u.role)) return res.status(403).json({ error: 'Not allowed' });
  req.user = u;
  next();
};

// Forward async errors to the error handler
exports.wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
