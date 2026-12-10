# A diario

**A diario** es una aplicación web progresiva (PWA) para llevar un diario personal privado.

- Privacidad total basada en Firebase
- Solo acceso con Google
- Cifrado y reglas de seguridad a nivel de base de datos
- Sincronización automática y modo offline
- Instalable como aplicación nativa en Android y escritorio

## Stack

- **Frontend:** React 18 + TypeScript + Vite
- **Autenticación:** Firebase Authentication (Google)
- **Base de datos:** Firestore
- **Archivos:** Firebase Storage (fotos)
- **PWA:** vite-plugin-pwa con Service Worker
- **Hosting:** Firebase Hosting

## Requisitos

- Node.js 20+
- Cuenta de Firebase con proyecto activo

## Configuración

1. Clonar el repositorio y entrar al directorio:

```bash
cd adiario
```

2. Copiar el archivo de variables de entorno:

```bash
cp .env.example .env
```

3. Completar las credenciales de Firebase en `.env`:

| Variable | Descripción |
|---|---|
| `VITE_FIREBASE_API_KEY` | API Key del proyecto Firebase |
| `VITE_FIREBASE_AUTH_DOMAIN` | `<project>.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | ID del proyecto Firebase |
| `VITE_FIREBASE_STORAGE_BUCKET` | `<project>.appspot.com` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Sender ID |
| `VITE_FIREBASE_APP_ID` | App ID |

4. Instalar dependencias e iniciar:

```bash
npm install
npm run dev
```

5. Abrir [http://localhost:5173](http://localhost:5173)

## Firebase: reglas de seguridad

Antes del primer uso, aplicar las reglas de seguridad desde la consola de Firebase:

- **Firestore Database:** copiar el contenido de `firestore.rules`
- **Storage:** copiar el contenido de `storage.rules`

Ambos archivos están en la raíz del proyecto.

## Despliegue en Firebase Hosting

1. Instalar Firebase CLI globalmente:

```bash
npm install -g firebase-tools
```

2. Iniciar sesión:

```bash
firebase login
```

3. Asociar el proyecto (solo la primera vez):

```bash
firebase use --add
```

Seleccionar `adiario` de la lista.

4. Build y deploy:

```bash
npm run deploy
```

Tu app queda disponible en:
- `https://adiario.web.app`
- `https://adiario.firebaseapp.com`

**Nota:** Las variables de entorno (`VITE_FIREBASE_*`) deben estar en el archivo `.env` local. Firebase Hosting las incluye automáticamente en el build.

## Uso

- **Login:** solo con cuenta de Google
- **Escribir:** editor Markdown con auto-guardado (2 segundos después de escribir, al cambiar de fecha, al cerrar la app)
- **Trackers:** detección automática de palabras clave (yoga, lectura, deporte, etc.)
- **Fotos:** se comprimen automáticamente antes de subir
- **Calendario:** vista mensual con indicación de días escritos
- **Archivo:** exportación a Markdown, backup JSON, importación de respaldo
- **PWA:** instalable desde el navegador, funciona offline con datos sincronizados

## Arquitectura

```
src/
├── types/          Definiciones TypeScript
├── lib/            Configuración de Firebase
├── hooks/          Lógica de estado (auth, journal, auto-save, trackers)
├── services/       Capa de persistencia y exportación
├── utils/          Funciones auxiliares (fechas, imágenes, markdown)
├── components/     UI
│   ├── auth/       Pantalla de login
│   ├── layout/     Sidebar, topbar
│   ├── journal/    Editor, calendario
│   ├── common/     Indicadores reutilizables
│   ├── trackers/   Badges y configuración
│   └── settings/   Ajustes y archivo
```

Cada entrada del diario se almacena en Firestore como:

```
users/{uid}/journal/{year}-{month}.json
  └── {monthNum}/
      └── {date}/
          ├── content     (Markdown)
          ├── photos      (array de URLs)
          ├── createdAt
          └── updatedAt
```

## Privacidad

- Toda la información pertenece al usuario autenticado
- Las reglas de seguridad de Firebase garantizan que ningún usuario pueda acceder a datos de otro
- No hay rutas públicas ni datos anónimos
- El usuario puede exportar toda su información en cualquier momento

## Integración con Ecos

A diario puede vincular entradas con elementos de [Ecos](https://github.com/gauf10/ecos) (libros, personas, proyectos, charlas, podcast).

Los vínculos son unidireccionales: desde A diario se enlaza hacia Ecos como fuente de verdad.

Ver `src/types/journal.ts` → `EcosLink`.

## Licencia

MIT
