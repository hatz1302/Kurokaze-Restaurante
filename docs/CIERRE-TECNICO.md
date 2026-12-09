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

## Checklist reducido de aceptación
- [ ] Frontend: `npm ci`, `npm run lint`, `npm run build`; comparar chunks con la compilación anterior (508.90 kB JS principal, 148.95 kB gzip, según registro previo).
- [ ] Carta QR: búsqueda sin resultados, regreso a categorías, detalle, carrito y chatbot en móvil.
- [ ] Operación: login por rol, pedido a cocina, cobro, liberación de mesa y stock; comprobar rechazo de accesos indebidos.
- [ ] Dependencias: `npm audit` en frontend y backend; ejecutar pruebas existentes de IA (`python -m pytest` desde ai-service con dependencias instaladas).

Las cinco verificaciones móviles previas fueron confirmadas por el usuario. Las pruebas posteriores a estos cambios quedan pendientes de ejecución; no se han medido tamaños nuevos ni certificado seguridad.
