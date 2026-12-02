const User = require('../models/User');

async function update(req, res) {
  const { name, sensitivity } = req.body || {};
  if (typeof name !== 'string' || !name.trim() || name.length > 120 ||
      !['high', 'medium', 'low'].includes(sensitivity)) {
    return res.status(400).json({ message: 'Enter a name and a valid alert sensitivity.' });
  }
  const user = await User.findByIdAndUpdate(req.userId, { name: name.trim(), sensitivity }, {
    returnDocument: 'after', runValidators: true,
  });
  if (!user) return res.status(401).json({ message: 'Account no longer exists.' });
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role, sensitivity: user.sensitivity } });
}

module.exports = { update };
