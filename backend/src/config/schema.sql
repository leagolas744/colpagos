-- ColPagos Database Schema
-- Run this to create all tables

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- USERS TABLE
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  nombre VARCHAR(255) NOT NULL,
  rol VARCHAR(20) NOT NULL CHECK (rol IN ('ADMIN', 'COMERCIO')),
  comercio_id UUID,
  activo BOOLEAN DEFAULT true,
  ultimo_login TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- COMERCIOS TABLE
CREATE TABLE IF NOT EXISTS comercios (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nombre VARCHAR(255) NOT NULL,
  direccion TEXT,
  responsable VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  telefono VARCHAR(20),
  nit VARCHAR(50),
  estado VARCHAR(20) DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO', 'SUSPENDIDO', 'BLOQUEADO')),
  saldo DECIMAL(15,2) DEFAULT 0.00,
  limite_diario DECIMAL(15,2) DEFAULT 10000000.00,
  alerta_actividad BOOLEAN DEFAULT false,
  motivo_bloqueo TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add foreign key for users -> comercios
ALTER TABLE users ADD CONSTRAINT fk_users_comercio 
  FOREIGN KEY (comercio_id) REFERENCES comercios(id) ON DELETE SET NULL;

-- TRANSACCIONES TABLE
CREATE TABLE IF NOT EXISTS transacciones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  comercio_id UUID NOT NULL REFERENCES comercios(id),
  usuario_id UUID NOT NULL REFERENCES users(id),
  tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('RECAUDO', 'RETIRO', 'TRANSFERENCIA', 'AJUSTE', 'REVERSO')),
  estado VARCHAR(20) DEFAULT 'COMPLETADA' CHECK (estado IN ('PENDIENTE', 'COMPLETADA', 'FALLIDA', 'REVERTIDA')),
  documento_cliente VARCHAR(50),
  nombre_cliente VARCHAR(255),
  valor DECIMAL(15,2) NOT NULL,
  concepto TEXT,
  referencia_externa VARCHAR(255),
  comercio_destino_id UUID REFERENCES comercios(id),
  ip_origen VARCHAR(45),
  es_alerta BOOLEAN DEFAULT false,
  revertida_por UUID REFERENCES transacciones(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- LEDGER TABLE (Contabilidad de doble entrada)
CREATE TABLE IF NOT EXISTS ledger (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaccion_id UUID NOT NULL REFERENCES transacciones(id),
  comercio_id UUID NOT NULL REFERENCES comercios(id),
  tipo_movimiento VARCHAR(10) NOT NULL CHECK (tipo_movimiento IN ('DEBITO', 'CREDITO')),
  valor DECIMAL(15,2) NOT NULL,
  saldo_anterior DECIMAL(15,2) NOT NULL,
  saldo_posterior DECIMAL(15,2) NOT NULL,
  descripcion TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- CUENTA CONCENTRADORA (Liquidez global)
CREATE TABLE IF NOT EXISTS cuenta_concentradora (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fecha DATE NOT NULL UNIQUE,
  saldo_total DECIMAL(15,2) DEFAULT 0.00,
  total_recaudado DECIMAL(15,2) DEFAULT 0.00,
  total_retirado DECIMAL(15,2) DEFAULT 0.00,
  total_transferido DECIMAL(15,2) DEFAULT 0.00,
  total_comisiones DECIMAL(15,2) DEFAULT 0.00,
  total_transacciones INTEGER DEFAULT 0,
  conciliado BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- AUDITORIA TABLE
CREATE TABLE IF NOT EXISTS auditoria (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  usuario_id UUID REFERENCES users(id),
  accion VARCHAR(100) NOT NULL,
  tabla_afectada VARCHAR(100),
  registro_id UUID,
  datos_anteriores JSONB,
  datos_nuevos JSONB,
  ip_origen VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ERROR LOGS TABLE
CREATE TABLE IF NOT EXISTS error_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nivel VARCHAR(20) NOT NULL,
  mensaje TEXT NOT NULL,
  stack TEXT,
  contexto JSONB,
  usuario_id UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- INDEXES for performance
CREATE INDEX IF NOT EXISTS idx_transacciones_comercio ON transacciones(comercio_id);
CREATE INDEX IF NOT EXISTS idx_transacciones_fecha ON transacciones(created_at);
CREATE INDEX IF NOT EXISTS idx_transacciones_tipo ON transacciones(tipo);
CREATE INDEX IF NOT EXISTS idx_transacciones_estado ON transacciones(estado);
CREATE INDEX IF NOT EXISTS idx_ledger_comercio ON ledger(comercio_id);
CREATE INDEX IF NOT EXISTS idx_ledger_transaccion ON ledger(transaccion_id);
CREATE INDEX IF NOT EXISTS idx_auditoria_usuario ON auditoria(usuario_id);
CREATE INDEX IF NOT EXISTS idx_auditoria_fecha ON auditoria(created_at);

-- TRIGGER: Update updated_at automatically
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_comercios_updated_at BEFORE UPDATE ON comercios
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transacciones_updated_at BEFORE UPDATE ON transacciones
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
