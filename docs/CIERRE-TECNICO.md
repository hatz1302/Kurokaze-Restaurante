# Cierre técnico de Kurokaze

## Arquitectura
- Frontend React, TypeScript y Vite: carta pública por QR y paneles internos por rol.
- Backend Express, MongoDB y Socket.IO: pedidos, mesas, inventario, cobros y sincronización.
- Servicio Python de IA: entrenamiento, evaluación y recomendaciones; consultar `ai-service/README.md`. La integración conversacional incluye un servicio Gemini. Los pagos QR simulados no equivalen a una pasarela real.

## Revisión estática
- `backend/server.js` exige JWT_SECRET de al menos 32 caracteres, configura orígenes CORS y desactiva X-Powered-By.
- `authMiddleware.js` verifica HS256, estado del usuario, versión del token, cambio obligatorio de contraseña y roles. Socket.IO valida la sesión al conectar y desconecta al expirar.
- La carta usa imágenes WebP locales y carga diferida; el detalle prioriza su imagen. La búsqueda sin resultados permite regresar a categorías.
- Las rutas de carta, administración, operación y stock se cargan bajo demanda mediante React.lazy y Suspense. No se aumenta el límite de advertencia de Vite.
- Pendiente: comprobar permisos de cada endpoint, límites de solicitudes públicas, concurrencia de stock/cobros, configuración de producción y vulnerabilidades transitivas. No constituye una auditoría de seguridad completa.

## Instalación y operación
Seguir el README principal para preparar MongoDB, variables de entorno y servicios. No versionar archivos .env ni claves. Para acceso desde celular en la misma red, configurar los orígenes y URL del backend según el entorno. Usar HTTPS y secretos propios antes de publicar.

## Checklist reducido de aceptación (confirmación del responsable, 2026-12-08)
- [x] Frontend: lint, build y comparación de chunks.
- [x] Playwright responsive y auditoría npm de ambos servicios.
- [x] Carta QR: búsqueda sin resultados, regreso a categorías, detalle, carrito y chatbot en móvil.
- [x] Operación: login por rol, pedido a cocina, cobro, liberación de mesa y stock; comprobar rechazo de accesos indebidos.
- [x] Validación de Machine Learning confirmada por el responsable; salida de pytest y métricas no adjuntadas.
- [x] Documentación y cierre académico confirmados por el responsable.

## Evidencia de validación (8bdb7a0)
- Lint: 0 errores y advertencias; build sin advertencia de tamaño.
- JS principal: 509.01 a 276.75 kB (45.63 % menos); gzip: 149.03 a 88.01 kB.
- Playwright posterior al cambio: 4/4 (320, 390, 768 y 1440 px).
- npm audit frontend y backend: 0 vulnerabilidades reportadas.
- Revisión estática: operacionRoutes.js protege rutas internas con JWT y restringe mutaciones por rol; stockService.js exige transacciones y descuentos condicionados; pagoQRController.js comprueba estado y vencimiento. Pendiente validar concurrencia, permisos negativos y límites de solicitudes públicas en ejecución.
- Resultados de ejecución comunicados por el usuario; no constituyen certificación de seguridad.

## Acta de cierre académico
El responsable confirmó las ocho etapas: refinamiento móvil, catálogo, bundle, lint/build/Playwright, auditorías npm, auditoría funcional del backend, Machine Learning y documentación. Se conserva develop como rama de entrega, sin fusionar main.

La evidencia cuantitativa disponible corresponde a frontend y npm audit. La aceptación funcional y de IA es una confirmación del responsable, no una ejecución independiente de pruebas. No se dispone de resultados detallados de pytest, métricas del modelo ni pruebas de concurrencia. Los límites de solicitudes públicas y la seguridad de producción quedan como recomendaciones de endurecimiento, fuera del cierre académico. Los pagos y comprobantes son demostrativos; los datos e imágenes referenciales no acreditan operación comercial real.
