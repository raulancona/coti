# 🏠 Rental SaaS - Sistema de Gestión de Rentas Multi-Tenant

Sistema SaaS completo para la gestión de rentas de equipos de cualquier tipo (carpas, vehículos, maquinaria, herramientas, mobiliario, etc.).

## ✨ Características Principales

- **Multi-Tenant**: Cada empresa tiene sus datos completamente aislados
- **Gestión de Equipos**: Registro detallado de cada máquina, herramienta o equipo
- **Calendario Interactivo**: Visualiza rentas y entregas por día, semana o mes
- **Control de Pagos**: Anticipos, pagos parciales o totales
- **Reportes Financieros**: Saber qué se ha cobrado y qué está pendiente
- **Estadísticas**: Análisis de ingresos, rentas populares y tendencias
- **Mantenimiento**: Seguimiento del estado de cada equipo

## 🛠️ Stack Tecnológico

### Backend
- **Node.js** + **Express**: Servidor API RESTful
- **PostgreSQL**: Base de datos relacional
- **JWT**: Autenticación segura
- **bcryptjs**: Encriptación de contraseñas
- **PDFKit**: Generación de reportes PDF

### Frontend
- **React 18**: Framework UI moderno
- **Vite**: Build tool ultra-rápido
- **React Router**: Navegación SPA
- **Axios**: Cliente HTTP
- **Recharts**: Gráficos y estadísticas
- **React Big Calendar**: Calendario interactivo

## 📁 Estructura del Proyecto

```
rental-saas/
├── backend/
│   ├── src/
│   │   ├── controllers/     # Lógica de negocio
│   │   ├── routes/          # Endpoints API
│   │   ├── middleware/      # Auth, validaciones
│   │   ├── models/          # Modelos de datos
│   │   ├── database/        # Conexión DB, migraciones
│   │   └── index.js         # Punto de entrada
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/      # Componentes reutilizables
│   │   ├── pages/           # Vistas principales
│   │   ├── services/        # API client
│   │   ├── context/         # Contextos React
│   │   └── main.jsx         # Punto de entrada
│   ├── package.json
│   └── vite.config.js
└── README.md
```

## 🚀 Instalación y Configuración

### Prerrequisitos
- Node.js 18+
- PostgreSQL 14+
- npm o yarn

### 1. Clonar el repositorio
```bash
cd rental-saas
```

### 2. Configurar Backend

```bash
cd backend

# Instalar dependencias
npm install

# Copiar archivo de entorno
cp .env.example .env

# Editar .env con tus credenciales de PostgreSQL
# DB_HOST=localhost
# DB_PORT=5432
# DB_NAME=rental_saas
# DB_USER=postgres
# DB_PASSWORD=tu_password

# Ejecutar migraciones para crear las tablas
npm run migrate

# Iniciar servidor
npm run dev
```

El backend estará disponible en `http://localhost:3000`

### 3. Configurar Frontend

```bash
cd ../frontend

# Instalar dependencias
npm install

# Iniciar servidor de desarrollo
npm run dev
```

El frontend estará disponible en `http://localhost:5173`

## 📊 Modelo de Datos

### Tablas Principales

1. **tenants**: Empresas/organizaciones
2. **users**: Usuarios del sistema
3. **categories**: Categorías de equipos
4. **equipment**: Equipos disponibles para renta
5. **customers**: Clientes
6. **rentals**: Rentas activas e históricas
7. **rental_items**: Detalle de equipos por renta
8. **payments**: Pagos registrados
9. **maintenance**: Órdenes de mantenimiento

## 🔐 Autenticación Multi-Tenant

El sistema usa JWT con aislamiento por tenant:

- Cada request incluye `X-Tenant-ID` header
- Los tokens JWT contienen el `tenant_id`
- Todas las queries filtran automáticamente por tenant

## 📡 Endpoints de la API

### Autenticación
- `POST /api/auth/register` - Registrar usuario
- `POST /api/auth/login` - Iniciar sesión
- `GET /api/auth/profile` - Obtener perfil

### Equipos
- `GET /api/equipment` - Listar equipos
- `POST /api/equipment` - Crear equipo
- `GET /api/equipment/:id` - Obtener equipo
- `PUT /api/equipment/:id` - Actualizar equipo
- `DELETE /api/equipment/:id` - Eliminar equipo
- `GET /api/equipment/availability` - Verificar disponibilidad

### Rentas
- `GET /api/rentals` - Listar rentas
- `POST /api/rentals` - Crear renta
- `GET /api/rentals/:id` - Obtener renta
- `PATCH /api/rentals/:id/status` - Cambiar estado
- `GET /api/rentals/calendar` - Eventos para calendario

### Pagos
- `GET /api/payments` - Listar pagos
- `POST /api/payments` - Registrar pago
- `GET /api/payments/summary` - Resumen financiero

## 💡 Casos de Uso

### 1. Registrar un nuevo equipo
```javascript
POST /api/equipment
{
  "name": "Carpa 10x10",
  "category_id": 1,
  "daily_rate": 500.00,
  "status": "available",
  "specifications": {
    "color": "blanco",
    "capacidad": "50 personas"
  }
}
```

### 2. Crear una renta
```javascript
POST /api/rentals
{
  "customer_id": 1,
  "start_date": "2024-01-15",
  "end_date": "2024-01-20",
  "items": [
    {
      "equipment_id": 1,
      "quantity": 2,
      "unit_price": 500.00,
      "days": 5
    }
  ],
  "tax_rate": 0.16
}
```

### 3. Registrar un pago
```javascript
POST /api/payments
{
  "rental_id": 1,
  "amount": 1000.00,
  "payment_type": "advance",
  "payment_method": "transfer"
}
```

## 🔧 Scripts Disponibles

### Backend
```bash
npm start      # Iniciar en producción
npm run dev    # Iniciar en desarrollo con nodemon
npm run migrate # Ejecutar migraciones
```

### Frontend
```bash
npm run dev    # Servidor de desarrollo
npm run build  # Build para producción
npm run preview # Preview del build
```

## 📱 Funcionalidades del Frontend

- ✅ Login/Registro multi-tenant
- ✅ Dashboard con estadísticas
- ✅ CRUD de equipos
- ✅ Calendario de rentas
- ✅ Gestión de clientes
- ✅ Registro de pagos
- ✅ Reportes financieros
- ✅ Control de mantenimiento

## 🎨 Próximas Mejoras

- [ ] Generación de contratos en PDF
- [ ] Notificaciones por email
- [ ] Integración con pasarelas de pago
- [ ] App móvil React Native
- [ ] Exportación de reportes a Excel
- [ ] Chat de soporte integrado

## 📄 Licencia

MIT License - ver LICENSE para más detalles

## 👥 Soporte

Para dudas o problemas, abrir un issue en el repositorio.

---

**Hecho con ❤️ para facilitar la gestión de rentas**
