// backend/middleware/auth.js
const jwt = require('jsonwebtoken');
const User = require('../models/User'); // adjust path if needed

// Replace with your real JWT secret (from env)
const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_here';

module.exports = async function (req, res, next) {
  try {
    console.log('AUTH MIDDLEWARE CALLED');
    // Expect header: Authorization: Bearer <token>
    const authHeader = req.headers.authorization || req.headers.Authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'Invalid token' });
    
    // verify token
    const decoded = jwt.verify(token, JWT_SECRET);
    console.log('decoded:', decoded);
    if (!decoded ) {
      return res.status(401).json({ message: 'Token verification failed' });
    }

    // Optionally fetch full user from DB (useful to get role)
    const user = await User.findById(decoded.userId).select('-password');
    if (!user) return res.status(401).json({ message: 'User not found' });

    // attach to req
    req.user = {
      _id: user._id,
      role: user.role,
      name: user.name,
      email: user.email,
    };

    next();
  } catch (err) {
    console.error('AUTH MIDDLEWARE ERROR:', err.message || err);
    return res.status(401).json({ message: 'Unauthorized', error: err.message });
  }
};
