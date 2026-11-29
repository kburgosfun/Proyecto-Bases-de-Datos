# GastroStock — Sistema Integral de Inventario + POS para Restaurante

Aplicación web local que integra la gestión de inventario con un punto de venta (POS).
La lógica de negocio crítica reside en la base de datos MySQL 8.0 (triggers, procedimientos
almacenados, vistas y restricciones). Backend en Node.js + Express, frontend en React.

Proyecto académico para la materia de Bases de Datos.

## Arquitectura

```
React SPA  ->  API REST (Express, auth JWT + roles)  ->  MySQL 8.0
                                                          (tablas, constraints,
                                                           triggers, procedimientos, vistas)
```

## Roles

| Rol                   | Permisos |
|-----------------------|----------|
| Administrador         | Acceso total, incluida gestión de usuarios y roles |
| Gerente de inventario | Insumos, categorías, proveedores, compras, ajustes, productos, recetas, reportes. No vende |
| Cajero/Mesero         | Registrar ventas en el POS, ver reportes de ventas. No gestiona inventario |

## Requisitos previos

- Node.js 20+
- MySQL 8.0 (local) **o** Docker + Docker Compose

## Opción A: Ejecutar con Docker (recomendado para la demo)

```bash
docker compose up --build
```

Esto levanta tres servicios: `db` (MySQL 8.0), `backend` y `frontend`.
Al inicializar la base de datos vacía, MySQL ejecuta automáticamente, en orden, los scripts
de la carpeta `db/`:

1. `01_schema.sql`               - tablas, claves, constraints (DDL)
2. `02_views_procs_triggers.sql` - triggers, procedimientos y vistas (PL)
3. `03_seed.sql`                 - datos de ejemplo en español (DML)
4. `04_functions.sql`            - funciones almacenadas y vista de rentabilidad
5. `05_admin.sql`                - usuarios, roles y privilegios de MySQL
6. `06_consultas_ejemplo.sql`    - consultas básicas y avanzadas de demostración

- API:      http://localhost:3001/api/health
- Frontend: http://localhost:5173

Para reiniciar desde cero (borra los datos):

```bash
docker compose down -v
docker compose up --build
```

## Opción B: Ejecutar sin Docker (MySQL local)

1. Asegúrate de que el servicio MySQL 8.0 esté corriendo.
2. Copia `.env.example` a `.env` y ajusta credenciales si es necesario
   (por defecto usuario `root`, contraseña `root`, base `inventario_pos`).
3. Crea la base de datos y carga esquema, objetos y seed:

   ```bash
   cd backend
   npm install
   npm run db:setup
   ```

   `db:setup` crea la base `inventario_pos` (si no existe) y ejecuta en orden los tres
   scripts de `db/`.

4. Levanta el backend:

   ```bash
   npm start
   ```

5. Levanta el frontend (en otra terminal):

   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Pruebas

Las pruebas de integración se ejecutan contra una base de datos de prueba
(`inventario_pos_test`) que la suite crea y destruye.

```bash
cd backend
npm test
```

Incluye pruebas de base de datos (esquema, triggers, procedimientos, vistas), pruebas de API
(incluida autorización por rol) y 8 pruebas basadas en propiedades con `fast-check`.

## Estructura del repositorio

```
.
├── db/                 # Scripts SQL (schema, objetos programados, seed)
├── backend/            # API Node.js + Express
│   ├── src/
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   └── db/
│   └── tests/
├── frontend/           # SPA React
├── docker-compose.yml
└── README.md
```