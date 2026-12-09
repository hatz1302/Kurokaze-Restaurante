# Guía de diseño de Kurokaze

Dirección visual: restaurante-bar japonés contemporáneo, carácter sobrio, cálido y preciso. Materiales de referencia: sumi, madera oscura, papel washi y fotografía gastronómica referencial. La información y el flujo operativo siempre tienen prioridad sobre el adorno.

## Criterios

- Espaciado en múltiplos de 4 px. Navegación 8–12, controles 12–16, tarjetas 20–24, secciones 24–32.
- Paleta orientativa: sumi `#131714`, pizarra `#252A25`, dorado `#C3A46A`, washi `#F4F0E7`, bermellón `#A34D42`. El rojo no sustituye los estados de error o alerta. No recolorear todos los módulos a la vez.
- Tipografía: Shippori Mincho para la marca y títulos puntuales; Noto Sans JP para japonés; sans-serif de sistema para textos y formularios en español. Usar fuentes de respaldo sin depender de Internet.
- Jerarquía: título principal > subtítulo > texto operativo > metadatos. Evitar etiquetas mayúsculas decorativas repetitivas.
- No usar emojis como iconos funcionales: preferir Lucide. Kuro sí puede mantener su mascota característica.
- Animaciones discretas de 150–200 ms con `prefers-reduced-motion`, sin bloquear clics, formularios ni avisos de estado.
- Las fotos de los 105 platos generadas con IA son referenciales, no fotografías de platos reales. Mantener avisos cuando corresponda.
- Accesibilidad: contraste suficiente, foco visible, zonas táctiles cómodas, etiquetas asociadas y modales navegables.

## Orden de trabajo

1. Login y carta pública: jerarquía, estados, fotografías y pantalla móvil.
2. Dashboard, trabajadores, mesas, inventario: escala, densidad y navegación.
3. Mozo, cocina y caja: priorizar estado, cantidades, contraste y rapidez de operación.
4. Kuro: área de conversación, imagen y botón de selección; conservar seguridad y carrito existente.
5. Validar lint, build y el flujo QR → pedido → cocina → caja → dashboard, en PC y móvil.

## Referencia y crédito

Inspiración metodológica: **Unslop**, de Damir Sokolovsky, https://github.com/heydamir/unslop (licencia CC BY 4.0). La adopción de criterios de revisión no implica que su agente haya ejecutado pruebas o modificado automáticamente estas pantallas.
