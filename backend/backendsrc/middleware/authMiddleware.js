const jwt = require('jsonwebtoken');

module.exports = function requireAuth(req, res, next) {
  const match = /^Bearer (\S+)$/i.exec(req.get('Authorization') || '');
  if (!match) return res.status(401).json({ message: 'Sign in to continue.' });

  try {
    const claims = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof claims.sub !== 'string' || !/^[a-f0-9]{24}$/i.test(claims.sub)) {
      return res.status(401).json({ message: 'Invalid session. Sign in again.' });
    }
    req.userId = claims.sub;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired session. Sign in again.' });
  }
};
