DELIVERY ACCESS — PROTOTIPO INICIAL PARA IPHONE

QUÉ INCLUYE
- Directorio local con búsqueda.
- Alta, edición y eliminación de ubicaciones.
- Códigos de acceso ocultables.
- Importación de Excel (.xlsx) o CSV (el lector XLSX requiere internet al importar).
- Exportación y restauración de respaldo JSON.
- Interfaz en español y caché para uso offline después de la primera carga.

LIMITACIONES IMPORTANTES
1. Esto es un prototipo web instalable (PWA), no una app nativa publicada en App Store.
2. Para instalarla como icono y habilitar el modo offline correctamente, los archivos deben estar publicados en un sitio HTTPS. Abrir el HTML directamente desde Archivos no activa todas las funciones PWA.
3. El PIN es un bloqueo básico de interfaz; NO es cifrado fuerte del almacenamiento. Este prototipo no implementa Face ID nativo ni iCloud automático.
4. Los códigos de acceso se guardan localmente en IndexedDB en el dispositivo. El respaldo JSON incluye esos códigos sin cifrado: guárdalo en un lugar seguro.
5. No ingreses códigos reales especialmente sensibles hasta que se implemente una versión con cifrado robusto y autenticación nativa.

INSTALACIÓN EN IPHONE (DESPUÉS DE PUBLICAR EN HTTPS)
1. Abre la dirección HTTPS en Safari.
2. Toca Compartir > Añadir a pantalla de inicio.
3. Abre el icono Delivery Access.
4. Configura el PIN inicial.
5. Para usar sin conexión, abre la app una vez con internet y deja que cargue completamente.
6. En Importar / respaldo, selecciona tu archivo Excel o CSV.

IMPORTACIÓN
- Usa la hoja "Ubicaciones" de la plantilla Excel entregada.
- Mantén los encabezados originales.
- El campo Codigo debe ser único. Si se importa otro registro con el mismo Codigo, se actualiza.
- Para importación XLSX se carga SheetJS desde CDN; se necesita internet en el momento de importar.
