const jwt = require('jsonwebtoken');

// Middleware para verificar autenticación y extraer tenant_id
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Token de acceso requerido' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    
    // Extraer tenant_id del token o header
    req.tenantId = req.headers['x-tenant-id'] || decoded.tenant_id;
    
    if (!req.tenantId) {
      return res.status(400).json({ error: 'Tenant ID requerido' });
    }
    
    next();
  } catch (error) {
    console.error('Token verification error:', error);
    return res.status(403).json({ error: 'Token inválido o expirado' });
  }
};

// Middleware para verificar roles
const authorizeRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'No autorizado' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'No tienes permisos suficientes' });
    }

    next();
  };
};

// Middleware para validar que el usuario pertenece al tenant
const validateTenantAccess = async (req, res, next) => {
  const { query } = require('./database/connection');
  
  try {
    const result = await query(
      'SELECT id FROM users WHERE id = $1 AND tenant_id = $2',
      [req.user.id, req.tenantId]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({ error: 'Acceso denegado a este tenant' });
    }

    next();
  } catch (error) {
    console.error('Tenant validation error:', error);
    return res.status(500).json({ error: 'Error validando acceso' });
  }
};

module.exports = {
  authenticateToken,
  authorizeRole,
  validateTenantAccess,
};
