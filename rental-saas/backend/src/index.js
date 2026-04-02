const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { testConnection } = require('./database/connection');

// Cargar variables de entorno
dotenv.config();

// Importar rutas
const authRoutes = require('./routes/auth');
const equipmentRoutes = require('./routes/equipment');
const rentalsRoutes = require('./routes/rentals');
const paymentsRoutes = require('./routes/payments');

// Crear aplicación Express
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Rutas de la API
app.use('/api/auth', authRoutes);
app.use('/api/equipment', equipmentRoutes);
app.use('/api/rentals', rentalsRoutes);
app.use('/api/payments', paymentsRoutes);

// Ruta de health check
app.get('/api/health', async (req, res) => {
  const dbConnected = await testConnection();
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    database: dbConnected ? 'connected' : 'disconnected',
    version: '1.0.0',
  });
});

// Ruta raíz
app.get('/', (req, res) => {
  res.json({
    message: 'Rental SaaS API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      equipment: '/api/equipment',
      rentals: '/api/rentals',
      payments: '/api/payments',
      health: '/api/health',
    },
  });
});

// Manejo de rutas no encontradas
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejo de errores global
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Error interno del servidor',
  });
});

// Iniciar servidor
const startServer = async () => {
  try {
    // Verificar conexión a la base de datos
    const dbConnected = await testConnection();
    
    if (!dbConnected) {
      console.warn('⚠️  La base de datos no está disponible. El servidor iniciará pero las operaciones DB fallarán.');
    }

    app.listen(PORT, () => {
      console.log(`
╔════════════════════════════════════════════╗
║     Rental SaaS API - Server Running       ║
╠════════════════════════════════════════════╣
║  Port: ${PORT}                                
║  Database: ${dbConnected ? '✓ Connected' : '✗ Disconnected'}                   
║  Environment: ${process.env.NODE_ENV || 'development'}                         
╚════════════════════════════════════════════╝

Endpoints disponibles:
  - POST   /api/auth/register
  - POST   /api/auth/login
  - GET    /api/equipment
  - POST   /api/equipment
  - GET    /api/rentals
  - POST   /api/rentals
  - GET    /api/rentals/calendar
  - GET    /api/payments
  - POST   /api/payments
  - GET    /api/payments/summary
      `);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

module.exports = app;
