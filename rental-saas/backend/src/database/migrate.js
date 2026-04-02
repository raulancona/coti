const { query, pool } = require('./connection');

// Script de migración para crear las tablas necesarias
const createTables = async () => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // Tabla de tenants (empresas/organizaciones)
    await client.query(`
      CREATE TABLE IF NOT EXISTS tenants (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        subdomain VARCHAR(100) UNIQUE,
        email VARCHAR(255) NOT NULL,
        phone VARCHAR(50),
        address TEXT,
        logo_url VARCHAR(500),
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✓ Table tenants created');
    
    // Tabla de usuarios
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE,
        email VARCHAR(255) NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        full_name VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'user', -- admin, manager, user
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(tenant_id, email)
      )
    `);
    console.log('✓ Table users created');
    
    // Tabla de categorías de equipos
    await client.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id SERIAL PRIMARY KEY,
        tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        color VARCHAR(7) DEFAULT '#3498db',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✓ Table categories created');
    
    // Tabla de equipos
    await client.query(`
      CREATE TABLE IF NOT EXISTS equipment (
        id SERIAL PRIMARY KEY,
        tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE,
        category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        sku VARCHAR(100) UNIQUE,
        serial_number VARCHAR(100),
        brand VARCHAR(100),
        model VARCHAR(100),
        year INTEGER,
        daily_rate DECIMAL(10, 2) NOT NULL,
        weekly_rate DECIMAL(10, 2),
        monthly_rate DECIMAL(10, 2),
        deposit_amount DECIMAL(10, 2) DEFAULT 0,
        status VARCHAR(50) DEFAULT 'available', -- available, rented, maintenance, retired
        image_url VARCHAR(500),
        specifications JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✓ Table equipment created');
    
    // Tabla de clientes
    await client.query(`
      CREATE TABLE IF NOT EXISTS customers (
        id SERIAL PRIMARY KEY,
        tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255),
        phone VARCHAR(50),
        company VARCHAR(255),
        rfc VARCHAR(50),
        address TEXT,
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✓ Table customers created');
    
    // Tabla de rentas
    await client.query(`
      CREATE TABLE IF NOT EXISTS rentals (
        id SERIAL PRIMARY KEY,
        tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE,
        customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
        status VARCHAR(50) DEFAULT 'pending', -- pending, confirmed, active, returned, cancelled
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        actual_return_date DATE,
        subtotal DECIMAL(10, 2) NOT NULL,
        tax_rate DECIMAL(5, 2) DEFAULT 0.16,
        tax_amount DECIMAL(10, 2) DEFAULT 0,
        discount_amount DECIMAL(10, 2) DEFAULT 0,
        total_amount DECIMAL(10, 2) NOT NULL,
        notes TEXT,
        delivery_address TEXT,
        created_by INTEGER REFERENCES users(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✓ Table rentals created');
    
    // Tabla de items de renta (detalle de equipos en cada renta)
    await client.query(`
      CREATE TABLE IF NOT EXISTS rental_items (
        id SERIAL PRIMARY KEY,
        rental_id INTEGER REFERENCES rentals(id) ON DELETE CASCADE,
        equipment_id INTEGER REFERENCES equipment(id) ON DELETE RESTRICT,
        quantity INTEGER NOT NULL DEFAULT 1,
        unit_price DECIMAL(10, 2) NOT NULL,
        days INTEGER NOT NULL,
        subtotal DECIMAL(10, 2) NOT NULL,
        status VARCHAR(50) DEFAULT 'pending', -- pending, delivered, returned
        delivered_at TIMESTAMP,
        returned_at TIMESTAMP,
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✓ Table rental_items created');
    
    // Tabla de pagos
    await client.query(`
      CREATE TABLE IF NOT EXISTS payments (
        id SERIAL PRIMARY KEY,
        tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE,
        rental_id INTEGER REFERENCES rentals(id) ON DELETE CASCADE,
        amount DECIMAL(10, 2) NOT NULL,
        payment_type VARCHAR(50) DEFAULT 'partial', -- advance, partial, full, refund
        payment_method VARCHAR(50) DEFAULT 'cash', -- cash, card, transfer, check
        reference VARCHAR(100),
        notes TEXT,
        paid_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_by INTEGER REFERENCES users(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✓ Table payments created');
    
    // Tabla de mantenimiento
    await client.query(`
      CREATE TABLE IF NOT EXISTS maintenance (
        id SERIAL PRIMARY KEY,
        tenant_id INTEGER REFERENCES tenants(id) ON DELETE CASCADE,
        equipment_id INTEGER REFERENCES equipment(id) ON DELETE CASCADE,
        type VARCHAR(50) DEFAULT 'preventive', -- preventive, corrective
        description TEXT NOT NULL,
        status VARCHAR(50) DEFAULT 'pending', -- pending, in_progress, completed
        cost DECIMAL(10, 2) DEFAULT 0,
        started_at TIMESTAMP,
        completed_at TIMESTAMP,
        technician VARCHAR(255),
        notes TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('✓ Table maintenance created');
    
    await client.query('COMMIT');
    console.log('\n✓ All tables created successfully!\n');
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('✗ Error creating tables:', error);
    throw error;
  } finally {
    client.release();
  }
};

// Ejecutar migraciones
const runMigrations = async () => {
  console.log('Starting database migrations...\n');
  
  try {
    await createTables();
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
};

// Si se ejecuta directamente
if (require.main === module) {
  runMigrations();
}

module.exports = { createTables, runMigrations };
