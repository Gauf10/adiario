# Reglas para agentes

Antes de tocar código, leé [docs/ADR.md](docs/ADR.md) y [docs/DECISIONES.md](docs/DECISIONES.md).

1. **`docs/ADR.md` lo define el dueño del proyecto.** No lo cambies ni lo contradigas. Si una tarea choca con él, frená y preguntá.
2. **`docs/DECISIONES.md` lo completás vos.** Cada vez que tomes una decisión que ni el pedido ni el ADR resuelven, agregá una entrada arriba de todo, en el mismo commit que el cambio. No registres lo trivial.
3. Cada entrada dice qué se decidió, por qué, qué se resigna y su origen: **instrucción explícita** o **suposición propia**. No hagas pasar una suposición por instrucción.
4. No borres ni reescribas entradas. Si algo cambia, agregá una nueva que diga cuál reemplaza.
5. El repositorio es público: nada de claves, correos, contenido del diario ni otros datos personales.

## Comandos

- Pruebas: `npm test`
- Compilar: `npm run build`
- Publicar: `firebase deploy --only hosting --project adiario` (compila antes)

Después de publicar, abrí la app y comprobá que carga: que el sitio responda no alcanza.
