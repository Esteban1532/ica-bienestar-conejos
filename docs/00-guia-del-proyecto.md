# Guía del proyecto: instalación en otro equipo y uso

Esta guía explica cómo instalar y ejecutar la aplicación en un computador nuevo, dónde está cada parte del
proyecto y cómo resolver los problemas más comunes. Está probada clonando el repositorio desde GitHub en una
carpeta vacía de Windows.

## 1. Qué se necesita

| Programa | Versión | Para qué | Descarga |
|---|---|---|---|
| Node.js (incluye npm) | **24 LTS** (recomendada) o 22.22.3 en adelante. No sirven la 23 ni la 25. | Ejecutar la API y la aplicación web | https://nodejs.org |
| Git | cualquier versión reciente | Descargar el código y su historial | https://git-scm.com |
| Navegador | Chrome, Edge o Firefox actualizados | Usar la aplicación | — |
| Visual Studio Code | opcional | Ver y editar el código | https://code.visualstudio.com |
| DB Browser for SQLite | opcional | Ver la base de datos | https://sqlitebrowser.org |

- Espacio en disco: unos 1,5 GB, sobre todo por las carpetas `node_modules`.
- Se necesita internet solo para descargar el código y las dependencias. La aplicación funciona sin internet,
  salvo las recomendaciones con IA, que necesitan conexión y una clave de Gemini.
- No hace falta instalar ningún motor de base de datos: en el equipo local se usa SQLite y el archivo se crea solo.

Para comprobar las versiones, abre una terminal (PowerShell o CMD en Windows) y escribe:

```bash
node -v
```

```bash
git --version
```

## 2. Descargar el proyecto

**Opción A, con Git (recomendada).** En la carpeta donde quieras el proyecto, por ejemplo `C:\dev`:

```bash
git clone https://github.com/Esteban1532/ica-bienestar-conejos.git
```

```bash
cd ica-bienestar-conejos
```

La rama principal de trabajo es `develop`. Si el clon queda en `main` y quieres la última versión:

```bash
git checkout develop
```

**Opción B, sin Git.** En https://github.com/Esteban1532/ica-bienestar-conejos pulsa **Code → Download ZIP**,
descomprímelo y entra a la carpeta. Así no se descarga el historial de Git.

**Opción C, copiando desde otro computador.** Copia la carpeta del proyecto **sin** las carpetas
`node_modules`, `frontend\.angular`, `backend\dist`, `backend\data` y `backend\uploads`. Esas carpetas se vuelven
a crear solas y pesan mucho. En WinRAR, en la pestaña *Archivos*, pon en *Archivos a excluir*:
`*\node_modules\*;*\.angular\*;*\dist\*`. Antes de comprimir, detén la API: si sigue corriendo, el archivo
de la base de datos queda bloqueado y WinRAR no puede leerlo.

## 3. Instalar y arrancar la API (backend)

Abre una terminal en la carpeta `backend`.

1. Crea el archivo de configuración a partir del ejemplo:

   - PowerShell:
     ```powershell
     Copy-Item .env.example .env
     ```
   - CMD:
     ```bat
     copy .env.example .env
     ```
   - macOS o Linux:
     ```bash
     cp .env.example .env
     ```

2. Instala las dependencias (la primera vez tarda unos minutos):

   ```bash
   npm install
   ```

3. Arranca la API:

   ```bash
   npm run start:dev
   ```

Está lista cuando aparece el mensaje
`API ICA Bienestar Animal escuchando en http://localhost:3000/api`. Deja esta terminal abierta.

La primera vez, la API crea la base de datos `backend/data/ica.sqlite` y carga:

- roles y usuarios de prueba, catálogos de Colombia y la especie Conejos;
- la lista de chequeo versión 1 (38 indicadores) y la **versión 2 vigente** (60 indicadores alineados con la
  Resolución 205 de 2022);
- datos de demostración: 8 fincas y 12 evaluaciones diligenciadas con la versión 2. Se cargan en segundo plano
  durante los primeros segundos.

## 4. Instalar y arrancar la aplicación web (frontend)

Abre **otra** terminal en la carpeta `frontend`:

```bash
npm install
```

```bash
npm start
```

Está lista cuando aparece `Local: http://localhost:4200/`. Deja también esta terminal abierta.

## 5. Entrar a la aplicación

Abre http://localhost:4200 en el navegador e inicia sesión con uno de los usuarios de prueba:

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@ica.test` | `Admin123*` |
| Evaluador | `evaluador@ica.test` | `Evaluador123*` |
| Consultor externo | `consultor@ica.test` | `Consultor123*` |

Estos usuarios existen solo en el ambiente local (`NODE_ENV=development`). En producción no se crean; el primer
administrador se define con `ADMIN_EMAIL` y `ADMIN_PASSWORD`.

## 6. Configuración opcional (`backend/.env`)

Después de cambiar el archivo `.env`, detén la API con `Ctrl+C` y vuelve a ejecutar `npm run start:dev`.

| Variable | Para qué | Si se deja vacía |
|---|---|---|
| `GEMINI_API_KEY` | Recomendaciones y análisis de fotos con IA. La clave se crea gratis en https://aistudio.google.com | Las recomendaciones se generan por reglas y el análisis de fotos no está disponible. |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | Enviar correos (recuperación de contraseña, certificados, notificaciones) | Los correos se muestran en la terminal de la API. |
| `SEED_DEMO` | `false` para no cargar los datos de demostración | Se cargan (valor por defecto `true`). |
| `PORT` | Puerto de la API | 3000. Si lo cambias, cambia también `frontend/proxy.conf.json`. |
| `DB_TYPE=postgres` y `DB_*` | Usar PostgreSQL en lugar de SQLite | Se usa SQLite. |

La clave de Gemini es personal: no la compartas ni la subas a GitHub. El archivo `.env` está excluido de Git.

## 7. Uso diario

| Acción | Cómo |
|---|---|
| Detener la aplicación | `Ctrl+C` en cada una de las dos terminales |
| Volver a arrancarla | `npm run start:dev` en `backend` y `npm start` en `frontend` (ya no hace falta `npm install`) |
| Empezar con la base de datos limpia | Detén la API, borra `backend\data\ica.sqlite` y arráncala otra vez |
| Ejecutar las pruebas automáticas | `npm test` en `backend` |
| Compilar para producción | `npm run build` en `backend` y en `frontend` |
| Actualizar el código desde GitHub | `git pull` y luego `npm install` en las dos carpetas |

## 8. Problemas frecuentes

| Síntoma | Causa | Solución |
|---|---|---|
| `npm` o `node` "no se reconoce como un comando" | Node.js no está instalado o la terminal se abrió antes de instalarlo | Instala Node.js y abre una terminal nueva. |
| En PowerShell: "npm.ps1 no se puede cargar porque la ejecución de scripts está deshabilitada" | Política de ejecución de Windows | Usa CMD en lugar de PowerShell, o ejecuta una vez `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. |
| `npm install` en `frontend` falla con un error de versión de Node (`EBADENGINE`, "The Angular CLI requires…") | Node 23, 25 o una versión 22 antigua | Instala Node 24 LTS. |
| `EADDRINUSE` (dirección en uso) al arrancar | Ya hay otra API o servidor web abierto en el puerto 3000 o 4200 | Cierra la otra terminal. Para ver qué lo ocupa: `netstat -ano \| findstr :3000` y cierra ese proceso en el Administrador de tareas. |
| La página abre, pero el inicio de sesión dice "No hay conexión con el servidor" | La API no está corriendo | Arranca el backend (paso 3) y revisa su terminal. |
| La página no abre (`ERR_CONNECTION_REFUSED`) | El servidor web no está corriendo o se cerró | Ejecuta `npm start` en `frontend`. |
| Angular pregunta si quieres compartir datos de uso | Primera ejecución del CLI | El proyecto ya lo tiene desactivado. Si aun así pregunta, responde `n`. |
| Las recomendaciones dicen "Reglas" y no "IA" | No hay `GEMINI_API_KEY`, la clave es inválida o se agotó la cuota diaria | Revisa la clave. El administrador puede ver el estado en `GET /api/recomendaciones/ia/estado`. |
| WinRAR: "No se puede abrir … ica.sqlite" | La API o DB Browser tienen abierta la base de datos | Detén la API y cierra DB Browser antes de comprimir. |
| `git clone` falla con "Filename too long" | Rutas largas en Windows | `git config --global core.longpaths true` y vuelve a clonar. |
| Los datos de demostración no aparecen | Se cargan en segundo plano, o `SEED_DEMO=false` | Espera unos segundos y recarga. Para recargarlos, borra `ica.sqlite`. |

## 9. Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Código de la API | `backend/src/` (un módulo por dominio en `modules/`) |
| Código de la aplicación web | `frontend/src/app/` (`core`, `layout`, `shared`, `features`) |
| Modelo de datos | `backend/src/modules/**/*.entity.ts` |
| Listas de chequeo de conejos | `backend/src/database/seeds/checklist-conejos.ts` (v1) y `checklist-conejos-v2.ts` (v2) |
| Texto de la norma usado por la IA | `backend/src/modules/recomendaciones/norma-conejos.ts` |
| Datos de demostración | `backend/src/database/datos-demo.service.ts` |
| Base de datos local | `backend/data/ica.sqlite` (se crea al arrancar) |
| Script SQL para PostgreSQL | `docs/db/schema.sql` |
| Consultas SQL de ejemplo | `docs/db/consultas.sql` |
| Documentación | `docs/` (índice en el README) |
| Documento de la entrega final | `docs/entrega-final/` |

## 10. Ver la base de datos

Abre `backend/data/ica.sqlite` con **DB Browser for SQLite** (*Open Database*). Las pestañas útiles son
*Browse Data*, para ver las tablas, y *Execute SQL*, para ejecutar las consultas de `docs/db/consultas.sql`. Si
vas a modificar datos a mano, detén antes la API: mantiene la base en memoria y guarda el archivo completo con
cada cambio, así que puede sobrescribir lo que edites.
