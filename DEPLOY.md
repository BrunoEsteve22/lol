# Despliegue gratuito (Render + Vercel)

La app tiene dos piezas:

| Pieza | Dónde | Qué hace |
|---|---|---|
| `server/` | **Render** (plan Free) | Servidor de tiempo real (Socket.IO). Guarda las salas y valida cada acción. |
| `client/` | **Vercel** (plan Hobby) | La web que abre cada equipo. |

Necesitas cuentas gratuitas en **GitHub**, **Render** y **Vercel** (las tres permiten entrar con GitHub).

## 1. Subir el proyecto a GitHub
1. Crea un repositorio vacío en GitHub, por ejemplo `lol-online-draft`.
2. En la carpeta del proyecto:
   ```bash
   git init
   git add .
   git commit -m "LoL online draft"
   git branch -M main
   git remote add origin https://github.com/<tu-usuario>/lol-online-draft.git
   git push -u origin main
   ```

## 2. Servidor en Render
1. En Render: **New → Blueprint** y elige el repositorio. Render lee `render.yaml` y crea el servicio `lol-draft-server` (Node, plan Free).
2. Te pedirá `CLIENT_ORIGIN`: por ahora pon `*` o déjalo vacío (acepta cualquier origen); lo afinas en el paso 4.
3. Espera a que termine el deploy y copia la URL, p. ej. `https://lol-draft-server.onrender.com`.
4. Comprueba que responde: `https://lol-draft-server.onrender.com/health` → `{"ok":true,...}`.

## 3. Web en Vercel
1. En Vercel: **Add New → Project** e importa el mismo repositorio.
2. Deja **Root Directory** en la raíz del repo (`./`). `vercel.json` ya indica cómo instalar, compilar (`client/dist`) y redirigir las rutas `/r/...`.
3. En **Environment Variables** añade:
   - `VITE_SERVER_URL` = la URL de Render del paso 2 (sin `/` final).
4. **Deploy**. Copia la URL, p. ej. `https://lol-online-draft.vercel.app`.

## 4. Cerrar el acceso (recomendado)
En Render → servicio → **Environment**: pon `CLIENT_ORIGIN` = la URL de Vercel (sin `/` final) y guarda. Render reinicia el servidor y desde entonces solo acepta conexiones desde tu web.

## Uso
1. Un jugador abre la web de Vercel → **Crear sala** (elige nombre y lado).
2. Copia el enlace `…/r/ABC123` y se lo pasa al otro equipo.
3. El otro abre el enlace y entra automáticamente en el lado libre. Cualquier persona extra entra como espectador.

## Limitaciones del plan gratuito
- **Arranque en frío:** tras ~15 min sin uso Render duerme el servidor. La primera visita lo despierta (≈30–60 s); la web muestra "Despertando servidor…" y se conecta sola.
- **Salas en memoria:** si el servidor se duerme o se redespliega, las salas abiertas se pierden. Para un draft basta con crear la sala justo antes de usarla. Las salas sin nadie conectado se borran a las 6 h.
- Si un jugador cambia de dispositivo o cierra el navegador, puede volver con el mismo enlace desde el mismo navegador; desde otro dispositivo, entra como espectador y pulsa **"Jugar como este equipo"** (solo funciona si ese lado está desconectado).
