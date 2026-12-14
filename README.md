<div align="center">

# ✦ Wallpaper Picker

**Motor de fondos de pantalla para [Omarchy](https://omarchy.org/) — imágenes, vídeos vivos y shaders GPU nativos (GLSL) en Wayland.**

[![Version](https://img.shields.io/badge/version-1.4.0-9c43fe?style=for-the-badge&labelColor=0d1117)](manifest.json)
[![Omarchy](https://img.shields.io/badge/Omarchy-4+-4cc2e9?style=for-the-badge&labelColor=0d1117)](https://omarchy.org/)
[![Wayland](https://img.shields.io/badge/Wayland-Hyprland%20%2B%20Quickshell-22c55e?style=for-the-badge&labelColor=0d1117)](#arquitectura-y-rendimiento)
[![Shaders](https://img.shields.io/badge/Shaders-Qt6%20GLSL%2060fps-f59e0b?style=for-the-badge&labelColor=0d1117)](#-shaders-gpu-nativos)
[![License](https://img.shields.io/badge/license-MIT-e5e7eb?style=for-the-badge&labelColor=0d1117)](LICENSE)

[Características](#-características) · [Shaders GPU](#-shaders-gpu-nativos) · [Instalación](#-instalación) · [Uso y atajos](#-uso-y-atajos) · [Arquitectura](#-arquitectura-y-rendimiento) · [Permisos](#-permisos-y-alcance)

<br/>

<img src="assets/showcase.png" alt="Wallpaper Picker v1.4 Showcase" width="880" />

</div>

---

## ✨ Características

| | |
|---|---|
| **✦ Shaders GPU nativos** | Corren directo en `WlrLayer.Background` con Qt6 `ShaderEffect` (sin navegador ni Electron, 60fps en GPU) con vista previa viva en el panel. |
| **🎨 Sincronización con el tema** | Colores, bordes y acentos siguen en vivo tu tema de Omarchy — incluyendo presets de shaders que cambian de color al instante. |
| **🖥️ Multi-monitor real** | Aplica fondos distintos por pantalla o elige **`TODOS LOS MONITORES`** a la vez (en vídeo, solo reproduce audio en el primero). |
| **⏸️ Auto-pausa inteligente** | Si las ventanas tapan ≥90% de un monitor, pausa automáticamente su vídeo o shader (~0% CPU/GPU) y reanuda al despejarse. |
| **🔎 Búsqueda + Aleatorio** | Filtros con contador (`ALL`, `VIDEOS`, `IMAGES`, `SHADERS`), buscador instantáneo (`/`) y botón **`RANDOM`**. |
| **⚡ Rápido y ligero** | Miniaturas optimizadas (`sourceSize`), badge verde **`● ACTIVE`**, doble clic para aplicar y navegación completa por teclado. |
| **🎬 Vídeos vivos (`mpvpaper`)** | Loop con/sin sonido conmutado por IPC (sin parpadeos), miniaturas autogeneradas con `ffmpeg` y sin ruido MPRIS. |
| **💾 Persistencia total** | Imágenes, vídeos y shaders por monitor se restauran automáticamente tras reiniciar sesión. |

---

## ✦ Shaders GPU nativos

Los shaders vienen precompilados a `.qsb` (Qt Shader Baker) y **no requieren `mpvpaper`, `ffmpeg` ni `socat`**.

| Shader | Presets incluidos | Interacción en el escritorio |
|---|---|---|
| **HaloRing** | `Violet Cyber` · `Omarchy Theme` · `Solar Flare` · `Emerald Matrix` | Anillo de plasma fBm con cometas orbitando, atracción gravitacional hacia el cursor y onda expansiva al hacer clic. |
| **DotMatrix** | `Lavender` · `Omarchy Theme` · `Cyber Circles` · `Emerald Cross` | Matriz LED reactiva (cuadrados, círculos, diamantes, cruces) con brillo bajo el cursor y ondas concéntricas al hacer clic. |
| **GlyphHorizon** | `Horizon Blue` · `Omarchy Theme` · `Eclipse Violet` · `Aurora Ember` | Gradiente/aurora animado con grilla ASCII monoespaciada (` =+xX0S8#@`), flicker, scramble bajo el cursor y onda de decodificación al clic. |
| **SignalMap** | `Cyber Blue` · `Omarchy Theme` · `Red Ops` · `Matrix Green` | Mapa mundial punteado con arcos de señal animados entre 13 ciudades globales, pulsos de llegada y ping de radar al hacer clic. |

> [!TIP]
> En equipos con GPU híbrida (Intel/AMD + NVIDIA), los shaders corren en la GPU del compositor (iGPU), dejando tu GPU dedicada en **0% VRAM**.

---

## 🚀 Instalación

### Omarchy CLI *(recomendado)*

```bash
omarchy plugin add https://github.com/Madmasx/madmasx.wallpaper-picker --enable
omarchy restart shell
```

### Instalación manual

```bash
git clone https://github.com/Madmasx/madmasx.wallpaper-picker
cd madmasx.wallpaper-picker
./install.sh
```

<details>
<summary><b>Requisitos opcionales por función</b></summary>

| Paquete | ¿Necesario? | Para qué |
|---|---|---|
| Omarchy + Hyprland + Quickshell | **Sí** | Shell donde vive el plugin y los shaders `.qsb` |
| `mpvpaper` | Solo para imágenes/vídeos por monitor | Reproducir vídeos e imágenes por monitor |
| `ffmpeg` | Solo para vídeos | Generar miniaturas y detectar pista de audio |
| `socat` | Recomendado (vídeos) | Pausar y conmutar audio por socket IPC |

</details>

---

## ⌨️ Uso y atajos

Abre el panel desde el **botón en la barra** o por CLI:

```bash
omarchy shell madmasx.wallpaper-picker toggle     # abrir / cerrar
omarchy shell madmasx.wallpaper-picker sound      # activar sonido del vídeo
omarchy shell madmasx.wallpaper-picker mute       # silenciar
omarchy shell madmasx.wallpaper-picker autopause  # alternar pausa automática
omarchy shell madmasx.wallpaper-picker scan       # reescanear fondos
```

### Controles dentro del panel

| Acción | Control |
|---|---|
| Seleccionar / Aplicar directo | **Clic** / **Doble clic** en cualquier tarjeta |
| Navegar tarjetas | **`←` `→` `↑` `↓`** |
| Aplicar selección o confirmar borrado | **`Enter`** |
| Buscar por nombre | **`/`** (o caja superior derecha) · **`Esc`** limpia |
| Enviar a la papelera | **`Delete`** o botón **`DELETE`** *(protege `/usr/share` y shaders)* |
| Aplicar fondo al azar | Botón **`RANDOM`** |
| Cambiar tema de Omarchy | Píldora **`OTHER THEMES`** en la cabecera |
| Mover el panel | Arrastrar desde la cabecera |

<details>
<summary><b>Atajo global en Hyprland (opcional)</b></summary>

El plugin no modifica tus configs. Si quieres abrirlo con teclado, añade a `~/.config/hypr/bindings.lua` y ejecuta `hyprctl reload`:

```lua
bind = SUPER + ALT, W, omarchy shell madmasx.wallpaper-picker toggle, Wallpaper picker
```

</details>

---

## ⚙️ Arquitectura y rendimiento

<details>
<summary><b>Ver cómo funciona por debajo (rutas, shaders, multi-monitor y auto-pausa)</b></summary>

- **Dónde busca los fondos:**
  1. `~/.config/omarchy/backgrounds/<tema>/` — tus fondos por tema.
  2. `~/.config/omarchy/themes/<tema>/backgrounds/` — fondos propios del tema.
  3. `~/.local/state/omarchy/current/theme/backgrounds/` — los del tema aplicado.
  4. `/usr/share/omarchy/themes/<tema>/backgrounds/` — fondos del sistema (protegidos).
  5. `interface/shaders/*.qsb` — shaders GPU integrados (`Orb` y `PixelBlast`).
- **Shaders (`WlrLayer.Background`):** cada instancia de barra crea exactamente un `PanelWindow` (`namespace: madmasx-wallpaper-shader`) para su propio monitor vía `QsWindow.window.screen`. El estado persiste en `~/.local/state/omarchy/plugins/madmasx.wallpaper-picker/shaders.json`.
- **Vídeos e imágenes (`mpvpaper`):** se lanzan con `load-scripts=no` (sin MPRIS). En GPUs híbridas fuerza Mesa EGL (`50_mesa.json`) para evitar crashes del driver NVIDIA.
- **Auto-pausa por cobertura:** cada 1,5 s (solo con vídeo o shader activo) calcula la unión de rectángulos de ventanas visibles; al cubrir ≥90% del área de trabajo pausa `mpvpaper` por IPC o detiene `FrameAnimation` del shader (~0% CPU/GPU).

</details>

<details>
<summary><b>Recompilar shaders GLSL (desarrollo)</b></summary>

Requiere `qt6-shadertools`:

```bash
/usr/lib/qt6/bin/qsb --glsl "100 es,120,150,300 es,330" \
  -o interface/shaders/haloring.frag.qsb interface/shaders/haloring.frag

/usr/lib/qt6/bin/qsb --glsl "100 es,120,150,300 es,330" \
  -o interface/shaders/dotmatrix.frag.qsb interface/shaders/dotmatrix.frag

/usr/lib/qt6/bin/qsb --glsl "100 es,120,150,300 es,330" \
  -o interface/shaders/glyphhorizon.frag.qsb interface/shaders/glyphhorizon.frag

/usr/lib/qt6/bin/qsb --glsl "100 es,120,150,300 es,330" \
  -o interface/shaders/signalmap.frag.qsb interface/shaders/signalmap.frag
```

</details>

---

## 🔒 Permisos y alcance

<details>
<summary><b>Rutas que escribe, comandos que invoca y qué nunca toca</b></summary>

- **`sudo`:** solo desde `install.sh` (`sudo pacman -S --needed --noconfirm mpvpaper socat`) si falta alguno. Con `omarchy plugin add` **nunca pide `sudo`**.
- **Rutas de escritura:**
  - `~/.config/omarchy/plugins/madmasx.wallpaper-picker/`
  - `~/.local/state/omarchy/plugins/madmasx.wallpaper-picker/` (`shaders.json`, `video`, `ipc/`, `thumbs/`, `autopause`)
  - `~/.local/share/Trash/` (solo al usar `DELETE`)
- **Comandos invocados:** `omarchy`, `omarchy-theme-set`, `mpvpaper`, `pkill`, `hyprctl`, `ffmpeg`, `ffprobe`, `gio trash`, `socat`, `zenity`.
- **Nunca:** no modifica configs de Hyprland/terminales/temas, no sale de `$HOME` ni envía telemetría.

</details>

<details>
<summary><b>Idiomas y desinstalación</b></summary>

- **Idiomas:** sigue automáticamente `Setup > Language` de Omarchy (`interface/i18n/en.json` y `es.json`).
- **Desinstalar:**
  ```bash
  omarchy plugin remove madmasx.wallpaper-picker --yes
  rm -rf ~/.config/omarchy/plugins/madmasx.wallpaper-picker
  omarchy restart shell
  ```

</details>

---

<div align="center">

Licencia **MIT** — ver [LICENSE](LICENSE) · Hecho con 🖤 por [madmasx](https://github.com/Madmasx)

<br/>

[![X](https://img.shields.io/badge/X-@madmasx-000000?style=for-the-badge&logo=x&logoColor=E63946&labelColor=0d1117&color=E63946)](https://x.com/madmasx)
[![GitHub](https://img.shields.io/badge/GitHub-madmasx-000000?style=for-the-badge&logo=github&logoColor=E63946&labelColor=0d1117&color=E63946)](https://github.com/Madmasx)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy_Me_a_Coffee-apóyame-000000?style=for-the-badge&logo=buymeacoffee&logoColor=E63946&labelColor=0d1117&color=E63946)](https://buymeacoffee.com/madmasx)

</div>
