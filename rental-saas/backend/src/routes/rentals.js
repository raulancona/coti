const express = require('express');
const router = express.Router();
const rentalsController = require('../controllers/rentalsController');
const { authenticateToken } = require('../middleware/auth');

// Todas las rutas requieren autenticación
router.use(authenticateToken);

// Rutas para rentas
router.get('/', rentalsController.getAll);
router.get('/calendar', rentalsController.getCalendarEvents);
router.get('/:id', rentalsController.getById);
router.post('/', rentalsController.create);
router.patch('/:id/status', rentalsController.updateStatus);

module.exports = router;
