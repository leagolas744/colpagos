# 🟢 ColPagos — Red de Pagos Fintech

Sistema completo de red de pagos tipo Efecty/Baloto con panel administrativo, POS para comercios, contabilidad de doble entrada (ledger) y control antifraude.

---

## 🏗️ Arquitectura

```
colpagos/
├── backend/          # Node.js + Express + PostgreSQL
│   └── src/
│       ├── config/   # DB, migraciones, seed
│       ├── controllers/
│       ├── middleware/
│       ├── routes/
│       └── utils/
└── frontend/         # React + Tailwind CSS + Vite
    └── src/
        ├── context/  # AuthContext (JWT)
        ├── pages/
        │   ├── admin/     # Dashboard, Comercios, Transacciones, Usuarios, Auditoría
        │   └── comercio/  # Dashboard POS, Operaciones, Historial
        └── utils/
```

---

## ⚡ Inicio rápido local

### Requisitos previos
- Node.js 18+
- PostgreSQL 14+

### 1. Clonar y configurar

```bash
git clone <tu-repo>
cd colpagos

# Instalar dependencias
npm run install:all
```

### 2. Configurar variables de entorno

```bash
# Backend
cp backend/.env.example backend/.env
# Editar backend/.env con tus credenciales de PostgreSQL

# Frontend
cp frontend/.env.example frontend/.env
```

### 3. Crear base de datos

```bash
# En psql:
CREATE DATABASE colpagos;

# Luego ejecutar migración
npm run migrate
```

### 4. Cargar datos de prueba

```bash
npm run seed
```

Esto crea:
| Usuario | Email | Contraseña | Rol |
|---------|-------|-----------|-----|
| Administrador | admin@colpagos.co | Admin123! | ADMIN |
| Droguería El Sol | comercio@demo.co | Comercio123! | COMERCIO |
| Miscelánea La Esperanza | comercio2@demo.co | Comercio456! | COMERCIO |

### 5. Iniciar servidores

```bash
# Terminal 1 - Backend (puerto 3001)
npm run dev:backend

# Terminal 2 - Frontend (puerto 5173)
npm run dev:frontend
```

Abrir: **http://localhost:5173**

---

## 🚀 Despliegue en producción (GRATUITO)

### Backend → Railway

1. Crear cuenta en [railway.app](https://railway.app)
2. Crear nuevo proyecto → "Deploy from GitHub"
3. Seleccionar la carpeta `/backend`
4. Agregar servicio PostgreSQL en el mismo proyecto
5. Configurar variables de entorno en Railway:

```
NODE_ENV=production
DATABASE_URL=${{Postgres.DATABASE_URL}}   ← Railway lo rellena automático
JWT_SECRET=genera-una-clave-segura-de-64-chars
JWT_EXPIRES_IN=8h
FRONTEND_URL=https://colpagos.vercel.app
ALERT_THRESHOLD=1000000
BCRYPT_ROUNDS=12
```

6. Después del primer deploy, ejecutar en Railway Shell:
```bash
node src/config/migrate.js
node src/config/seed.js
```

7. Copiar la URL del servicio: `https://colpagos-api.up.railway.app`

### Frontend → Vercel

1. Crear cuenta en [vercel.com](https://vercel.com)
2. Importar repo → seleccionar carpeta `/frontend`
3. Configurar:
   - **Framework**: Vite
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Agregar variable de entorno:
```
VITE_API_URL=https://colpagos-api.up.railway.app/api
```
5. Deploy → URL: `https://colpagos.vercel.app`

---

## 📡 API REST — Endpoints

### Autenticación
```
POST   /api/auth/login          → { token, user }
GET    /api/auth/me             → datos del usuario actual
PUT    /api/auth/change-password
```

### Comercios (ADMIN)
```
GET    /api/comercios                    → lista paginada
POST   /api/comercios                    → crear comercio + usuario
PUT    /api/comercios/:id                → editar
PATCH  /api/comercios/:id/estado         → activar/suspender/bloquear
POST   /api/comercios/:id/ajustar-saldo  → ajuste manual de saldo
```

### Transacciones
```
GET    /api/transacciones              → lista con filtros
POST   /api/transacciones              → crear (rol COMERCIO)
POST   /api/transacciones/admin        → crear (rol ADMIN, cualquier comercio)
POST   /api/transacciones/:id/reversar → reverso (solo ADMIN)
GET    /api/ledger/:comercioId         → historial contable
```

### Dashboard & Reportes
```
GET    /api/dashboard/admin    → KPIs, tendencias, alertas
GET    /api/dashboard/comercio → saldo, resumen día/mes
GET    /api/reportes/exportar  → descarga Excel (.xlsx)
GET    /api/auditoria          → logs de acciones (ADMIN)
```

### Usuarios (ADMIN)
```
GET    /api/users
POST   /api/users
PATCH  /api/users/:id/toggle   → activar/desactivar
```

---

## 🗄️ Modelo de datos

```sql
users           → autenticación y roles
comercios       → billeteras de comercios
transacciones   → cada operación (UUID, tipo, valor, estado)
ledger          → doble entrada contable (débito/crédito)
cuenta_concentradora → liquidez global diaria
auditoria       → registro de acciones admin
error_logs      → logs del sistema
```

---

## 🔐 Seguridad implementada

| Feature | Implementación |
|---------|---------------|
| Contraseñas | bcrypt (12 rounds) |
| Sesiones | JWT (8h expiración) |
| Rate limiting | 200 req/15min general, 10/15min en login |
| Headers | Helmet.js |
| Transacciones | Row-level locking (FOR UPDATE) |
| Antifraude | Alerta automática >$1M, bloqueo tras 5 alertas/hora |
| Auditoría | Toda acción admin queda registrada |
| IDs | UUID v4 en todas las tablas |

---

## 💰 Flujo de transacciones

```
RECAUDO:  saldo + valor   (cliente paga, comercio recibe)
RETIRO:   saldo - valor   (comercio entrega efectivo)
TRANSFER: origen - valor, destino + valor
AJUSTE:   admin ajusta saldo manualmente
REVERSO:  invierte operación anterior
```

Cada transacción genera automáticamente:
1. Registro en `transacciones`
2. Entradas en `ledger` (doble entrada)
3. Actualización del saldo en `comercios`
4. Actualización de `cuenta_concentradora`
5. Alerta si valor ≥ $1.000.000

---

## 📊 Panel Admin — Funcionalidades

- Dashboard con KPIs en tiempo real
- Gráfico de tendencia (7 días)
- Top comercios por volumen
- Gestión CRUD de comercios con usuario integrado
- Suspender/bloquear comercios
- Ajuste manual de saldos
- Tabla de transacciones con 6 filtros + exportar Excel
- Reverso de transacciones con auditoría
- Gestión de usuarios (crear, activar/desactivar)
- Log de auditoría completo
- Alertas de actividad sospechosa

## 🏪 Panel Comercio — Funcionalidades

- Dashboard con saldo destacado
- POS con botones grandes (Recaudo / Retiro / Transferencia)
- Montos rápidos preestablecidos
- Modal de confirmación antes de ejecutar
- Validación de saldo en tiempo real
- Historial con filtros por tipo y fecha
- Exportar historial a Excel

---

## 🛠️ Stack tecnológico

| Capa | Tecnología |
|------|-----------|
| Frontend | React 18 + Tailwind CSS 3 + Vite |
| Charts | Recharts |
| Backend | Node.js + Express 4 |
| Base de datos | PostgreSQL 14+ |
| ORM | pg (driver nativo) |
| Auth | JWT + bcryptjs |
| Logging | Winston |
| Excel | xlsx (SheetJS) |
| Hosting FE | Vercel (gratis) |
| Hosting BE | Railway (gratis $5/mes crédito) |
| DB Hosting | Railway PostgreSQL (incluido) |
