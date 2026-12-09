# KUROKAZE | Restaurante-Bar

Sistema web académico de gestión de restaurante-bar con atención por mesas, cocina, caja y administración.

> Estado: cierre de la versión académica confirmado por el responsable del proyecto. Rama de integración y entrega: `develop`. Consultar [cierre técnico y evidencias](docs/CIERRE-TECNICO.md). No equivale a certificación para producción.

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

No se requiere Docker. Gemini es opcional; para el asistente híbrido configura GEMINI_API_KEY y GEMINI_MODEL en backend/.env. El servicio Python se inicia por separado.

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

## Preparar el asistente Kuro (Windows)

Instalar Python 3.12 y abrir otra terminal desde la raíz. Seguir [las instrucciones de entrenamiento V2](ai-service/README.md#primera-instalación-generar-v2) después de crear el entorno e instalar requirements.txt. Iniciar FastAPI con el comando indicado allí y comprobar http://127.0.0.1:8000/health. Gemini es opcional. No compartir claves ni artefactos de origen desconocido.

## Acceso desde el celular

En desarrollo Vite escucha en el puerto 5173 y reenvía API y Socket.IO al backend local en 4000. No es necesario cambiar las IP de VITE_API_URL o VITE_SOCKET_URL para este modo. Abrir localhost:5173 en la PC, entrar a Administración > Mesas y QR y seleccionar la dirección de red correcta en Ver QR. Si hay varios adaptadores, usar ipconfig para identificar la IPv4 de Wi-Fi o Ethernet. Ambos dispositivos deben estar en la misma red privada. Si Windows solicita permiso de firewall, permitir Node únicamente en redes privadas; no desactivar el firewall ni abrir puertos en el router. No exponer esta instalación de demostración a Internet.

Al cambiar de red, reiniciar npm run dev y volver a generar el PNG del QR. El identificador de mesa se conserva, pero los QR impresos con una IP anterior no se actualizan automáticamente. Si el teléfono no conecta, comprobar aislamiento de clientes Wi-Fi y probar primero la URL de red desde la PC.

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

- Carta pública responsive por QR, carrito, seguimiento de pedidos y asistente Kuro.
- Inicio de sesión y acceso según rol.
- Mozo: gestión de mesas, pedidos y solicitud de cuenta.
- Cocina: recepción de pedidos, cambio de estado y disponibilidad de productos.
- Caja: cobro registrado por efectivo, tarjeta, Yape o Plin y comprobante imprimible de demostración.
- Administración: trabajadores, mesas y QR, productos, inventario y dashboard de ventas, ranking y márgenes estimados.
- Actualizaciones en tiempo real con autenticación JWT.

Los pagos no están integrados con pasarelas bancarias. Los comprobantes son demostrativos y no constituyen comprobantes electrónicos autorizados por SUNAT.

## Estructura

```text
Kurokaze-Restaurante/
├── ai-service/         # Clasificación y recomendaciones
├── docs/               # Cierre técnico y evidencias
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

Pruebas manuales: iniciar sesión como mozo y cocinero en ventanas independientes, enviar un pedido, marcarlo listo y comprobar las notificaciones. Verificar también el flujo de caja y que reiniciar el servidor conserve los datos. Ejecutar `npm test --prefix backend` y las pruebas Python indicadas en ai-service/README.md.

## Inteligencia artificial y alcance académico

Kuro es el asistente exclusivo de la carta QR. Express consulta FastAPI en 127.0.0.1:8000; el clasificador V2 utiliza TF-IDF de palabras y caracteres y regresión logística. El recomendador usa similitud del coseno y el catálogo público con precios y disponibilidad. Gemini interpreta consultas cuando está configurado; no tiene acceso directo a MongoDB ni ejecuta cobros. El cliente confirma los productos en el carrito.

El dataset V2 contiene 960 ejemplos de entrenamiento y 240 de evaluación independiente, distribuidos en doce intenciones. Los artefactos locales y reportes de evaluación no se incluyen en Git. No confundir métricas del clasificador con la calidad del chatbot híbrido completo.

El dashboard separa pagos simulados, no clasificados y explícitamente no simulados. El margen basado en recetas es parcial y usa costos actuales; el escenario académico del 40% no representa utilidad real.

## Catálogo visual

El catálogo original contiene 105 productos. Las descripciones son referenciales. Las 105 imágenes referenciales generadas con IA se incluyen en frontend/public/productos/ en formato WebP. El registro backend/src/config/fotosCatalogo.json vincula cada nombre con su ruta local y procedencia. Ejecutar primero `node backend/scripts/importarFotos.js` y después `node backend/scripts/importarFotos.js --aplicar`. No sobrescribe imágenes existentes. Las ilustraciones de respaldo se usan si una imagen no está disponible. Las imágenes generadas no representan fotografías reales del restaurante. No publicar fotos sin autorización.

## Demostración final

1. Iniciar MongoDB, Express, Vite y FastAPI.
2. Abrir una mesa por QR, consultar a Kuro y agregar una recomendación al carrito.
3. Confirmar un pago simulado y comprobar cocina, entrega y cierre.
4. Abrir el dashboard como administrador y verificar ventas, ranking e inventario.
5. Mostrar reportes locales de evaluación V2 y explicar límites: datos sintéticos, recetas referenciales, pagos de prueba y ausencia de información nutricional verificada.

## Solución de problemas

- MongoDB no conecta: comprobar servicio, puerto y MONGO_URI.
- Puerto ocupado: detener la instancia anterior antes de iniciar otra.
- JWT_SECRET ausente: revisar backend/.env; setup no modifica archivos existentes.
- Error de dependencias: comprobar versiones de Node/npm y ejecutar npm run setup.
- Socket.IO no conecta: revisar sesión, URL del backend y CLIENT_ORIGIN.

Proyecto académico — versión de entrega en `develop`.


## Comprobantes académicos

La carta QR y caja tradicional permiten boleta simple, boleta con DNI (8 dígitos y nombre) y factura (RUC de 11 dígitos, razón social y dirección fiscal). No existe integración RENIEC/SUNAT. Usar datos ficticios. Los comprobantes no tienen validez tributaria.

En carta QR el contacto es opcional; no hay envío automático. Tras confirmar el pago, Mis pedidos permite consultar e imprimir o guardar como PDF desde el diálogo del navegador. Caja consulta la copia desde Pagos QR de prueba del día. Los pagos QR simulados no se incluyen en ventas tradicionales. Los datos QR se conservan en IntentoPagoQR; el seguimiento requiere las claves privadas del navegador y caja requiere autenticación y rol autorizado. No compartir las claves ni utilizar datos reales en la demostración.

### Pruebas de aceptación pendientes de ejecución local

- Ejecutar lint, build y Playwright del frontend.
- Confirmar cada tipo de comprobante QR y comprobar coincidencia de número, importe y productos en Mis pedidos y caja.
- Rechazar DNI/RUC incompletos, nombre o dirección requeridos vacíos; probar contacto vacío e inválido.
- Probar pago rechazado, vencido, efectivo confirmado por caja y reintento sin duplicar pedido ni descuento de stock.
- Reiniciar backend y comprobar recuperación de comprobantes en el mismo navegador y caja.
- Comprobar que mozo/cocina y consultas públicas sin clave no acceden a datos personales.
- Cobrar una orden tradicional por cada tipo de comprobante, recuperar la copia y verificar liberación de mesa y ventas.
- Imprimir y guardar PDF desde PC y celular compatible.
