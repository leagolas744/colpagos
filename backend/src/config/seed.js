const { pool } = require('./db');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

async function seed() {
  const client = await pool.connect();
  try {
    console.log('🌱 Seeding initial data...');

    // Create admin user
    const adminId = uuidv4();
    const adminHash = await bcrypt.hash('Admin123!', 12);
    await client.query(`
      INSERT INTO users (id, email, password_hash, nombre, rol)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (email) DO NOTHING
    `, [adminId, 'admin@colpagos.co', adminHash, 'Administrador ColPagos', 'ADMIN']);

    // Create demo commerce
    const comercioId = uuidv4();
    await client.query(`
      INSERT INTO comercios (id, nombre, direccion, responsable, email, telefono, nit, saldo)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT DO NOTHING
    `, [comercioId, 'Droguería El Sol', 'Cra 15 #32-45, Barranquilla', 'Carlos Pérez', 'drogueria@demo.co', '3001234567', '900123456-1', 500000.00]);

    // Create commerce user
    const comercioUserId = uuidv4();
    const comercioHash = await bcrypt.hash('Comercio123!', 12);
    await client.query(`
      INSERT INTO users (id, email, password_hash, nombre, rol, comercio_id)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (email) DO NOTHING
    `, [comercioUserId, 'comercio@demo.co', comercioHash, 'Carlos Pérez', 'COMERCIO', comercioId]);

    // Create another demo commerce
    const comercio2Id = uuidv4();
    await client.query(`
      INSERT INTO comercios (id, nombre, direccion, responsable, email, telefono, nit, saldo)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT DO NOTHING
    `, [comercio2Id, 'Miscelánea La Esperanza', 'Cl 45 #18-22, Bogotá', 'Ana Rodríguez', 'miscelanea@demo.co', '3109876543', '800654321-2', 250000.00]);

    const comercio2UserId = uuidv4();
    const comercio2Hash = await bcrypt.hash('Comercio456!', 12);
    await client.query(`
      INSERT INTO users (id, email, password_hash, nombre, rol, comercio_id)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (email) DO NOTHING
    `, [comercio2UserId, 'comercio2@demo.co', comercio2Hash, 'Ana Rodríguez', 'COMERCIO', comercio2Id]);

    // Initialize cuenta concentradora for today
    await client.query(`
      INSERT INTO cuenta_concentradora (fecha, saldo_total)
      VALUES (CURRENT_DATE, 750000.00)
      ON CONFLICT (fecha) DO NOTHING
    `);

    console.log('✅ Seed data created successfully');
    console.log('');
    console.log('👤 ADMIN LOGIN:');
    console.log('   Email: admin@colpagos.co');
    console.log('   Password: Admin123!');
    console.log('');
    console.log('🏪 COMERCIO LOGIN 1:');
    console.log('   Email: comercio@demo.co');
    console.log('   Password: Comercio123!');
    console.log('');
    console.log('🏪 COMERCIO LOGIN 2:');
    console.log('   Email: comercio2@demo.co');
    console.log('   Password: Comercio456!');
  } catch (err) {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
