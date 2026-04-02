const express = require('express');
const router = express.Router();
const paymentsController = require('../controllers/paymentsController');
const { authenticateToken } = require('../middleware/auth');

// Todas las rutas requieren autenticación
router.use(authenticateToken);

// Rutas para pagos
router.get('/', paymentsController.getAllPayments);
router.get('/summary', paymentsController.getFinancialSummary);
router.post('/', paymentsController.createPayment);

module.exports = router;
