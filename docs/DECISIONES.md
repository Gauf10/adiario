# Registro de decisiones

Lo completan los agentes. Lo más nuevo, arriba. Origen: **instrucción** (la pidió o aprobó el dueño) o **suposición** (la tomó el agente).

Plantilla:

```
## AAAA-MM-DD · Título
- **Decisión:**
- **Por qué:**
- **Se resigna:**
- **Origen:** instrucción | suposición
```

## 2026-12-25 · Recuperarse sola de una versión nueva
- **Decisión:** si falta el archivo de una página, la app recarga una vez y vuelve a esa página (`src/lib/lazyPage.ts`). En el hosting, un archivo inexistente de `/assets` da 404.
- **Por qué:** al publicar con la app abierta desaparecen los archivos de la versión anterior.
- **Se resigna:** una recarga visible, con un segundo de espera para que termine de guardarse.
- **Origen:** suposición (se pidió revisar el error; la solución la eligió el agente).

## 2026-12-25 · Ajuste único de palabras de hábitos
- **Decisión:** `src/utils/trackerWords.ts` cambia las listas una sola vez por cuenta (marca `wordsAdjusted`) y solo con datos leídos del servidor.
- **Por qué:** varias palabras marcaban hábitos de más, y el agente no tiene acceso a la cuenta.
- **Se resigna:** los totales de meses anteriores también cambian; Charlas solo cuenta con frases exactas.
- **Origen:** instrucción para las listas; suposición para el mecanismo y las variantes de frases.

## 2026-12-25 · Cambio de día automático
- **Decisión:** al volver a la app otro día, pasa a hoy, salvo que se haya escrito en las últimas 2 horas.
- **Por qué:** se quedaba en el día anterior, y a veces se escribe pasada la medianoche.
- **Se resigna:** en ese caso hay que tocar "Ir a hoy".
- **Origen:** instrucción; las 2 horas son suposición.

## 2026-12-25 · Escribir antes de que cargue el día
- **Decisión:** hasta leer lo guardado solo se conserva un borrador; después se agrega al final de lo existente.
- **Por qué:** podía reemplazar el texto guardado por lo recién escrito.
- **Se resigna:** el editor se vuelve a cargar una vez en ese caso.
- **Origen:** suposición.

## 2026-12-25 · Restaurar un backup suma, no reemplaza
- **Decisión:** solo entran los días que faltan o son más nuevos; la configuración se consulta aparte y los km solo completan meses vacíos.
- **Por qué:** antes reemplazaba meses enteros sin preguntar.
- **Se resigna:** no sirve para volver un día a una versión más vieja.
- **Origen:** instrucción; el trato de configuración y km es suposición.

## 2026-12-25 · Días guardados en otro mes
- **Decisión:** el 1/2/2026 se copia a su mes; las demás copias mal ubicadas no se borran y se ignoran en búsqueda, enlaces, fotos y exportación.
- **Por qué:** el calendario no mostraba ese día; el resto ya existe en su lugar.
- **Se resigna:** quedan datos duplicados en la base, y también en el backup.
- **Origen:** instrucción para el 1/2; suposición para el resto.

## 2026-12-25 · Sin vínculos con ECOS ni importar Markdown
- **Decisión:** se quitan las dos funciones.
- **Por qué:** los vínculos no tenían uso ni conexión real; el importador salteaba miércoles y sábados.
- **Se resigna:** un `.md` exportado ya no se puede volver a importar; para eso está el backup.
- **Origen:** instrucción.
