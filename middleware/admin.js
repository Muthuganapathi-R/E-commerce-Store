const { requireAuth } = require('./auth');

function getAdminEmails() {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

function isAdminUser(user) {
  if (!user || !user.email) return false;
  const admins = getAdminEmails();
  if (admins.length === 0) return false;
  return admins.includes(String(user.email).toLowerCase());
}

// Requires a logged-in user whose email is listed in ADMIN_EMAILS.
function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (!isAdminUser(req.user)) {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    next();
  });
}

module.exports = { requireAdmin, isAdminUser, getAdminEmails };
