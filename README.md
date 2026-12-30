# Delivery Access — proyecto inicial

Aplicación web progresiva (PWA) para iPhone y Android.

## Incluye
- Directorio local de ubicaciones con búsqueda por código, nombre y dirección.
- Crear, editar, eliminar y consultar ubicaciones.
- Campos de dirección, ciudad, estado, ZIP, país, coordenadas, código de acceso, instrucciones y notas.
- Autocompletado de direcciones con Nominatim/OpenStreetMap.
- Mapa Leaflet con marcadores y enlace de navegación.
- Consulta de los registros guardados sin conexión.
- Importación Excel/CSV, exportación Excel y respaldo/restauración JSON.
- Bloqueo opcional con PIN.

## Publicar en GitHub Pages
1. Crea o abre el repositorio `delivery-access`.
2. Sube el contenido de esta carpeta a la raíz del repositorio.
3. En GitHub abre **Settings → Pages**.
4. En **Build and deployment**, elige **Deploy from a branch**.
5. Selecciona `main` y `/ (root)`, guarda.
6. Abre la dirección publicada en Safari o Chrome.
7. En iPhone: botón Compartir → **Añadir a pantalla de inicio**.
   En Android: menú de Chrome → **Instalar aplicación**.

## Plantilla de importación
La primera fila debe contener encabezados. Se reconocen:
`Codigo, Nombre, Direccion, Ciudad, Estado, ZIP, Pais, Latitud, Longitud, Acceso, Instrucciones, Notas`

Se omiten filas sin Código o Dirección y códigos duplicados.

## Importante
- Los registros se guardan en el almacenamiento local del navegador de ese dispositivo. Exporta respaldos periódicamente; borrar datos del navegador puede borrar el directorio.
- Las sugerencias de dirección, las teselas del mapa y la navegación requieren Internet. El directorio guardado sí puede consultarse offline.
- Excel y el mapa usan bibliotecas externas; la primera carga de esas funciones requiere conexión.
- El PIN de esta versión es una protección básica de acceso a la interfaz, no cifrado de los datos. No guardes códigos sensibles reales hasta implementar cifrado y autenticación más robustos.
- Para sincronizar entre dispositivos o hacer respaldo automático en iCloud se necesitaría un servicio de sincronización adicional; esta versión no lo hace automáticamente.
- Nominatim tiene políticas de uso y límites de consulta. Para uso intensivo conviene contratar/configurar un proveedor de geocodificación.
