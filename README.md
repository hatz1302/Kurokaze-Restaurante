# KUROKAZE | Restaurante-Bar

Sistema web académico de gestión de restaurante-bar con atención por mesas, cocina, caja y administración.

> Estado: cierre de la versión académica confirmado por el responsable del proyecto. Rama de integración y entrega: `develop`. Consultar [cierre técnico y evidencias](docs/CIERRE-TECNICO.md). No equivale a certificación para producción.

## Tecnologías

- Frontend: React, TypeScript, Vite, Tailwind CSS.
- Backend: Node.js, Express, Mongoose.
- Base de datos: MongoDB local.
- Autenticación: JWT y bcrypt.
- Comunicación en tiempo real: Socket.IO.

## Manual de instalación desde cero (Windows)

Seguir los pasos en orden. Se requiere acceso al repositorio y conexión a Internet para descargar programas y dependencias. No se necesita Docker, Atlas, una API de SUNAT ni una cuenta Gemini.

### 1. Instalar los programas

| Programa | Versión / indicación | Descarga oficial |
| --- | --- | --- |
| Git | Windows x64, agregar al PATH | [Git](https://git-scm.com/download/win) |
| Node.js y npm | Entorno registrado: Node 26.13.0 y npm 11.20.0; usar instalador Windows x64 de una versión compatible | [Node.js](https://nodejs.org/en/download) |
| MongoDB Community Server | Versión compatible con Windows y replica sets; instalar como servicio MongoDB | [MongoDB](https://www.mongodb.com/try/download/community) |
| MongoDB Shell | mongosh para Windows x64, agregar al PATH | [mongosh](https://www.mongodb.com/try/download/shell) |
| Python | 3.12 x64, incluir lanzador py | [Python para Windows](https://www.python.org/downloads/windows/) |
| VS Code | Opcional | [VS Code](https://code.visualstudio.com/download) |

MongoDB Compass es opcional. Abrir una nueva terminal PowerShell después de instalar y comprobar:

```powershell
git --version
node --version
npm --version
mongosh --version
py -3.12 --version
```

Si PowerShell bloquea npm.ps1, usar npm.cmd en lugar de npm. No es necesario cambiar la política de ejecución.

### 2. Configurar MongoDB Replica Set

Instalar MongoDB como servicio local. Abrir PowerShell como administrador y localizar su configuración:

```powershell
Get-Service MongoDB
Get-CimInstance Win32_Service -Filter "Name='MongoDB'" | Select-Object PathName
```

La ruta indicada por --config identifica mongod.cfg (habitualmente dentro de C:\Program Files\MongoDB\Server\<versión>\bin). Detener el servicio con Stop-Service MongoDB. Si hay datos existentes, respaldarlos antes de cambiar la configuración. Abrir el archivo como administrador, conservar sus opciones existentes y agregar o ajustar un único bloque:

```yaml
replication:
  replSetName: rs0
```

Mantener net.bindIp en localhost/127.0.0.1 y el puerto 27017. Guardar y ejecutar:

```powershell
Start-Service MongoDB
mongosh --eval "rs.status()"
```

Solo si indica que el conjunto no está inicializado, ejecutar:

```powershell
mongosh --eval "rs.initiate({_id:'rs0',members:[{_id:0,host:'localhost:27017'}]})"
```

Esperar unos segundos y comprobar:

```powershell
mongosh --eval "db.hello()"
```

Debe mostrar setName: rs0 e isWritablePrimary: true. No reinicializar un conjunto existente ni borrar datos. El replica set de un nodo permite transacciones, no redundancia.

### 3. Descargar e instalar Kurokaze

Desde una carpeta de trabajo en PowerShell:

```powershell
git clone --branch develop https://github.com/hatz1302/Kurokaze-Restaurante.git
cd Kurokaze-Restaurante
npm run setup
```

Setup instala backend y frontend con npm ci, genera los .env si faltan y crea un JWT_SECRET independiente. No modifica configuraciones existentes ni instala MongoDB o Python.

### 4. Configurar los pagos QR de demostración

Abrir backend/.env y conservar las variables generadas. Agregar (o actualizar, sin duplicar):

```dotenv
NODE_ENV=development
PAGOS_SIMULADOS=true
```

Iniciar temporalmente desde la raíz:

```powershell
npm run dev
```

Esperar la conexión a MongoDB y el seed inicial. En otra terminal consultar el identificador del administrador de demostración:

```powershell
mongosh "mongodb://localhost:27017/kurokaze?replicaSet=rs0" --quiet --eval "db.usuarios.findOne({email:'admin@kurokaze.pe'},{_id:1,rol:1})"
```

Copiar únicamente los 24 caracteres hexadecimales del ObjectId (sin comillas ni ObjectId). Si no existe el usuario, revisar la base configurada y el seed; en una base existente usar un administrador activo autorizado. Detener npm run dev con Ctrl+C y agregar en backend/.env:

```dotenv
QR_RESPONSABLE_ID=REEMPLAZAR_POR_ID_DEL_ADMINISTRADOR
```

No copiar el identificador de otra computadora. Esta configuración es exclusivamente local y habilita pagos ficticios.

### 5. Preparar Machine Learning (primera instalación)

En otra terminal, desde la raíz del repositorio:

```powershell
cd ai-service
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m app.train
New-Item -ItemType Directory -Force artifacts/baseline_v1
Copy-Item artifacts/intent_model.joblib artifacts/baseline_v1/intent_model.joblib
.\.venv\Scripts\python.exe -m app.optimize_v2
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

El entrenamiento V2 puede tardar varios minutos. Los artefactos no están en Git: se generan localmente. Si ya existe artifacts/experiment_v2, conservarlo y no repetir la optimización. No cargar modelos de origen desconocido. Más detalles en [ai-service/README.md](ai-service/README.md).

### 6. Ejecutar el sistema

Mantener MongoDB iniciado. Abrir dos terminales:

**Terminal 1 — desde la raíz:**

```powershell
npm run dev
```

**Terminal 2 — desde la raíz:**

```powershell
cd ai-service
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

No es necesario activar el entorno virtual. En siguientes ejecuciones no repetir setup ni entrenamiento si ya están preparados.

| Servicio | Dirección |
| --- | --- |
| Sistema web | http://localhost:5173/ |
| Backend (estado) | http://localhost:4000/api/health |
| Machine Learning (estado) | http://127.0.0.1:8000/health |
| FastAPI Swagger | http://127.0.0.1:8000/docs |

En el estado de FastAPI comprobar model_ready: true y que model_version corresponda a V2. Gemini es opcional: solo si se dispone de clave propia, configurar GEMINI_API_KEY y GEMINI_MODEL en backend/.env y reiniciar. No compartir claves. Ctrl+C detiene cada terminal.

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

- MongoDB no conecta: comprobar servicio, puerto y MONGO_URI; si las transacciones fallan, verificar rs0 e isWritablePrimary.
- Checkout de prueba deshabilitado: revisar NODE_ENV=development y PAGOS_SIMULADOS=true en backend/.env y reiniciar.
- Falta configurar responsable técnico QR: consultar el ObjectId del administrador local y actualizar QR_RESPONSABLE_ID.
- Chatbot sin modelo: comprobar FastAPI /health, entorno Python y artefactos V2.
- Comando no reconocido: reabrir PowerShell y revisar PATH; para Python comprobar py -3.12 --version.
- Puerto ocupado: detener la instancia anterior antes de iniciar otra.
- JWT_SECRET ausente: revisar backend/.env; setup no modifica archivos existentes.
- Error de dependencias: comprobar versiones de Node/npm y ejecutar npm run setup.
- Socket.IO no conecta: revisar sesión, URL del backend y CLIENT_ORIGIN.

Proyecto académico — versión de entrega en `develop`.


## Comprobantes académicos

La carta QR y caja tradicional permiten boleta simple, boleta con DNI (8 dígitos y nombre) y factura (RUC de 11 dígitos, razón social y dirección fiscal). No existe integración RENIEC/SUNAT. Usar datos ficticios. Los comprobantes no tienen validez tributaria.

En carta QR el contacto es opcional; no hay envío automático. Tras confirmar el pago, Mis pedidos permite consultar e imprimir o guardar como PDF desde el diálogo del navegador. Caja consulta la copia desde Pagos QR de prueba del día. Los pagos QR simulados no se incluyen en ventas tradicionales. Los datos QR se conservan en IntentoPagoQR; el seguimiento requiere las claves privadas del navegador y caja requiere autenticación y rol autorizado. No compartir las claves ni utilizar datos reales en la demostración.

### Lista de pruebas de aceptación (para repetir en otra instalación)

- Ejecutar lint, build y Playwright del frontend.
- Confirmar cada tipo de comprobante QR y comprobar coincidencia de número, importe y productos en Mis pedidos y caja.
- Rechazar DNI/RUC incompletos, nombre o dirección requeridos vacíos; probar contacto vacío e inválido.
- Probar pago rechazado, vencido, efectivo confirmado por caja y reintento sin duplicar pedido ni descuento de stock.
- Reiniciar backend y comprobar recuperación de comprobantes en el mismo navegador y caja.
- Comprobar que mozo/cocina y consultas públicas sin clave no acceden a datos personales.
- Cobrar una orden tradicional por cada tipo de comprobante, recuperar la copia y verificar liberación de mesa y ventas.
- Imprimir y guardar PDF desde PC y celular compatible.
