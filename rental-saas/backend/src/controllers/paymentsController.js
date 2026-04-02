const { query } = require('../database/connection');

// Registrar un pago
const createPayment = async (req, res) => {
  const { rental_id, amount, payment_type = 'partial', payment_method = 'cash', reference, notes } = req.body;
  const tenantId = req.tenantId;
  const userId = req.user.id;

  try {
    // Verificar que la renta pertenece al tenant
    const rentalCheck = await query(
      'SELECT id, total_amount FROM rentals WHERE id = $1 AND tenant_id = $2',
      [rental_id, tenantId]
    );

    if (rentalCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Renta no encontrada' });
    }

    const result = await query(
      `INSERT INTO payments (
        tenant_id, rental_id, amount, payment_type, payment_method, reference, notes, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *`,
      [tenantId, rental_id, amount, payment_type, payment_method, reference, notes, userId]
    );

    res.status(201).json({
      message: 'Pago registrado exitosamente',
      payment: result.rows[0],
    });
  } catch (error) {
    console.error('Create payment error:', error);
    res.status(500).json({ error: 'Error al registrar pago' });
  }
};

// Obtener todos los pagos del tenant
const getAllPayments = async (req, res) => {
  const { start_date, end_date, payment_type, payment_method } = req.query;
  const tenantId = req.tenantId;

  try {
    let sql = `
      SELECT p.*, r.start_date as rental_start_date, c.name as customer_name,
             u.full_name as created_by_name
      FROM payments p
      LEFT JOIN rentals r ON p.rental_id = r.id
      LEFT JOIN customers c ON r.customer_id = c.id
      LEFT JOIN users u ON p.created_by = u.id
      WHERE p.tenant_id = $1
    `;
    const params = [tenantId];
    let paramCount = 1;

    if (start_date) {
      paramCount++;
      sql += ` AND p.paid_at >= $${paramCount}::date`;
      params.push(start_date);
    }

    if (end_date) {
      paramCount++;
      sql += ` AND p.paid_at <= $${paramCount}::date`;
      params.push(end_date);
    }

    if (payment_type) {
      paramCount++;
      sql += ` AND p.payment_type = $${paramCount}`;
      params.push(payment_type);
    }

    if (payment_method) {
      paramCount++;
      sql += ` AND p.payment_method = $${paramCount}`;
      params.push(payment_method);
    }

    sql += ' ORDER BY p.paid_at DESC';

    const result = await query(sql, params);

    res.json({
      payments: result.rows,
      total: result.rows.length,
      total_amount: result.rows.reduce((sum, p) => sum + parseFloat(p.amount), 0),
    });
  } catch (error) {
    console.error('Get all payments error:', error);
    res.status(500).json({ error: 'Error al obtener pagos' });
  }
};

// Obtener resumen financiero
const getFinancialSummary = async (req, res) => {
  const { start_date, end_date } = req.query;
  const tenantId = req.tenantId;

  try {
    // Total de rentas
    let rentalsSql = `
      SELECT 
        COUNT(*) as total_rentals,
        COALESCE(SUM(total_amount), 0) as total_revenue,
        COALESCE(SUM(CASE WHEN status = 'active' THEN total_amount ELSE 0 END), 0) as active_revenue,
        COALESCE(SUM(CASE WHEN status = 'returned' THEN total_amount ELSE 0 END), 0) as completed_revenue
      FROM rentals
      WHERE tenant_id = $1
    `;
    const rentalsParams = [tenantId];

    if (start_date && end_date) {
      rentalsSql += ` AND start_date BETWEEN $2 AND $3`;
      rentalsParams.push(start_date, end_date);
    }

    const rentalsResult = await query(rentalsSql, rentalsParams);

    // Total de pagos recibidos
    let paymentsSql = `
      SELECT 
        COUNT(*) as total_payments,
        COALESCE(SUM(amount), 0) as total_collected,
        COALESCE(SUM(CASE WHEN payment_type = 'advance' THEN amount ELSE 0 END), 0) as advances,
        COALESCE(SUM(CASE WHEN payment_type = 'partial' THEN amount ELSE 0 END), 0) as partials,
        COALESCE(SUM(CASE WHEN payment_type = 'full' THEN amount ELSE 0 END), 0) as full_payments
      FROM payments
      WHERE tenant_id = $1
    `;
    const paymentsParams = [tenantId];

    if (start_date && end_date) {
      paymentsSql += ` AND paid_at BETWEEN $2 AND $3`;
      paymentsParams.push(start_date, end_date);
    }

    const paymentsResult = await query(paymentsSql, paymentsParams);

    // Pagos pendientes
    let pendingSql = `
      SELECT 
        COUNT(*) as pending_rentals,
        COALESCE(SUM(total_amount - COALESCE(paid_amount, 0)), 0) as pending_amount
      FROM (
        SELECT r.id, r.total_amount,
               COALESCE(SUM(p.amount), 0) as paid_amount
        FROM rentals r
        LEFT JOIN payments p ON r.id = p.rental_id
        WHERE r.tenant_id = $1 AND r.status NOT IN ('cancelled')
        GROUP BY r.id
        HAVING SUM(p.amount) < r.total_amount OR SUM(p.amount) IS NULL
      ) AS pending
    `;

    const pendingResult = await query(pendingSql, [tenantId]);

    // Ingresos por método de pago
    let byMethodSql = `
      SELECT payment_method, 
             COUNT(*) as count,
             COALESCE(SUM(amount), 0) as total
      FROM payments
      WHERE tenant_id = $1
    `;
    
    if (start_date && end_date) {
      byMethodSql += ` AND paid_at BETWEEN $2 AND $3`;
    }
    
    byMethodSql += ` GROUP BY payment_method ORDER BY total DESC`;

    const byMethodResult = await query(byMethodSql, paymentsParams);

    res.json({
      summary: {
        total_rentals: parseInt(rentalsResult.rows[0].total_rentals),
        total_revenue: parseFloat(rentalsResult.rows[0].total_revenue),
        active_revenue: parseFloat(rentalsResult.rows[0].active_revenue),
        completed_revenue: parseFloat(rentalsResult.rows[0].completed_revenue),
        total_payments: parseInt(paymentsResult.rows[0].total_payments),
        total_collected: parseFloat(paymentsResult.rows[0].total_collected),
        advances: parseFloat(paymentsResult.rows[0].advances),
        partials: parseFloat(paymentsResult.rows[0].partials),
        full_payments: parseFloat(paymentsResult.rows[0].full_payments),
        pending_rentals: parseInt(pendingResult.rows[0].pending_rentals),
        pending_amount: parseFloat(pendingResult.rows[0].pending_amount),
        by_payment_method: byMethodResult.rows,
      },
    });
  } catch (error) {
    console.error('Get financial summary error:', error);
    res.status(500).json({ error: 'Error al obtener resumen financiero' });
  }
};

module.exports = {
  createPayment,
  getAllPayments,
  getFinancialSummary,
};
