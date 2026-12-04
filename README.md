# KUROKAZE | Restaurante-Bar

Sistema web académico de gestión de restaurante-bar con atención por mesas, cocina, caja y administración.

> Estado: desarrollo activo. Rama de integración: `develop`. Las funciones futuras no forman parte de la versión actual.

## Tecnologías

- Frontend: React, TypeScript, Vite, Tailwind CSS.
- Backend: Node.js, Express, Mongoose.
- Base de datos: MongoDB local.
- Autenticación: JWT y bcrypt.
- Comunicación en tiempo real: Socket.IO.

## Requisitos

- Git.
- Node.js y npm (entorno probado: Node 26.13.0, npm 11.20.0).
- MongoDB instalado y ejecutándose en el puerto 27017, con Replica Set local `rs0` para las transacciones.
- VS Code opcional.
- Conexión a Internet para instalar dependencias.

No se requiere Docker ni una clave de Gemini para la versión actual.

## Preparación de MongoDB

Para una instalación local de desarrollo, configura `replication.replSetName: rs0` en el archivo mongod.cfg (bloque YAML `replication:` con `replSetName: rs0` indentado dos espacios). Si ya tienes datos, detén la aplicación y respalda los datos con MongoDB detenido antes de editar la configuración. Reinicia el servicio y, solo si el conjunto aún no está inicializado, ejecuta:

```bash
mongosh --eval "rs.initiate({_id:'rs0',members:[{_id:0,host:'localhost:27017'}]})"
mongosh --eval "db.hello()"
```

Comprueba `setName: rs0` e `isWritablePrimary: true`. Conserva el acceso local y el nombre de tu base existente al actualizar MONGO_URI. Un nodo permite transacciones, pero no ofrece redundancia. Setup no modifica la configuración del servicio MongoDB.

## Instalación local

```bash
git clone --branch develop https://github.com/hatz1302/Kurokaze-Restaurante.git
cd Kurokaze-Restaurante
npm run setup
npm run dev
```

En Windows, comprobar el servicio MongoDB con PowerShell:

```powershell
Get-Service MongoDB
```

Si está detenido, iniciarlo con `Start-Service MongoDB` desde PowerShell con permisos de administrador (si MongoDB fue instalado como servicio).

Abrir http://localhost:5173/. API: http://localhost:4000/api. Estado del backend: http://localhost:4000/api/health.

El comando setup instala las dependencias con npm ci y crea los archivos .env si no existen. Genera automáticamente un JWT_SECRET independiente para cada instalación. No reemplaza configuraciones existentes. Ctrl+C detiene los servidores.

## Usuarios de demostración

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Administrador | admin@kurokaze.pe | 123456 |
| Mozo | mozo@kurokaze.pe | 123456 |
| Cocinero | cocina@kurokaze.pe | 123456 |
| Cajero | caja@kurokaze.pe | 123456 |

Estos usuarios son exclusivamente para pruebas locales. No desplegar públicamente con estas credenciales. Se crean cuando la colección de usuarios está vacía. El seed también crea 20 mesas y la carta inicial de 105 productos cuando sus respectivas colecciones están vacías. No sobrescribe la carta existente.

## Configuración

Los archivos .env.example documentan las variables. Los .env reales no deben subirse a GitHub.

| Archivo | Variable | Valor local |
| --- | --- | --- |
| backend/.env | PORT | 4000 |
| backend/.env | MONGO_URI | mongodb://localhost:27017/kurokaze?replicaSet=rs0 |
| backend/.env | JWT_SECRET | Generado por setup (mínimo 32 caracteres) |
| backend/.env | CLIENT_ORIGIN | http://localhost:5173 |
| frontend/.env | VITE_API_URL | http://localhost:4000/api |
| frontend/.env | VITE_SOCKET_URL | http://localhost:4000 |

Si se cambia un puerto, actualizar las URLs y orígenes correspondientes. Para una prueba aislada, cambiar MONGO_URI a una base nueva antes de iniciar el servidor.

## Funciones actuales

- Inicio de sesión y acceso según rol.
- Mozo: gestión de mesas, pedidos y solicitud de cuenta.
- Cocina: recepción de pedidos, cambio de estado y disponibilidad de productos.
- Caja: cobro registrado por efectivo, tarjeta, Yape o Plin y comprobante imprimible de demostración.
- Administración: panel operativo inicial.
- Actualizaciones en tiempo real con autenticación JWT.

Los pagos no están integrados con pasarelas bancarias. Los comprobantes son demostrativos y no constituyen comprobantes electrónicos autorizados por SUNAT.

## Estructura

```text
Kurokaze-Restaurante/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middlewares/
│   │   ├── models/
│   │   └── routes/
│   └── server.js
├── frontend/
│   └── src/
├── scripts/
│   ├── setup.cjs
│   └── dev.cjs
└── package.json
```

## Comandos de desarrollo

| Comando desde la raíz | Función |
| --- | --- |
| npm run setup | Instalar y configurar |
| npm run dev | Iniciar frontend y backend |
| npm run lint | Analizar código frontend |
| npm run build | Compilar frontend |

Pruebas manuales: iniciar sesión como mozo y cocinero en ventanas independientes, enviar un pedido, marcarlo listo y comprobar las notificaciones. Verificar también el flujo de caja y que reiniciar el servidor conserve los datos. La suite automatizada de backend está pendiente.

## Hoja de ruta

- Gestión de trabajadores y permisos.
- Administración de mesas, capacidad, comensales y QR.
- Catálogo, costos, inventario y movimientos de stock.
- Menú público y carrito por mesa.
- Cuenta por visita, comandas adicionales y notas por producto.
- Pagos y comprobantes de demostración.
- Asistente virtual de atención al cliente con IA, limitado a la carta real.
- Dashboard administrativo de ventas, ganancias y productos más vendidos.
- Pruebas de integración y entrega.

## Solución de problemas

- MongoDB no conecta: comprobar servicio, puerto y MONGO_URI.
- Puerto ocupado: detener la instancia anterior antes de iniciar otra.
- JWT_SECRET ausente: revisar backend/.env; setup no modifica archivos existentes.
- Error de dependencias: comprobar versiones de Node/npm y ejecutar npm run setup.
- Socket.IO no conecta: revisar sesión, URL del backend y CLIENT_ORIGIN.

Proyecto académico en desarrollo.
