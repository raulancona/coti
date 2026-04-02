const { query } = require('../database/connection');

// Obtener todas las rentas del tenant
const getAll = async (req, res) => {
  const { status, start_date, end_date, customer_id } = req.query;
  const tenantId = req.tenantId;

  try {
    let sql = `
      SELECT r.*, c.name as customer_name, c.email as customer_email, c.phone as customer_phone,
             u.full_name as created_by_name,
             COUNT(ri.id) as items_count,
             COALESCE(SUM(p.amount), 0) as paid_amount
      FROM rentals r
      LEFT JOIN customers c ON r.customer_id = c.id
      LEFT JOIN users u ON r.created_by = u.id
      LEFT JOIN payments p ON r.id = p.rental_id
      LEFT JOIN rental_items ri ON r.id = ri.rental_id
      WHERE r.tenant_id = $1
      GROUP BY r.id, c.name, c.email, c.phone, u.full_name
    `;
    const params = [tenantId];
    let paramCount = 1;

    if (status) {
      paramCount++;
      sql += ` AND r.status = $${paramCount}`;
      params.push(status);
    }

    if (start_date) {
      paramCount++;
      sql += ` AND r.start_date >= $${paramCount}`;
      params.push(start_date);
    }

    if (end_date) {
      paramCount++;
      sql += ` AND r.end_date <= $${paramCount}`;
      params.push(end_date);
    }

    if (customer_id) {
      paramCount++;
      sql += ` AND r.customer_id = $${paramCount}`;
      params.push(customer_id);
    }

    sql += ' ORDER BY r.start_date DESC, r.created_at DESC';

    const result = await query(sql, params);

    res.json({
      rentals: result.rows,
      total: result.rows.length,
    });
  } catch (error) {
    console.error('Get all rentals error:', error);
    res.status(500).json({ error: 'Error al obtener rentas' });
  }
};

// Obtener una renta por ID
const getById = async (req, res) => {
  const { id } = req.params;
  const tenantId = req.tenantId;

  try {
    const rentalResult = await query(
      `SELECT r.*, c.name as customer_name, c.email as customer_email, c.phone as customer_phone,
              c.company as customer_company, c.rfc as customer_rfc, c.address as customer_address,
              u.full_name as created_by_name
       FROM rentals r
       LEFT JOIN customers c ON r.customer_id = c.id
       LEFT JOIN users u ON r.created_by = u.id
       WHERE r.id = $1 AND r.tenant_id = $2`,
      [id, tenantId]
    );

    if (rentalResult.rows.length === 0) {
      return res.status(404).json({ error: 'Renta no encontrada' });
    }

    const rental = rentalResult.rows[0];

    // Obtener items de la renta
    const itemsResult = await query(
      `SELECT ri.*, e.name as equipment_name, e.sku as equipment_sku, e.image_url as equipment_image
       FROM rental_items ri
       JOIN equipment e ON ri.equipment_id = e.id
       WHERE ri.rental_id = $1
       ORDER BY ri.id`,
      [id]
    );

    // Obtener pagos de la renta
    const paymentsResult = await query(
      `SELECT p.*, u.full_name as created_by_name
       FROM payments p
       LEFT JOIN users u ON p.created_by = u.id
       WHERE p.rental_id = $1
       ORDER BY p.paid_at DESC`,
      [id]
    );

    res.json({
      rental: {
        ...rental,
        items: itemsResult.rows,
        payments: paymentsResult.rows,
        total_paid: paymentsResult.rows.reduce((sum, p) => sum + parseFloat(p.amount), 0),
        balance: parseFloat(rental.total_amount) - paymentsResult.rows.reduce((sum, p) => sum + parseFloat(p.amount), 0),
      },
    });
  } catch (error) {
    console.error('Get rental by ID error:', error);
    res.status(500).json({ error: 'Error al obtener renta' });
  }
};

// Crear nueva renta
const create = async (req, res) => {
  const {
    customer_id, start_date, end_date, notes, delivery_address,
    items, tax_rate = 0.16, discount_amount = 0
  } = req.body;
  const tenantId = req.tenantId;
  const userId = req.user.id;

  const client = await require('../database/connection').pool.connect();

  try {
    await client.query('BEGIN');

    // Calcular totales
    let subtotal = 0;
    for (const item of items) {
      const itemSubtotal = parseFloat(item.unit_price) * parseInt(item.quantity) * parseInt(item.days);
      subtotal += itemSubtotal;
    }

    const taxAmount = subtotal * tax_rate;
    const totalAmount = subtotal + taxAmount - discount_amount;

    // Crear renta
    const rentalResult = await client.query(
      `INSERT INTO rentals (
        tenant_id, customer_id, status, start_date, end_date,
        subtotal, tax_rate, tax_amount, discount_amount, total_amount,
        notes, delivery_address, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *`,
      [
        tenantId, customer_id, 'pending', start_date, end_date,
        subtotal, tax_rate, taxAmount, discount_amount, totalAmount,
        notes, delivery_address, userId
      ]
    );

    const rental = rentalResult.rows[0];

    // Crear items de la renta
    for (const item of items) {
      const itemSubtotal = parseFloat(item.unit_price) * parseInt(item.quantity) * parseInt(item.days);
      
      await client.query(
        `INSERT INTO rental_items (
          rental_id, equipment_id, quantity, unit_price, days, subtotal
        ) VALUES ($1, $2, $3, $4, $5, $6)`,
        [rental.id, item.equipment_id, item.quantity, item.unit_price, item.days, itemSubtotal]
      );

      // Actualizar estado del equipo a 'rented' si la renta está confirmada o activa
      if (['confirmed', 'active'].includes(rental.status)) {
        await client.query(
          'UPDATE equipment SET status = $1 WHERE id = $2 AND tenant_id = $3',
          ['rented', item.equipment_id, tenantId]
        );
      }
    }

    await client.query('COMMIT');

    // Obtener la renta completa con items
    const fullRental = await client.query(
      `SELECT r.*, c.name as customer_name
       FROM rentals r
       LEFT JOIN customers c ON r.customer_id = c.id
       WHERE r.id = $1`,
      [rental.id]
    );

    res.status(201).json({
      message: 'Renta creada exitosamente',
      rental: fullRental.rows[0],
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Create rental error:', error);
    res.status(500).json({ error: 'Error al crear renta' });
  } finally {
    client.release();
  }
};

// Actualizar estado de la renta
const updateStatus = async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const tenantId = req.tenantId;

  const validStatuses = ['pending', 'confirmed', 'active', 'returned', 'cancelled'];
  
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'Estado inválido' });
  }

  const client = await require('../database/connection').pool.connect();

  try {
    await client.query('BEGIN');

    // Verificar que la renta pertenece al tenant
    const checkResult = await client.query(
      'SELECT * FROM rentals WHERE id = $1 AND tenant_id = $2',
      [id, tenantId]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Renta no encontrada' });
    }

    const rental = checkResult.rows[0];

    // Actualizar estado
    const updateData = {
      status,
      updated_at: new Date(),
    };

    if (status === 'returned') {
      updateData.actual_return_date = new Date();
    }

    const result = await client.query(
      `UPDATE rentals
       SET status = $1,
           actual_return_date = COALESCE($2, actual_return_date),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $3
       RETURNING *`,
      [status, status === 'returned' ? new Date() : null, id]
    );

    // Si se devuelve, actualizar estado de los equipos a 'available'
    if (status === 'returned') {
      await client.query(
        `UPDATE equipment e
         SET status = 'available'
         FROM rental_items ri
         WHERE ri.rental_id = $1
           AND ri.equipment_id = e.id
           AND e.tenant_id = $2`,
        [id, tenantId]
      );

      // Actualizar estado de los items a 'returned'
      await client.query(
        `UPDATE rental_items
         SET status = 'returned', returned_at = CURRENT_TIMESTAMP
         WHERE rental_id = $1`,
        [id]
      );
    }

    // Si se confirma o activa, actualizar equipos a 'rented'
    if (['confirmed', 'active'].includes(status)) {
      await client.query(
        `UPDATE equipment e
         SET status = 'rented'
         FROM rental_items ri
         WHERE ri.rental_id = $1
           AND ri.equipment_id = e.id
           AND e.tenant_id = $2`,
        [id, tenantId]
      );

      // Actualizar estado de los items a 'delivered'
      await client.query(
        `UPDATE rental_items
         SET status = 'delivered', delivered_at = CURRENT_TIMESTAMP
         WHERE rental_id = $1 AND status = 'pending'`,
        [id]
      );
    }

    await client.query('COMMIT');

    res.json({
      message: 'Estado de renta actualizado exitosamente',
      rental: result.rows[0],
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Update rental status error:', error);
    res.status(500).json({ error: 'Error al actualizar estado de renta' });
  } finally {
    client.release();
  }
};

// Obtener rentas para calendario
const getCalendarEvents = async (req, res) => {
  const { year, month } = req.query;
  const tenantId = req.tenantId;

  try {
    let sql = `
      SELECT r.id, r.customer_id, c.name as customer_name, r.status,
             r.start_date, r.end_date, r.total_amount,
             ARRAY_AGG(e.name) as equipment_names
      FROM rentals r
      LEFT JOIN customers c ON r.customer_id = c.id
      LEFT JOIN rental_items ri ON r.id = ri.rental_id
      LEFT JOIN equipment e ON ri.equipment_id = e.id
      WHERE r.tenant_id = $1
        AND r.status NOT IN ('cancelled')
    `;
    const params = [tenantId];

    if (year && month) {
      sql += ` AND EXTRACT(YEAR FROM r.start_date) = $2 AND EXTRACT(MONTH FROM r.start_date) = $3`;
      params.push(parseInt(year), parseInt(month));
    }

    sql += ` GROUP BY r.id, c.name
             ORDER BY r.start_date ASC`;

    const result = await query(sql, params);

    const events = result.rows.map(row => ({
      id: row.id,
      title: `${row.customer_name} - ${row.equipment_names.join(', ')}`,
      start: row.start_date,
      end: row.end_date,
      status: row.status,
      customer_name: row.customer_name,
      total_amount: row.total_amount,
      equipment_names: row.equipment_names,
    }));

    res.json({ events });
  } catch (error) {
    console.error('Get calendar events error:', error);
    res.status(500).json({ error: 'Error al obtener eventos del calendario' });
  }
};

module.exports = {
  getAll,
  getById,
  create,
  updateStatus,
  getCalendarEvents,
};
