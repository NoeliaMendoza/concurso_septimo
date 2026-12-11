# Radar SD

Mapa de oportunidades comerciales del cantón Santo Domingo, Ecuador. Permite explorar el índice por rubro, consultar los tres rubros más subatendidos de una celda y comparar dos ubicaciones antes de visitar los locales.

## Ejecutar en local

Requiere Node.js 22.12 o superior.

```powershell
npm.cmd install
npm.cmd run dev
```
ej
Abre la dirección que muestra Vite. En macOS o Linux usa `npm` en lugar de `npm.cmd`. El catálogo local arranca sin credenciales y cubre el límite del cantón. Las celdas grises indican registros insuficientes para calcular el índice.

## Datos y responsabilidades

| Módulo | Responsabilidad | Archivos |
| --- | --- | --- |
| Importación de datos | Persona A | `src/features/radar/sources.ts`, `src/features/radar/data/` |
| Cuadrícula y motor del índice | Persona A | `src/features/radar/engine.ts`, `src/features/radar/model.ts` |
| Mapa y selector de negocio | Persona B | `src/features/radar/ZoneMap.tsx`, `src/app/App.tsx` |
| Panel de zona y modo inverso | Motor de A e interfaz de B | `src/features/radar/ZoneDetails.tsx` |
| Simulador y comparador de pines | Motor de A e interfaz de B | `src/features/radar/PinComparison.tsx` |

El [límite cantonal](src/features/radar/data/canton.geojson) corresponde al DPA 2301 de la capa de 2023 del Geoportal de Gestión de Riesgos, generalizado para el visor. El filtro usa las [circunscripciones de la capa parroquial](src/features/radar/data/parroquias.geojson), que representa a la cabecera urbana en conjunto. El [catálogo OSM](src/features/radar/data/openstreetmap.json) contiene atributos seleccionados de OpenStreetMap, disponible bajo ODbL 1.0. La fecha de corte en el JSON y en la interfaz corresponde a la copia utilizada. [Capa cantonal de la SNGR](https://sgrportal.gestionderiesgos.gob.ec/server/rest/services/0_GDB_MIN_PUB/LIMITE_CANTONAL/FeatureServer/0) · [Capa parroquial de la SNGR](https://sgrportal.gestionderiesgos.gob.ec/server/rest/services/0_GDB_MIN_PUB/LIMITE_PARROQUIAL/FeatureServer/0) · [Licencia y atribución OSM](https://www.openstreetmap.org/copyright)

El [extracto comercial de Overture Maps](src/features/radar/data/overture.json) conserva los candidatos con nombre, un rubro reconocido y confianza de existencia de al menos 0,5 (ajustable con `--min-confidence`). El motor elimina duplicados del mismo rubro y nombre normalizado a menos de 50 m, con prioridad para el punto de OSM. La confianza de Overture sirve como filtro de incorporación. La operación actual de cada local requiere verificación. Los archivos de origen permanecen separados y el extracto conserva las licencias de origen. [Guía de Overture Places](https://docs.overturemaps.org/guides/places/) · [Licencias y atribución](https://docs.overturemaps.org/attribution/)

La capa [WorldPop Ecuador 2025](src/features/radar/data/worldpop.json) es un recorte de los conteos residenciales modelados de la versión restringida R2025A v1. Bondarenko et al. (2025), WorldPop, University of Southampton. La ficha suma los píxeles cuyo centro cae dentro del radio y redondea el resultado para mostrarlo como contexto. El índice se calcula con los registros comerciales y de afluencia. [Conjunto original de WorldPop](https://doi.org/10.5258/SOTON/WP00839) · [Licencia CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

### Cargar el CSV propio

Añade los lugares levantados en campo a [afluencia.csv](src/features/radar/data/afluencia.csv). La plantilla empieza vacía. Usa UTF-8, punto decimal y el encabezado `nombre,latitud,longitud,peso`. El peso debe ser un entero del 1 al 5. Usa comillas dobles si el nombre contiene comas y escribe dos comillas para representar una comilla literal. Se omiten filas inválidas, duplicadas y ubicaciones fuera del cantón. Si un lugar propio coincide por nombre y está a menos de 35 m de un punto de OSM, prevalece el lugar propio.

### Actualizar OpenStreetMap

Puedes sustituir el JSON local por una respuesta Overpass con `elements` y `osm3s.timestamp_osm_base`. Usa `out center;` para recibir las coordenadas de vías y relaciones, además de nodos. También puedes regenerar el archivo desde el [extracto de Ecuador de Geofabrik](https://download.geofabrik.de/south-america/ecuador.html):

```powershell
python -m pip install osmium
python scripts/extraer-osm.py ruta/al/ecuador-latest.osm.pbf src/features/radar/data/openstreetmap.json
```

El extractor trabaja sobre la extensión rectangular y la aplicación descarta los puntos que caen fuera del polígono. Tras actualizar cualquiera de las fuentes, vuelve a compilar para incluir los cambios en la PWA.

### Actualizar las fuentes complementarias

Instala la herramienta `overturemaps` y descarga `place` en formato GeoJSON Sequence. Lee `last_release` del archivo `.state` generado por la herramienta y usa ese valor al preparar el extracto. La versión incluida se generó de esta forma:

```powershell
overturemaps download --bbox=-79.549,-0.701,-78.745,0.019 --type=place -f geojsonseq -o santo-domingo.geojsonl
$overtureRelease = (Get-Content santo-domingo.geojsonl.state -Raw | ConvertFrom-Json).last_release
python scripts/extraer-overture.py santo-domingo.geojsonl src/features/radar/data/overture.json --release $overtureRelease
```

Para regenerar la capa residencial usa el GeoTIFF oficial de Ecuador 2025, versión R2025A v1, con `rasterio` instalado:

```powershell
python scripts/extraer-worldpop.py ruta/al/ecu_pop_2025_CN_100m_R2025A_v1.tif src/features/radar/data/worldpop.json
```

### Añadir Foursquare Open Source Places

[Foursquare OS Places](https://huggingface.co/datasets/foursquare/fsq-os-places) completa los comercios que faltan en OSM y Overture. El conjunto está en Hugging Face con acceso controlado: inicia sesión, acepta las condiciones del conjunto y crea un token de lectura. Revisa la licencia de la versión que descargues antes de publicar. El extractor filtra Ecuador, la extensión del cantón, los lugares sin fecha de cierre y los actualizados desde 2023 (ajustable con `--refreshed-since`):

```powershell
$env:HF_TOKEN = "tu_token_de_lectura"
python scripts/extraer-foursquare.py "hf://datasets/foursquare/fsq-os-places/release/dt=AAAA-MM-DD/places/parquet/*.parquet" src/features/radar/data/foursquare.json --release AAAA-MM-DD
```

Sustituye `AAAA-MM-DD` por la carpeta de versión más reciente del conjunto. También acepta archivos Parquet descargados en local. Requiere `duckdb`. Con el JSON vacío la app omite esta fuente. Los lugares de Foursquare se suman solo cuando no coinciden en rubro y nombre con un punto de OSM u Overture a menos de 50 m.

## Probar la PWA

```powershell
npm.cmd run build
npm.cmd run preview
```

Abre la URL que muestra Vite y espera a que se registre el *service worker*. El botón **Instalar app** aparece cuando el navegador ofrece el aviso. También puedes instalarla desde el menú del navegador si lo admite. La instalación y el caché de producción requieren localhost o HTTPS. Después de la primera carga, el catálogo, el límite y los análisis de ubicación siguen disponibles sin red. Las calles de OpenStreetMap y las consultas nuevas a Supabase requieren conexión. [Guía de Vite PWA](https://vite-pwa-org.netlify.app/guide/) · [Política de mapas de OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/)

## Conectar Supabase

1. Ejecuta en orden la [migración inicial](supabase/migrations/20261211000000_create_radar.sql) y la [migración de cafeterías](supabase/migrations/20261211010000_add_cafes.sql) en el editor SQL de tu proyecto. En una instalación existente, ejecuta solo las migraciones pendientes.
2. Copia [.env.example](.env.example) a `.env.local`. Completa `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` con los valores de tu proyecto. La URL y la clave publicable se incluyen en la compilación del navegador. [Supabase con React](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs)
3. Carga las celdas en `zones` con sus límites y los conteos por rubro. Carga los puntos de afluencia en `attractors` con su `zone_id` y un peso de 1 a 5. Cambia `is_published` a `true` cuando la celda esté lista. La migración habilita lectura pública de las zonas publicadas y sus puntos de afluencia mediante RLS. [Seguridad por filas en Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security)
4. Reinicia Vite o genera una nueva compilación. La etiqueta **Catálogo y zonas publicadas** aparece al recibir zonas del cantón desde Supabase. Cada zona publicada tiene prioridad sobre la celda local que contiene su centro.

Con la base vacía o sin acceso a Supabase, la app usa el catálogo local. Si pierde conexión después de recibir zonas publicadas, conserva la consulta en memoria mientras la página siga abierta. El comparador utiliza siempre el catálogo local porque necesita las coordenadas individuales de los lugares.

## Informes, cuentas y viabilidad

- Selecciona una zona o abre la ficha de un pin y pulsa **Ver informe**. **Imprimir o guardar PDF** abre el diálogo del navegador con un diseño A4 dedicado al informe.
- Usa **Usar mi ubicación** para analizar el punto actual o marcar el pin activo en la comparación. El navegador requiere HTTPS o localhost y permiso de ubicación. [Geolocalización en MDN](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation/getCurrentPosition)
- La **Calculadora de viabilidad** usa el margen por venta, que es la venta promedio menos su costo variable. Divide los costos fijos del mes por ese margen para obtener el volumen de equilibrio y redondea hacia arriba. La recuperación de la inversión inicial se calcula a partir del resultado mensual estimado cuando es positivo. Puedes agregar el escenario al informe. [Punto de equilibrio en OpenStax](https://openstax.org/books/principles-managerial-accounting/pages/3-2-calculate-a-break-even-point-in-units-and-dollars)

### Activar cuentas e IA en Supabase

1. Aplica la [migración de cuentas y cuota](supabase/migrations/20261211020000_saved_items_and_ai_quota.sql), además de las anteriores. Configura el proveedor de correo en **Authentication** y añade las URL de la app, incluida la de localhost para desarrollo, a las redirecciones permitidas. **Mi cuenta** permite crear una cuenta, iniciar sesión y abrir búsquedas e informes. RLS limita cada biblioteca a su titular. [Autenticación por contraseña](https://supabase.com/docs/guides/auth/passwords) · [Redirecciones](https://supabase.com/docs/guides/auth/redirect-urls)
2. Crea un archivo local ignorado por Git, por ejemplo `.env.edge.local`, con el secreto `OPENAI_API_KEY`. Puedes agregar `OPENAI_REPORT_MODEL` para cambiar el modelo y `RADAR_ALLOWED_ORIGINS` con los orígenes de producción y desarrollo separados por comas. Las claves del proveedor se quedan en Supabase Edge Functions.
3. Con la CLI de Supabase autenticada y vinculada al proyecto, ejecuta:

   ```powershell
   npx.cmd supabase db push
   npx.cmd supabase secrets set --env-file .env.edge.local
   npx.cmd supabase functions deploy explain-report
   ```

La función valida la sesión, limita a diez intentos por cuenta y día de Ecuador, y envía a OpenAI solo el rubro y señales comerciales del informe. El modelo organiza frases verificables con las cifras calculadas y selecciona un paso de verificación en campo. El reporte admite acceso gratuito para impresión y la cuenta identifica al titular de futuros servicios de pago. [Secretos de Supabase Edge Functions](https://supabase.com/docs/guides/functions/secrets) · [Respuestas estructuradas de OpenAI](https://developers.openai.com/api/docs/guides/structured-outputs)

## Rubros

El índice cubre nueve rubros: tiendas de barrio, farmacias, restaurantes, panaderías, cafeterías, ferreterías, peluquerías y belleza, ropa y calzado, y repuestos automotrices. Los extractores de OSM, Overture y Foursquare asignan cada lugar a uno de ellos. En Supabase, la [migración de rubros](supabase/migrations/20261211030000_more_categories.sql) agrega columnas opcionales `hardware_count`, `beauty_count`, `clothing_count` y `autoparts_count` a `zones`. Si una zona publicada no las tiene, ese rubro aparece con datos insuficientes.

## Aportes de campo

El botón **Aportar desde el campo** permite a una persona con cuenta marcar con el GPS un negocio (con su rubro) o un lugar con afluencia (con su peso). Se exige una precisión de 50 m o menos y que el punto caiga dentro del cantón. El aporte se suma al mapa de todas las personas en la siguiente consulta y la ficha lo cuenta como evidencia de campo.

1. Aplica la [migración de aportes](supabase/migrations/20261211040000_field_reports.sql). Crea la tabla `field_reports` con RLS: lectura pública de los aportes visibles, escritura solo para cuentas, hasta 30 aportes por persona y día de Ecuador, y `owner_id` oculto para el público.
2. Para moderar, cambia `status` a `rejected` desde el editor de tablas de Supabase. El aporte deja de mostrarse en la siguiente carga.

## Calificaciones de Google

En la ficha de zona, **Ver calificaciones en Google** consulta bajo demanda Places API (New) mediante la función [`place-ratings`](supabase/functions/place-ratings/handler.ts). Devuelve los locales del rubro en 500 m con su calificación y número de reseñas. La clave de Google queda en Supabase y la app no guarda datos de Google, como exigen sus [políticas](https://developers.google.com/maps/documentation/places/web-service/policies). Los resultados muestran la atribución «Google Maps».

Esta función es **opcional y está apagada por defecto**, porque Google exige activar la facturación con una tarjeta aunque exista uso gratuito. Sin ella, cada competidor de la ficha conserva su enlace gratuito para buscarlo en Google Maps. Para activarla:

1. En Google Cloud, activa la facturación y **Places API (New)**, y crea una clave restringida a esa API. Añade `VITE_GOOGLE_RATINGS=true` a `.env` y vuelve a compilar.
2. Aplica la [migración de cuota](supabase/migrations/20261211050000_places_quota.sql). Agrega `GOOGLE_PLACES_API_KEY` al archivo de secretos y, si quieres, `GOOGLE_PLACES_DAILY_LIMIT` (30 por defecto, unas 900 consultas al mes).
3. Despliega la función:

   ```powershell
   npx.cmd supabase db push
   npx.cmd supabase secrets set --env-file .env.edge.local
   npx.cmd supabase functions deploy place-ratings
   ```

Cada consulta usa el SKU Nearby Search Enterprise, porque pide la calificación y el número de reseñas. Ese SKU incluye una cantidad gratuita mensual; revisa los [precios vigentes](https://developers.google.com/maps/billing-and-pricing/pricing) y configura un presupuesto con alertas en Google Cloud. La función se puede llamar sin cuenta; el límite diario protege el presupuesto.

## Activar Google AdSense en el sitio web

1. Publica la carpeta `dist` en la raíz del dominio público que usarás para Radar SD, con HTTPS. Configura allí también las variables públicas `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` antes de compilar. Añade la dirección pública a las redirecciones de Supabase Auth. [Redirecciones en Supabase](https://supabase.com/docs/guides/auth/redirect-urls)
2. Añade el sitio en AdSense y configura `VITE_ADSENSE_CLIENT` con el identificador `ca-pub-…`. La compilación genera `dist/ads.txt` con dicho editor. Comprueba que se pueda abrir en `https://tu-dominio/ads.txt` y solicita la revisión del sitio en AdSense. El sitio debe llegar al estado **Listo** para servir anuncios. [Conectar el sitio a AdSense](https://support.google.com/adsense/answer/7584263)
3. Crea un bloque **Display adaptable** y copia su identificador a `VITE_ADSENSE_SLOT`. Pon en `VITE_ADSENSE_HOST` el nombre exacto del anfitrión de producción, incluido `www` si se usa, sin protocolo ni ruta. Vuelve a ejecutar `npm.cmd run build` y publica la compilación. [Crear un bloque display](https://support.google.com/adsense/answer/9274025)
4. Usa el bloque manual para mantener la publicidad dentro de la ficha de la zona. Si activas los **anuncios automáticos** en AdSense, Google puede añadir otras ubicaciones. Ajusta la configuración de privacidad y consentimiento que corresponda a la audiencia del sitio desde **Privacidad y mensajes**. [Políticas de ubicación de anuncios](https://support.google.com/adsense/answer/1346295) · [Consentimiento de AdSense](https://support.google.com/adsense/answer/13554116)

Radar SD solicita como máximo un anuncio display por carga de página, cuando una ficha con índice está visible y el bloque tiene espacio. Los informes imprimibles, las cuentas, la calculadora y la vista de comparación conservan su flujo sin anuncios display. El menú **Índice** enlaza al [aviso de privacidad](public/privacidad.html). [Divulgaciones de privacidad de Google](https://support.google.com/publisherpolicies/answer/10437794)

## Estructura

| Ruta | Responsabilidad |
| --- | --- |
| `src/app/` | Composición de la pantalla y estado de navegación |
| `src/features/radar/` | Mapa, detalle, datos de demostración y cálculo del índice |
| `src/features/ads/` | Tarjeta reutilizable de patrocinio con enlace opcional |
| `src/features/pwa/` | Botón de instalación |
| `src/lib/supabase.ts` | Configuración del cliente de Supabase |
| `supabase/migrations/` | Tablas, restricciones y políticas de lectura |

El mapa usa celdas de aproximadamente 500 m para seleccionar ubicaciones. Tanto la celda como el pin usan un radio de 500 m en línea recta. El índice divide la suma de pesos de afluencia entre los comercios mapeados del rubro más uno. Los umbrales iniciales son 4 para oportunidad alta y 2 para media. Para calcular un índice local se requiere al menos un comercio de cualquier rubro y un punto de afluencia dentro del radio. Si hay menos de tres comercios o menos de dos puntos de afluencia, el resultado se etiqueta **Evidencia limitada**, con borde discontinuo en el mapa. El modo inverso ordena los rubros por el mismo índice. Los pesos representan afluencia potencial y las cifras son orientativas.

La monetización de esta base usa una tarjeta marcada como **Patrocinado** en el panel lateral. El índice se calcula únicamente con los datos geográficos. Puedes sustituir el anuncio de ejemplo en [App.tsx](src/app/App.tsx) con el nombre, la descripción y la URL HTTPS de un patrocinador.
