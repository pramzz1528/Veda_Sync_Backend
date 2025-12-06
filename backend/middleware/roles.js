// backend/middleware/roles.js

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: 'Unauthorized: Login required' });
      }
      console.log('User role:', req.user);

      const userRole = req.user.role
      console.log(userRole,'userRole');
      

      if (!userRole) {
        return res.status(403).json({ message: 'No role found on user' });
      }

      if (allowedRoles.includes(userRole)) {
        return next();
      }

      return res.status(403).json({ message: 'Access denied: Insufficient permissions' });
    } catch (err) {
      console.error('requireRole error:', err);
      return res.status(500).json({ message: 'Server error' });
    }
  };
}

module.exports = { requireRole };
