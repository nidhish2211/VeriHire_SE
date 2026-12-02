const express = require('express');
const cors = require('cors');
const { rateLimit } = require('express-rate-limit');
const authRoutes = require('./routes/authRoutes');
const verificationRoutes = require('./routes/verificationRoutes');
const profileRoutes = require('./routes/profileRoutes');

const app = express();
const origins = (process.env.FRONTEND_ORIGINS || 'http://localhost:5173').split(',').map(value => value.trim());
app.disable('x-powered-by');
const proxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);
if (Number.isInteger(proxyHops) && proxyHops > 0) app.set('trust proxy', proxyHops);
app.use(cors({ origin: origins }));
app.use(express.json({ limit: '128kb' }));
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: { message: 'Too many account requests. Try again later.' },
  standardHeaders: 'draft-8',
  legacyHeaders: false,
}), authRoutes);
app.use('/api/verifications', verificationRoutes);
app.use('/api/profile', profileRoutes);
app.use((req, res) => res.status(404).json({ message: 'Route not found.' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error.status || (error.name?.startsWith('Mongo') || error.name === 'MongooseError' ? 503 : 500);
  const messages = {
    400: 'Invalid request body.',
    413: 'Request body is too large.',
    503: 'A required service is unavailable. Try again shortly.',
    504: 'Verification timed out. Try again shortly.',
  };
  if (status >= 500) console.error('API failure', req.method, req.route?.path, error.name, error.cause?.name);
  res.status(status).json({ message: messages[status] || 'The request could not be completed.' });
});

module.exports = app;
