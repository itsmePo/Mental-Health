# SafeMind 2.0 — núcleo offline en desarrollo

Segundo hito técnico. Nombre y apariencia provisionales. La versión 1.0 permanece en sus directorios originales; esta aplicación no conecta con su API ni con MongoDB.

## Arranque
```sh
npm ci
npm run test:coverage
npm run build
npm run preview
```

La instalación offline requiere HTTPS o localhost. La primera visita debe terminar de descargar los recursos. Para verificar: `npx playwright install chromium --with-deps`, `npm run test:e2e`. La carpeta `dist` es el único artefacto publicable en Pages.

## Arquitectura

- React, TypeScript estricto y Vite; sin dependencias de red en ejecución.
- Zod valida registros, preferencias y copias. Los campos nuevos del segundo hito son opcionales: los registros y copias del primer hito siguen siendo compatibles.
- IndexedDB/Dexie guarda un sobre cifrado (no registros en texto plano).
- PBKDF2 SHA-256, 600 000 iteraciones, sal aleatoria, AES-256-GCM con IV aleatorio y metadatos autenticados. Clave no exportable en memoria mientras se usa la aplicación. Bloqueo manual y tras 15 minutos de inactividad.
- Escrituras transaccionales con comparación de revisión y sobre anterior; conflicto explícito en vez de pérdida de datos entre pestañas.
- Copia cifrada importable con su frase original; restauración validada antes de sustituir datos.
- Service worker generado con lista de recursos locales y versión por hash. La caché contiene únicamente recursos de la aplicación, nunca registros personales. Una nueva versión espera a que se cierren las pestañas anteriores.
- No hay cuentas, API, analítica, servicios externos ni transmisión de registros.

## Alcance actual

### Registros y seguimiento
- CRUD de emociones, crisis, diario, ciclo menstrual (registros de flujo; sin predicciones), descanso y hábitos.
- Etiquetas, síntomas, desencadenantes y estrategias opcionales.
- Calendario mensual, semanal y diario, filtros de módulos visibles y acceso a edición.
- Cronómetro de crisis opcional: inicio persistente cifrado, tiempo transcurrido calculado a partir del instante de inicio, finalización explícita o descarte confirmado. Visualización del tiempo voluntaria. Duración máxima registrable de siete días; si el reloj del dispositivo cambia, la estimación puede variar.
- Resumen descriptivo por intervalo, comparación con el periodo anterior de igual duración y medias únicamente de valores consignados. Sin diagnósticos, rachas ni inferencias causales.
- Contactos de confianza y plan personal accesibles desde el botón permanente de apoyo.

### Privacidad y exportación
- Borrado individual, vaciado por módulo (sin afectar a los demás) y borrado completo con confirmaciones.
- Ocultar módulos no borra los datos. Historial y calendario muestran módulos visibles; el exportador permite seleccionar explícitamente los módulos.
- Informes CSV UTF-8 y PDF reales, generados localmente. Selección de intervalo, módulos y detalles; notas privadas excluidas por defecto. Los CSV neutralizan fórmulas de hoja de cálculo. Los PDF usan una fuente local DejaVu Sans (licencia incluida), con cobertura principalmente latina, griega y cirílica; para conservar todo el texto Unicode utilizar CSV.
- Los informes son archivos no cifrados: aviso y consentimiento explícito antes de exportar. No incluyen contactos ni el plan personal. Las copias cifradas siguen siendo el mecanismo para respaldar el espacio completo.

### Interfaz provisional
Selección básica de módulos, cuatro temas de prueba, botón permanente de apoyo y preferencias de companion nominales, todavía sin personajes ni animaciones.

## Verificación

Las pruebas de modelo, registros, cifrado, cálculo y reportes deben superar el mínimo del 90 % de cobertura de líneas, ramas, declaraciones y funciones del núcleo. Playwright prueba en modo avión: seis módulos, contactos, calendario, cronómetro recuperable, edición, estadísticas, descargas PDF/CSV, borrados, bloqueo y copia/restauración. Las pruebas utilizan datos sintéticos, nunca datos de usuarios.

## Limitaciones y fases pendientes

Esta es una **base técnica en desarrollo**, no un producto clínico ni una versión pública final. Pendientes: accesibilidad con usuarios y dispositivos reales, revisión independiente de seguridad y privacidad, herramientas de calma, información de apoyo por país, seguimiento menstrual por ciclos y más vistas de evolución, cambio seguro de frase de acceso; personalización visual completa y companions originales.

Los datos locales pueden perderse si el navegador elimina el almacenamiento; guardar copias cifradas fuera del navegador. La frase de acceso perdida no es recuperable. El cifrado no protege frente a código malicioso ejecutado en el mismo origen, un dispositivo comprometido o una aplicación abierta. Para datos reales, usar un origen dedicado y evitar otras apps no confiables en ese mismo origen; el alojamiento de demostración no implica una auditoría de seguridad. Las llamadas/enlaces a terceros requieren conectividad cuando corresponda.

Antes de publicar una versión estable: pruebas e2e en Chromium y móvil, confirmar caché/offline, revisar accesibilidad y seguridad, y rotar cualquier credencial válida históricamente expuesta de la API anterior. No se debe desplegar esa API como está.
