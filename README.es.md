<p align="center"><a href="README.md">English</a> · <b>Español</b></p>

# WidWatch ⏰

Reloj, Pomodoro y clima local de escritorio para Windows, ligero, de código abierto y con **estética Dot Matrix y temas creados por la comunidad**.

![Galería de temas, Clima y Modo Pomodoro](docs/galeria.png)

## Qué hace

- Ventana **transparente y sin bordes** que puedes arrastrar a cualquier sitio (recuerda la posición).
- **Clima local integrado en cada reloj (sin claves de API)**: detecta automáticamente tu ubicación y consulta el tiempo actual y máxima/mínima en Open-Meteo cada 15 minutos, integrado visualmente dentro de cada tema (con opción de ocultar, cambiar `°C / °F` o refrescar desde **Clima**).
- Pestaña integrada para alternar entre **Reloj** y **Modo Pomodoro** (con tiempos de trabajo, descanso corto y descanso largo editables, preajustes rápidos, objetivo de enfoque, contador diario y aviso sonoro).
- Tres modos: **normal**, **siempre encima** o **pegado al escritorio** (como un widget).
- **Bloquear**: los clics atraviesan el reloj para que no estorbe.
- Menú en la **bandeja del sistema** y con **clic derecho** sobre el reloj: tema, tamaño (50–200 %), formato 24 h, segundos, **clima (`°C / °F`)**, **idioma (`English` / `Español`, detectado automáticamente)** e iniciar con Windows.
- Respeta la opción de Windows **"Mostrar animaciones"**.
- Pesa unos pocos MB gracias a [Tauri 2](https://tauri.app) (usa el WebView2 que ya trae Windows).

### Temas incluidos

| Tema | Qué tiene de especial |
|---|---|
| **Matriz de puntos** *(por defecto)* | Dígitos de puntos LED 5×7 con horas y segundos en blanco, minutos en rojo y fila LED de clima integrada. |
| **Digital minimal** | Dos puntos que laten, fecha debajo. El más fácil de copiar. |
| **Analógico clásico** | SVG con segundero de barrido suave a 60 fps. |
| **Flip clock** | Tarjetas que se voltean con animación 3D. |
| **En palabras** | Dice la hora en español o inglés (*«Son las tres y cuarto»* / *"It's a quarter past three"*). |
| **Ana-Digi retro** | Reloj de pulsera ochentero: agujas, segundero de cuarzo con rebote y LCD de 7 segmentos que se ilumina al pasar el ratón. |

## Instalar

Descarga el instalador `.exe` o `.msi` desde [Releases](../../releases).

## Desarrollar

Requisitos: [Node.js 20+](https://nodejs.org), [Rust](https://rustup.rs) y las [dependencias de Tauri para Windows](https://tauri.app/start/prerequisites/) (Microsoft C++ Build Tools y WebView2).

```bash
npm install
npm run dev        # abre el reloj con recarga en caliente
npm run build      # genera el instalador en src-tauri/target/release/bundle/
```

**¿Solo quieres diseñar un tema?** No necesitas Rust:

```bash
npm install
npm run preview    # y abre http://localhost:5173/gallery.html
```

## Estructura

```
src/                     ← todo lo visual (HTML/CSS/JS, sin bundler)
  host.js                ← carga temas, reparte el "tick", arrastre y pestañas
  pomodoro.js            ← temporizador Pomodoro, pantalla dot-matrix y editor
  weather.js             ← geolocalización automática + servicio de clima Open-Meteo
  i18n.js                ← traducciones EN/ES y detección de idioma del sistema
  gallery.html           ← vista previa de todos los temas, clima y Pomodoro
  themes/
    themes.json          ← lista de temas activos
    dotmatrix/  digital/  analog/  flip/  text/  anadigi/
    _plantilla/          ← punto de partida para un tema nuevo
src-tauri/               ← núcleo en Rust
  src/lib.rs             ← ventana, bandeja, menú localizado y comandos
  src/settings.rs        ← ajustes en %APPDATA%
```

## Contribuir

¡Los temas nuevos son la mejor forma de empezar! Lee [CONTRIBUTING.md](CONTRIBUTING.md): crear uno lleva unos 10 minutos.

### Hoja de ruta

- [x] Temporizador Pomodoro con tiempos configurables
- [x] Traducciones de la interfaz y temas (`English` / `Español`)
- [ ] Cargar temas desde una carpeta del usuario sin recompilar
- [ ] Opciones propias por tema (colores, fuentes) definidas en el `manifest.json`
- [ ] Varios relojes a la vez (p. ej. distintas zonas horarias)
- [ ] Alarmas y temporizadores personalizados

## Licencia

[MIT](LICENSE) © Ángel Velasco Arjona y colaboradores.
