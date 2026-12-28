# SafeMind 2.0 — núcleo offline en desarrollo

Tercer hito técnico. Nombre y apariencia provisionales. La versión 1.0 permanece en sus directorios originales; esta aplicación no conecta con su API ni con MongoDB.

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
- Zod valida registros, preferencias y copias. Los campos de los hitos segundo y tercero son opcionales: los registros y copias anteriores siguen siendo compatibles.
- IndexedDB/Dexie guarda un sobre cifrado (no registros en texto plano).
- PBKDF2 SHA-256, 600 000 iteraciones, sal aleatoria, AES-256-GCM con IV aleatorio y metadatos autenticados. Clave no exportable en memoria mientras se usa la aplicación. Bloqueo manual y tras 15 minutos de inactividad.
- Escrituras transaccionales con comparación de revisión y sobre anterior; conflicto explícito en vez de pérdida de datos entre pestañas.
- Copia cifrada importable con su frase original; restauración validada antes de sustituir datos.
- Service worker generado con lista de recursos locales y versión por hash. La caché contiene únicamente recursos de la aplicación, nunca registros personales. Una nueva versión espera a que se cierren las pestañas anteriores.
- No hay cuentas, API, analítica, servicios externos ni transmisión de registros.

## Alcance actual

### Registros y seguimiento
- CRUD de emociones, crisis, diario, ciclo menstrual (registros diarios de flujo y periodos con inicio/final; sin predicciones), descanso y hábitos.
- Etiquetas, síntomas, desencadenantes y estrategias opcionales.
- Calendario mensual, semanal y diario, filtros de módulos visibles y acceso a edición.
- Cronómetro de crisis opcional: inicio persistente cifrado, tiempo transcurrido calculado a partir del instante de inicio, finalización explícita o descarte confirmado. Visualización del tiempo voluntaria. Duración máxima registrable de siete días; si el reloj del dispositivo cambia, la estimación puede variar.
- Resumen descriptivo por intervalo, comparación con el periodo anterior de igual duración y medias únicamente de valores consignados. Sin diagnósticos, rachas ni inferencias causales.
- Contactos de confianza y plan personal accesibles desde el botón permanente de apoyo.
- Historial menstrual de fechas reales, duración de periodos cerrados e intervalos entre inicios. No se estiman ovulación, fertilidad ni días futuros. Los periodos abiertos se visualizan como registrados hasta hoy, sin afirmar que el sangrado siga activo. Se rechazan fechas futuras o solapamientos.

### Privacidad y exportación
- Borrado individual, vaciado por módulo (sin afectar a los demás) y borrado completo con confirmaciones. El vaciado menstrual incluye tanto los periodos como registros diarios.
- Cambio de frase con reautenticación de la frase anterior, sal y clave nuevas, re-cifrado y reemplazo atómico. La sesión previa queda invalidada. Las copias anteriores conservan su frase antigua: exportar una copia nueva tras el cambio.
- Ocultar módulos no borra los datos. Historial y calendario muestran módulos visibles; el exportador permite seleccionar explícitamente los módulos.
- Informes CSV UTF-8 y PDF reales, generados localmente. Selección de intervalo, módulos y detalles; notas privadas excluidas por defecto. Los CSV neutralizan fórmulas de hoja de cálculo. Los PDF usan una fuente local DejaVu Sans (licencia incluida), con cobertura principalmente latina, griega y cirílica; para conservar todo el texto Unicode utilizar CSV.
- Los informes son archivos no cifrados: aviso y consentimiento explícito antes de exportar. No incluyen contactos ni el plan personal. Las copias cifradas siguen siendo el mecanismo para respaldar el espacio completo.

### Interfaz provisional
Selección y orden de módulos, favoritos y tres disposiciones de inicio (tarjetas, lista, favoritos). Cuatro temas de prueba, botón permanente de apoyo y preferencias de companion nominales, todavía sin personajes ni animaciones. Accesos rápidos configurables; el plan de apoyo y la baja estimulación permanecen disponibles.

### Calma y accesibilidad
- Espacio de calma con respiración suave, anclaje por sentidos saltable y área tranquila; mensaje personal y herramientas configurables. Disponible también con la bóveda bloqueada, sin mostrar datos privados.
- No hay sonidos obligatorios, objetivos ni animaciones necesarias. Las indicaciones automáticas de respiración son opt-in y no comienzan solas. Se detienen al activar baja estimulación. No se fuerza el ritmo, ni se incluyen retenciones de aire.
- Modo de baja estimulación reversible: interfaz neutra y lista sencilla, sin transiciones, sin gráfica mensual ni temporizadores visibles por defecto. Conserva preferencias originales, registros y accesos. Respeta la preferencia del sistema de reducir movimiento también fuera de ese modo.
- Ayuda mediante diálogo nativo, con foco de teclado, Escape y devolución de foco; enlace para saltar al contenido.

Referencias de orientación general para las herramientas de calma (contenido redactado de forma propia, no reproduce una terapia clínica): [NHS — respiración suave](https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/), [Oxford Health NHS — atención al entorno y a los sentidos](https://oxfordhealth.nhs.uk/camhs/self-care/sleep/relaxation/ground-yourself/). Las referencias no se solicitan durante el uso offline.

## Verificación

Las pruebas de modelo, registros, cifrado, cálculo y reportes deben superar el mínimo del 90 % de cobertura de líneas, ramas, declaraciones y funciones del núcleo. Playwright prueba en modo avión: seis módulos, contactos, calendario, cronómetro recuperable, edición, estadísticas, descargas PDF/CSV, borrados, bloqueo y copia/restauración. Un recorrido adicional en un viewport móvil de 360 px verifica calma, periodos, preferencias, rotación de frase y controles de teclado; axe-core automatiza comprobaciones de accesibilidad en pantallas seleccionadas. No equivale a una certificación WCAG ni a pruebas con lectores reales. Las pruebas utilizan datos sintéticos, nunca datos de usuarios.

## Limitaciones y fases pendientes

Esta es una **base técnica en desarrollo**, no un producto clínico ni una versión pública final. Pendientes: accesibilidad con usuarios y dispositivos reales, revisión independiente de seguridad y privacidad, información de apoyo por país, más vistas de evolución, revisión práctica de accesibilidad con lectores de pantalla y dispositivos reales; personalización visual completa y companions originales.

Los datos locales pueden perderse si el navegador elimina el almacenamiento; guardar copias cifradas fuera del navegador. La frase de acceso perdida no es recuperable. El cifrado no protege frente a código malicioso ejecutado en el mismo origen, un dispositivo comprometido o una aplicación abierta. Para datos reales, usar un origen dedicado y evitar otras apps no confiables en ese mismo origen; el alojamiento de demostración no implica una auditoría de seguridad. Las llamadas/enlaces a terceros requieren conectividad cuando corresponda.

Antes de publicar una versión estable: pruebas e2e en Chromium y móvil, confirmar caché/offline, revisar accesibilidad y seguridad, y rotar cualquier credencial válida históricamente expuesta de la API anterior. No se debe desplegar esa API como está.
