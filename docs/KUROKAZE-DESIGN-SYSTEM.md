# Kurokaze Design System v1 — 黒風

## Identidad
Restaurante japonés contemporáneo. Composición editorial, fotografía protagonista, sin ornamentos gratuitos. La carta pública usa papel washi; los módulos internos mantienen sumi y priorizan lectura operativa. No cambiar reglas de negocio para resolver problemas visuales.

| Token | Valor | Uso |
|---|---|---|
| Sumi | #171815 | texto, encabezado, acción principal |
| Washi | #F5F1E8 | fondo público |
| Oro | #C3A46A | marca sobre fondo oscuro |
| Bengara | #8B3830 | enlaces, selección y foco |
| Matcha | #42684C | disponibilidad positiva |
| Piedra | #746F64 | texto secundario |
| Línea | #D9D0BF | separación |

Títulos: Shippori Mincho con fallback Georgia. Interfaz: fuente sans existente, Noto Sans cuando esté disponible. Escala: 4, 8, 12, 16, 24, 32, 48 px. Controles principales de al menos 44 px de alto; foco visible; no comunicar estados solo por color. Evitar dorado como texto pequeño sobre washi.

## Componentes
- Encabezado y contenido comparten ancho máximo 1120 px y márgenes automáticos.
- Catálogo: dos columnas móviles, tres en tablet, cuatro en escritorio; tres para resultados cortos en escritorio.
- Detalle: foto 4:3 móvil y composición de dos columnas en escritorio. Mantener nombre, precio, disponibilidad y comentarios.
- Carrito y pagos: preservar validaciones, cantidades, notas y métodos. No presentar pagos simulados como reales.
- Kuro: asistente discreto, recomendaciones reales del catálogo; ocultar durante pago y seguimiento.
- Fotografías: conservar los 105 WebP y su aviso referencial; no inferir ingredientes ni alérgenos a partir de imágenes.
- Movimiento: transiciones breves, respetar prefers-reduced-motion, no animar por decoración.

## Verificación
Inspiración metodológica: UI/UX Pro Max, Web Design Guidelines, Impeccable, Frontend Design, Unslop, Design Motion Principles y Superpowers. No implica instalación ni ejecución de estos agentes.

Antes de aprobar: lint, build, prueba de navegador a 320/390/768/1440 px, navegación por teclado, foco, ausencia de desbordamiento horizontal, imágenes, cantidades, carrito, Kuro y flujo QR. Validar pago y seguimiento con datos de prueba por separado. Revisar módulos internos sin modificar sus flujos. No declarar pruebas aprobadas sin evidencia.

Playwright: ejecutar la prueba de humo documentada en el script de pruebas del frontend con servicios locales activos y una mesa de prueba. No realiza cobros ni envía pedidos.
