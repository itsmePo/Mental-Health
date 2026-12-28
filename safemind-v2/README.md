# SafeMind 2.0 — núcleo offline (0.1.0, desarrollo)

Primer hito técnico. Nombre y apariencia provisionales. La versión 1.0 se mantiene en sus directorios originales; esta aplicación no conecta con su API ni con MongoDB.

## Arranque
```sh
npm ci
npm run test:coverage
npm run build
npm run preview
```

La instalación offline requiere HTTPS o localhost. La primera visita debe terminar de descargar los recursos. Para verificarla: `npx playwright install chromium --with-deps`, `npm run test:e2e`. El test incluye modo avión, registro, bloqueo, recuperación y copia. La carpeta `dist` es el único artefacto publicable en Pages.

## Arquitectura

- React, TypeScript estricto y Vite; sin dependencias de red en ejecución.
- Zod valida registros, preferencias y copias.
- IndexedDB/Dexie guarda un sobre cifrado (no registros en texto plano).
- PBKDF2 SHA-256, 600 000 iteraciones, sal aleatoria, AES-256-GCM con IV aleatorio y metadatos autenticados. Clave no exportable en memoria mientras se usa la aplicación. Bloqueo manual y tras 15 minutos de inactividad.
- Escrituras transaccionales con comparación de revisión y sobre anterior; conflicto explícito en vez de pérdida de datos entre pestañas.
- Copia cifrada importable con su frase original; restauración validada antes de sustituir datos.
- Service worker generado con lista de recursos locales y versión por hash. La caché contiene únicamente recursos de la aplicación, nunca registros personales. Una nueva versión espera a que se cierren las pestañas anteriores.
- No hay cuentas, API, analítica, servicios externos ni transmisión de registros.

## Alcance actual

Registro, edición y eliminación de emociones, crisis, diario, ciclo menstrual (sin predicciones), descanso y hábitos; contactos de confianza y plan personal; historial y resumen de recuentos; selección básica de módulos; cuatro temas de prueba, botón permanente de apoyo y preferencias de companion nominales, todavía sin personajes ni animaciones.

## Limitaciones y fases pendientes

Esta es una **base técnica en desarrollo**, no un producto clínico ni una versión pública final. Pendientes: accesibilidad con usuarios y dispositivos reales, revisión independiente de seguridad y privacidad, calendario completo, cronómetro, ejercicios de calma, estadísticas detalladas, informes y exportaciones selectivas, borrado controlado de datos y recuperación/cambios de frase de acceso; personalización visual completa y companions originales.

Los datos locales pueden perderse si el navegador elimina el almacenamiento; guardar copias cifradas fuera del navegador. La frase de acceso perdida no es recuperable. El cifrado no protege frente a código malicioso ejecutado en el mismo origen, un dispositivo comprometido o una aplicación abierta. Para datos reales, usar un origen dedicado y evitar otras apps no confiables en ese mismo origen; el alojamiento de demostración no implica una auditoría de seguridad. Las llamadas/enlaces a terceros requieren conectividad cuando corresponda.

Antes de publicar una versión estable: pruebas e2e en Chromium y móvil, confirmar caché/offline, revisar accesibilidad y seguridad, y rotar cualquier credencial válida históricamente expuesta de la API anterior. No se debe desplegar esa API como está.
