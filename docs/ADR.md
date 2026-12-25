# ADR base

Estado: **borrador, a confirmar por el dueño del proyecto** (2026-12-25). Reúne lo que ya se decidió; los agentes no lo modifican.

1. **Lo primero es no perder texto.** Ante la duda entre guardar de más o perder algo, se guarda. Ningún cambio puede reemplazar en silencio lo ya escrito.
2. **Uso personal y privado, de un solo usuario.** El acceso se limita por UID en `src/config.ts` y `storage.rules`; Firestore solo permite a cada cuenta su propio nodo.
3. **El celular manda.** Se usa varias veces por día, casi siempre ahí: abrir y escribir tiene que ser rápido y tolerar mala conexión.
4. **Tecnología:** React + TypeScript + Vite, PWA, y Firebase para ingreso, datos, fotos y hosting. Sin servidor propio.
5. **Formato de datos:** un documento por mes en `users/{clave}/journal/{AAAA-MM}.json`, con cada día adentro. Se guarda solo el día editado, nunca el mes entero.
6. **Sin `.env`.** La configuración web de Firebase va en `src/config.ts`; no es secreta. La seguridad está en las reglas.
7. **Separada de ECOS.** No se conectan las bases ni los ingresos.
8. **Estética GAUF:** `#27D3CC`, `#1A1A1A`, `#F5F2EC`, `#121212`; Archivo Black y Archivo.
