// routes/auth.js
const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const  authMiddleware = require('../middleware/auth');

const router = express.Router();

const signToken = (user) => jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

// REGISTER (plaintext password)
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, tenant_id } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email & password required' });

    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) return res.status(409).json({ message: 'Email already registered' });

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password, // stored plain (dev only)
      role: role || 'patient',
      tenant_id: tenant_id || null
    });

    const token = signToken(user);
    const obj = user.toObject(); delete obj.password;
    res.status(201).json({ token, user: obj });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ message: 'Failed to register', error: err.message });
  }
});

// LOGIN (plaintext)
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email & password required' });

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user || user.password !== password) return res.status(401).json({ message: 'Invalid credentials' });

    if (user.isActive === false) return res.status(403).json({ message: 'Account inactive' });
console.log(user,'USER  ');
    const token = signToken(user);
    const obj = user.toObject(); delete obj.password;
    res.json({ token, user: obj });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Failed to login', error: err.message });
  }
});

// GET /auth/me
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const u = req.user;
    console.log(u,'USER ME');
    if (!u) return res.status(401).json({ message: 'Not authenticated' });
    // const obj = u.toObject(); delete obj.password;
    res.status(200).json(u);
  } catch (err) {
    console.error('Me error:', err);
    res.status(500).json({ message: 'Failed to get user', error: err.message });
  }
});

module.exports = router;
