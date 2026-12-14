# Wallpaper Picker

Plugin de [Omarchy](https://omarchy.org/) para navegar, aplicar, importar y eliminar fondos de pantalla — **imágenes, vídeos vivos y shaders GPU nativos (GLSL)** — del tema activo, sin salir del escritorio.

![Captura del panel](screenshot.png)

## Características

- ✅ **Shaders GPU nativos en Wayland (`✦ SHADERS`)**: corren directo en `WlrLayer.Background` con Qt6 `ShaderEffect` (sin navegador, sin Electron ni `mpvpaper`, ~60fps en GPU) con vista previa viva en cada tarjeta:
  - **Orb** (4 presets: *Violet Cyber*, *Omarchy Theme*, *Solar Flare*, *Emerald Matrix*) — anillo de plasma interactivo que sigue el cursor, rota al hacer hover y lanza ondas al hacer clic.
  - **PixelBlast** (4 presets: *Lavender*, *Omarchy Theme*, *Cyber Circles*, *Matrix Cross*) — nubes con dithering Bayer 8×8, brillo, parpadeo, reveal con el cursor y ondas de píxeles al hacer clic.
  - Los presets **Omarchy Theme** se sincronizan en vivo con los colores del tema activo.
- ✅ **Grid masonry ligero** con las miniaturas a su proporción real (`sourceSize` optimizado para no decodificar imágenes 4K completas en RAM), badge verde **`● ACTIVE`** en los fondos puestos y **doble clic para aplicar** directo.
- ✅ **Vídeos vivos** con `mpvpaper`: loop, con o sin sonido por IPC (sin parpadeos) y **miniatura autogenerada** con `ffmpeg`.
- ✅ **Multi-monitor real**: un fondo distinto por pantalla o opción **`TODOS LOS MONITORES`** en el selector para aplicar a la vez (en vídeo, solo reproduce audio en el primer monitor para no duplicarlo).
- ✅ **Filtros con contador + buscador rápido + botón Aleatorio**: `TODOS (n)`, `VÍDEOS (n)`, `IMÁGENES (n)`, `✦ SHADERS (n)`, búsqueda instantánea (`/`) y selección aleatoria (`ALEATORIO`).
- ✅ **Pausa automática (`AUTO-PAUSA`)**: si una ventana tapa ≥90% de un monitor, tanto los vídeos como los shaders de esa pantalla se pausan solos (~0% CPU/GPU) y se reanudan al instante al despejarse.
- ✅ **Navegación completa por teclado**: flechas `← → ↑ ↓`, `Enter` (aplicar / confirmar), `Delete` (borrar), `/` (buscar) y `Esc`.
- ✅ **Persistencia**: imágenes, vídeos y shaders sobreviven a reinicios y cambios de workspace.
- ✅ **Importa** fondos con `zenity` y **elimina** los tuyos moviéndolos a la papelera.
- ✅ **Selector de tema** en la cabecera (`tema actual | OTHER THEMES`) y adaptación automática de colores, bordes y acentos al tema activo.
- ✅ Panel **arrastrable**, centrado en el monitor con foco al abrir.

## Requisitos

| Paquete | ¿Necesario? | Para qué |
|---|---|---|
| Omarchy + Hyprland + Quickshell | **Sí** | El shell donde vive el plugin (incluye soporte nativo para los shaders `.qsb`) |
| `mpvpaper` | Solo para imágenes/vídeos por monitor | Mostrar imágenes o vídeos con `mpvpaper` |
| `ffmpeg` | Solo para vídeos | Generar las miniaturas y detectar pista de audio |
| `socat` | Recomendado (vídeos) | Pausar y conmutar audio de `mpvpaper` por IPC |

Los **shaders GPU (`Orb` y `PixelBlast`) vienen precompilados a `.qsb`** y funcionan sin instalar `mpvpaper`, `ffmpeg` ni `socat`.

## Instalación

### Omarchy CLI (recomendado)

```bash
omarchy plugin add https://github.com/madmasx/madmasx.wallpaper-picker --enable
omarchy restart shell
```

### Manual

```bash
git clone https://github.com/madmasx/madmasx.wallpaper-picker
cd madmasx.wallpaper-picker
./install.sh
```

`install.sh` instala `mpvpaper` y `socat` si faltan, copia el plugin a `~/.config/omarchy/plugins/`, lo habilita y recarga el shell.

## Uso

Abre el panel con el **botón de la barra** o desde la terminal:

```bash
omarchy shell madmasx.wallpaper-picker toggle     # abrir/cerrar
omarchy shell madmasx.wallpaper-picker open       # abrir
omarchy shell madmasx.wallpaper-picker close      # cerrar
omarchy shell madmasx.wallpaper-picker sound      # sonido del vídeo
omarchy shell madmasx.wallpaper-picker mute       # silenciar
omarchy shell madmasx.wallpaper-picker autopause  # alternar pausa automática
omarchy shell madmasx.wallpaper-picker scan       # forzar reescaneo
```

Dentro del panel:

- **Clic en una tarjeta** → la selecciona. **Doble clic** → aplica directo en el monitor elegido.
- **Filtros `TODOS` / `VÍDEOS` / `IMÁGENES` / `✦ SHADERS`** → filtra por tipo con contador en cada pestaña.
- **Buscador (`/` o caja superior derecha)** → filtra al instante por nombre; `Esc` o `×` limpia la búsqueda.
- **Selector de tema** (arriba a la derecha) → muestra el tema activo y **OTHER THEMES** abre la lista de temas instalados (`omarchy-theme-set`).
- **Selector de monitor** → elige una pantalla concreta o **`TODOS LOS MONITORES`** (si hay más de una).
- **APPLY** → aplica la imagen, vídeo o shader en el monitor elegido.
- **IMPORT** → elige un archivo con `zenity`; se instala en la carpeta del tema actual.
- **DELETE** → confirma y mueve el fondo seleccionado a la papelera (los de `/usr/share` y los shaders integrados quedan protegidos).
- **AUTO-PAUSA: ON/OFF** → activa o desactiva la pausa automática por ventanas para vídeos y shaders.
- **ALEATORIO** → elige y aplica un fondo al azar de los visibles en el filtro actual.
- **♪ ON/OFF** → conmuta el audio del vídeo activo en pantalla sin reiniciarlo.
- **⟳** → reescanea las carpetas de fondos.
- **Teclado:** `← → ↑ ↓` navega por las tarjetas, `Enter` aplica/confirma, `Delete` borra, `/` busca y `Esc` cierra.
- **Arrastrar la cabecera** → mueve el panel dentro del monitor.

### Atajo de teclado (opcional)

El plugin no modifica `bindings.lua` por ti. Si quieres un atajo, añade esta línea a `~/.config/hypr/bindings.lua`:

```lua
bind = SUPER + ALT, W, omarchy shell madmasx.wallpaper-picker toggle, Wallpaper picker
```

Recarga Hyprland con `hyprctl reload`.

## Dónde busca los fondos

El plugin lee las mismas rutas que usa Omarchy, más los shaders integrados:

1. `~/.config/omarchy/backgrounds/<tema>/` — tus fondos por tema.
2. `~/.config/omarchy/themes/<tema>/backgrounds/` — fondos propios del tema (borrables).
3. `~/.local/state/omarchy/current/theme/backgrounds/` — los del tema aplicado.
4. `/usr/share/omarchy/themes/<tema>/backgrounds/` — los de sistema.
5. `interface/shaders/*.qsb` — shaders GPU integrados (*Orb* y *PixelBlast*).

Se deduplican por nombre y se ignoran descargas incompletas (`.part`, `.crdownload`).

## Cómo funciona

- **Shaders GPU (`Orb` / `PixelBlast`)**: cada instancia de barra crea una única ventana `PanelWindow` en `WlrLayer.Background` (`namespace: madmasx-wallpaper-shader`) para su propio monitor usando `QsWindow.window.screen`. Los fragmentos GLSL (`interface/shaders/*.frag`) están compilados a `.qsb` con Qt Shader Baker (`qsb`). Su estado por monitor se guarda en `~/.local/state/omarchy/plugins/madmasx.wallpaper-picker/shaders.json` y se restaura al iniciar sesión.
- **Imágenes y vídeos**: se aplican con `mpvpaper` uno por monitor (`load-scripts=no` para evitar registros MPRIS). El estado se guarda en `~/.local/state/omarchy/plugins/madmasx.wallpaper-picker/video`. Al aplicar un shader en un monitor se detiene su `mpvpaper`, y viceversa.
- **GPUs híbridas**: en equipos con NVIDIA **e** Intel/AMD fuerza el EGL de Mesa (`__EGL_VENDOR_LIBRARY_FILENAMES=50_mesa.json`) para `mpvpaper`, evitando crashes del driver NVIDIA sobre superficies ajenas. Los shaders nativos corren en la GPU del compositor (en híbridos, la iGPU, dejando la dGPU libre).
- **Pausa por ventanas**: cada 1,5 s (solo cuando hay un vídeo o shader activo y `AUTO-PAUSA` está ON) mide la **unión** de rectángulos de las ventanas visibles del workspace; si cubren ≥90% del área de trabajo, pausa `mpvpaper` vía socket IPC o congela `FrameAnimation` del shader (~0% CPU/GPU).
- **Integración con Omarchy**: si con `mpvpaper` activo cambias el fondo desde el switcher nativo de Omarchy, el plugin lo detecta vigilando `current/background` y se aparta para no tapar el fondo nuevo.

## Permisos y alcance

### Usa `sudo` solo para esto

```bash
sudo pacman -S --needed --noconfirm mpvpaper socat
```

Se ejecuta **únicamente** desde `install.sh`, **solo si falta** `mpvpaper` o `socat`, y con `--needed`. Si instalas con `omarchy plugin add`, **no se pide `sudo` en ningún momento**.

### Rutas que escribe

| Ruta | Para qué |
|---|---|
| `~/.config/omarchy/plugins/madmasx.wallpaper-picker/` | El propio plugin (Omarchy lo gestiona) |
| `~/.local/state/omarchy/plugins/madmasx.wallpaper-picker/shaders.json` | Estado de los shaders GPU activos por monitor |
| `~/.local/state/omarchy/plugins/madmasx.wallpaper-picker/video` | Estado de los fondos `mpvpaper` por monitor |
| `~/.local/state/omarchy/plugins/madmasx.wallpaper-picker/ipc/` | Sockets IPC de `mpv` para pausa y audio |
| `~/.local/state/omarchy/plugins/madmasx.wallpaper-picker/thumbs/` | Miniaturas de vídeo generadas con `ffmpeg` |
| `~/.local/state/omarchy/plugins/madmasx.wallpaper-picker/autopause` | Preferencia de pausa automática |
| `~/.local/share/Trash/` | Solo si usas DELETE (envía a la papelera, no borra) |

### Comandos que invoca

`omarchy plugin enable`, `omarchy restart shell`, `omarchy-theme-set`, `mpvpaper`, `pkill`, `hyprctl`, `ffmpeg`, `ffprobe`, `gio trash`, `socat`, `zenity`.

### Lo que nunca hace

- No escribe en tu tema, ni en configs de terminal (alacritty/ghostty/kitty), ni en Hyprland, ni en `bindings.lua`.
- No borra directorios completos: `install.sh` reemplaza solo los archivos que pertenecen al plugin y pide confirmación antes.
- No lee ni escribe fuera de tu `$HOME` (salvo el `sudo pacman` opcional de `install.sh`).
- No envía telemetría ni hace conexiones de red.

## Recompilar shaders (desarrollo)

Si modificas `interface/shaders/orb.frag` o `pixelblast.frag` (requiere `qt6-shadertools`):

```bash
/usr/lib/qt6/bin/qsb --glsl "100 es,120,150,300 es,330" \
  -o interface/shaders/orb.frag.qsb interface/shaders/orb.frag

/usr/lib/qt6/bin/qsb --glsl "100 es,120,150,300 es,330" \
  -o interface/shaders/pixelblast.frag.qsb interface/shaders/pixelblast.frag
```

## Desinstalar

```bash
omarchy plugin remove madmasx.wallpaper-picker --yes
rm -rf ~/.config/omarchy/plugins/madmasx.wallpaper-picker
omarchy restart shell
```

## Idiomas

La interfaz sigue el idioma de Omarchy (`Setup > Language`, archivo `~/.config/omarchy/language`). Incluidos: `en.json` y `es.json` en `interface/i18n/`.

## Licencia

MIT — ver [LICENSE](LICENSE).

Hecho con 🖤 por [madmasx](https://github.com/madmasx).

---

## `$ ls ~/contacto`

[![X](https://img.shields.io/badge/X-@madmasx-000000?style=for-the-badge&logo=x&logoColor=E63946&labelColor=0d1117&color=E63946)](https://x.com/madmasx)
[![GitHub](https://img.shields.io/badge/GitHub-madmasx-000000?style=for-the-badge&logo=github&logoColor=E63946&labelColor=0d1117&color=E63946)](https://github.com/madmasx)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy_Me_a_Coffee-apóyame-000000?style=for-the-badge&logo=buymeacoffee&logoColor=E63946&labelColor=0d1117&color=E63946)](https://buymeacoffee.com/madmasx)
