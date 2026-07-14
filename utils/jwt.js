const jwt = require('jsonwebtoken');

/**
 * Generate a JWT token containing user ID and role.
 */
const generateToken = (userId, role) => {
  return jwt.sign(
    { id: userId, role }, 
    process.env.JWT_SECRET || 'supersecretkey123', 
    { expiresIn: '30d' }
  );
};

/**
 * Verify JWT token and return decoded payload.
 */
const verifyToken = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET || 'supersecretkey123');
  } catch (error) {
    return null;
  }
};

/**
 * Legacy Auth Middleware (maintained for compatibility)
 */
const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access denied, token missing' });
  }
  
  const token = authHeader.split(' ')[1];
  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ error: 'Access denied, invalid token' });
  }
  
  req.user = decoded;
  next();
};

module.exports = {
  generateToken,
  verifyToken,
  authMiddleware
};
