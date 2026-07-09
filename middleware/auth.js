const jwt = require('jsonwebtoken');

// Reads the JWT from the httpOnly cookie set at login/register.
function getToken(req) {
  if (req.cookies && req.cookies.token) return req.cookies.token;
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7);
  return null;
}

// Requires a valid, logged-in user. Responds 401 if missing/invalid.
function requireAuth(req, res, next) {
  const token = getToken(req);
  if (!token) return res.status(401).json({ error: 'Not authenticated. Please log in.' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload; // { id, name, email }
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
  }
}

// Attaches req.user if a valid token is present, but doesn't block the request otherwise.
function attachUserIfPresent(req, res, next) {
  const token = getToken(req);
  if (!token) return next();
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    // ignore invalid token for optional auth routes
  }
  next();
}

module.exports = { requireAuth, attachUserIfPresent };
