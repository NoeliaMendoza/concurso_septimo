# Radar SD

Mapa de oportunidades comerciales de Santo Domingo, Ecuador. Permite explorar el índice de oportunidad de un rubro en el mapa y consultar los tres rubros más subatendidos de una zona.

## Ejecutar en local

Requiere Node.js 22.12 o superior.

```powershell
npm.cmd install
npm.cmd run dev
```
ej
Abre la dirección que muestra Vite. En macOS o Linux usa `npm` en lugar de `npm.cmd`. La app arranca con 12 celdas de demostración y cuatro rubros. Los conteos y pesos son sintéticos y las celdas tienen nombres descriptivos.

## Probar la PWA

```powershell
npm.cmd run build
npm.cmd run preview
```

Abre la URL que muestra Vite y espera a que se registre el *service worker*. El botón **Instalar app** aparece cuando el navegador ofrece el aviso. También puedes instalarla desde el menú del navegador si lo admite. La instalación y el caché de producción requieren localhost o HTTPS. Después de la primera carga, la interfaz y las celdas de demostración siguen disponibles sin red. Las calles de OpenStreetMap y las consultas nuevas a Supabase requieren conexión. [Guía de Vite PWA](https://vite-pwa-org.netlify.app/guide/) · [Política de mapas de OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/)

## Conectar Supabase

1. Ejecuta la [migración inicial](supabase/migrations/20261211000000_create_radar.sql) en el editor SQL de tu proyecto.
2. Copia [.env.example](.env.example) a `.env.local`. Completa `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` con los valores de tu proyecto. La URL y la clave publicable se incluyen en la compilación del navegador. [Supabase con React](https://supabase.com/docs/guides/getting-started/quickstarts/reactjs)
3. Carga las celdas en `zones` con sus límites y los conteos por rubro. Carga los puntos de afluencia en `attractors` con su `zone_id` y un peso de 1 a 5. Cambia `is_published` a `true` cuando la celda esté lista. La migración habilita lectura pública de las zonas publicadas y sus puntos de afluencia mediante RLS. [Seguridad por filas en Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security)
4. Reinicia Vite o genera una nueva compilación. La etiqueta **Datos publicados** aparece al recibir zonas desde Supabase.

Con la base vacía o sin acceso a Supabase, la app usa datos de demostración. Si pierde conexión después de recibir zonas publicadas, conserva la consulta en memoria mientras la página siga abierta.

## Estructura

| Ruta | Responsabilidad |
| --- | --- |
| `src/app/` | Composición de la pantalla y estado de navegación |
| `src/features/radar/` | Mapa, detalle, datos de demostración y cálculo del índice |
| `src/features/ads/` | Tarjeta reutilizable de patrocinio con enlace opcional |
| `src/features/pwa/` | Botón de instalación |
| `src/lib/supabase.ts` | Configuración del cliente de Supabase |
| `supabase/migrations/` | Tablas, restricciones y políticas de lectura |

El índice divide la suma de los pesos de afluencia entre el número de competidores del rubro más uno. Los umbrales iniciales son 4 para oportunidad alta y 2 para media. El modo por zona ordena los rubros por el mismo índice. Ambos cálculos viven en [model.ts](src/features/radar/model.ts).

La monetización de esta base usa una tarjeta marcada como **Publicidad** en el panel lateral. La tarjeta no afecta el índice. Puedes sustituir el anuncio de ejemplo en [App.tsx](src/app/App.tsx) con el nombre, la descripción y la URL HTTPS de un patrocinador.
