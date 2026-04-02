const { query } = require('../database/connection');

// Obtener todos los equipos del tenant
const getAll = async (req, res) => {
  const { status, category_id, search } = req.query;
  const tenantId = req.tenantId;

  try {
    let sql = `
      SELECT e.*, c.name as category_name, c.color as category_color
      FROM equipment e
      LEFT JOIN categories c ON e.category_id = c.id
      WHERE e.tenant_id = $1
    `;
    const params = [tenantId];
    let paramCount = 1;

    if (status) {
      paramCount++;
      sql += ` AND e.status = $${paramCount}`;
      params.push(status);
    }

    if (category_id) {
      paramCount++;
      sql += ` AND e.category_id = $${paramCount}`;
      params.push(category_id);
    }

    if (search) {
      paramCount++;
      sql += ` AND (e.name ILIKE $${paramCount} OR e.sku ILIKE $${paramCount} OR e.brand ILIKE $${paramCount})`;
      params.push(`%${search}%`);
    }

    sql += ' ORDER BY e.name ASC';

    const result = await query(sql, params);

    res.json({
      equipment: result.rows,
      total: result.rows.length,
    });
  } catch (error) {
    console.error('Get all equipment error:', error);
    res.status(500).json({ error: 'Error al obtener equipos' });
  }
};

// Obtener un equipo por ID
const getById = async (req, res) => {
  const { id } = req.params;
  const tenantId = req.tenantId;

  try {
    const result = await query(
      `SELECT e.*, c.name as category_name, c.color as category_color
       FROM equipment e
       LEFT JOIN categories c ON e.category_id = c.id
       WHERE e.id = $1 AND e.tenant_id = $2`,
      [id, tenantId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Equipo no encontrado' });
    }

    res.json({ equipment: result.rows[0] });
  } catch (error) {
    console.error('Get equipment by ID error:', error);
    res.status(500).json({ error: 'Error al obtener equipo' });
  }
};

// Crear nuevo equipo
const create = async (req, res) => {
  const {
    category_id, name, description, sku, serial_number, brand, model, year,
    daily_rate, weekly_rate, monthly_rate, deposit_amount, status = 'available',
    image_url, specifications
  } = req.body;
  const tenantId = req.tenantId;

  try {
    const result = await query(
      `INSERT INTO equipment (
        tenant_id, category_id, name, description, sku, serial_number, brand, model, year,
        daily_rate, weekly_rate, monthly_rate, deposit_amount, status, image_url, specifications
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING *`,
      [
        tenantId, category_id, name, description, sku, serial_number, brand, model, year,
        daily_rate, weekly_rate, monthly_rate, deposit_amount, status, image_url, JSON.stringify(specifications || {})
      ]
    );

    res.status(201).json({
      message: 'Equipo creado exitosamente',
      equipment: result.rows[0],
    });
  } catch (error) {
    console.error('Create equipment error:', error);
    res.status(500).json({ error: 'Error al crear equipo' });
  }
};

// Actualizar equipo
const update = async (req, res) => {
  const { id } = req.params;
  const tenantId = req.tenantId;
  const {
    category_id, name, description, sku, serial_number, brand, model, year,
    daily_rate, weekly_rate, monthly_rate, deposit_amount, status, image_url, specifications
  } = req.body;

  try {
    // Verificar que el equipo pertenece al tenant
    const checkResult = await query(
      'SELECT id FROM equipment WHERE id = $1 AND tenant_id = $2',
      [id, tenantId]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Equipo no encontrado' });
    }

    const result = await query(
      `UPDATE equipment
       SET category_id = COALESCE($1, category_id),
           name = COALESCE($2, name),
           description = COALESCE($3, description),
           sku = COALESCE($4, sku),
           serial_number = COALESCE($5, serial_number),
           brand = COALESCE($6, brand),
           model = COALESCE($7, model),
           year = COALESCE($8, year),
           daily_rate = COALESCE($9, daily_rate),
           weekly_rate = COALESCE($10, weekly_rate),
           monthly_rate = COALESCE($11, monthly_rate),
           deposit_amount = COALESCE($12, deposit_amount),
           status = COALESCE($13, status),
           image_url = COALESCE($14, image_url),
           specifications = COALESCE($15::jsonb, specifications),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $16
       RETURNING *`,
      [
        category_id, name, description, sku, serial_number, brand, model, year,
        daily_rate, weekly_rate, monthly_rate, deposit_amount, status, image_url,
        specifications ? JSON.stringify(specifications) : null, id
      ]
    );

    res.json({
      message: 'Equipo actualizado exitosamente',
      equipment: result.rows[0],
    });
  } catch (error) {
    console.error('Update equipment error:', error);
    res.status(500).json({ error: 'Error al actualizar equipo' });
  }
};

// Eliminar equipo
const remove = async (req, res) => {
  const { id } = req.params;
  const tenantId = req.tenantId;

  try {
    const result = await query(
      'DELETE FROM equipment WHERE id = $1 AND tenant_id = $2 RETURNING *',
      [id, tenantId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Equipo no encontrado' });
    }

    res.json({ message: 'Equipo eliminado exitosamente' });
  } catch (error) {
    console.error('Delete equipment error:', error);
    res.status(500).json({ error: 'Error al eliminar equipo' });
  }
};

// Obtener disponibilidad de equipos en un rango de fechas
const checkAvailability = async (req, res) => {
  const { start_date, end_date } = req.query;
  const tenantId = req.tenantId;

  try {
    const result = await query(
      `SELECT e.*
       FROM equipment e
       WHERE e.tenant_id = $1
         AND e.status = 'available'
         AND e.id NOT IN (
           SELECT ri.equipment_id
           FROM rental_items ri
           JOIN rentals r ON ri.rental_id = r.id
           WHERE r.tenant_id = $1
             AND r.status IN ('confirmed', 'active')
             AND NOT (r.end_date < $2 OR r.start_date > $3)
         )
       ORDER BY e.name ASC`,
      [tenantId, start_date, end_date]
    );

    res.json({
      available_equipment: result.rows,
      total: result.rows.length,
    });
  } catch (error) {
    console.error('Check availability error:', error);
    res.status(500).json({ error: 'Error al verificar disponibilidad' });
  }
};

module.exports = {
  getAll,
  getById,
  create,
  update,
  remove,
  checkAvailability,
};
