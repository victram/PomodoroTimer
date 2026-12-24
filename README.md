# Pomodoro Timer

Temporizador Pomodoro minimalista de escritorio (Windows/macOS), construido con Electron + React.

Un cuadrado de 200×200 px con un círculo que marca el tiempo, dividido en bloques de actividad. Incluye descansos cortos/largos configurables, notificaciones del sistema, ruido de fondo (blanco/rosa/marrón/lofi) con ecualizador, sonido de aviso, y modo día/noche.

## Capturas

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/capturas/noche.png" alt="Temporizador en un bloque de actividad, modo noche"><br><sub><b>Modo noche</b></sub></td>
    <td align="center" width="33%"><img src="docs/capturas/dia.png" alt="Temporizador en un descanso corto, modo día"><br><sub><b>Modo día</b></sub></td>
    <td align="center" width="33%"><img src="docs/capturas/ajustes.png" alt="Panel de ajustes de tiempos, sonido y notificaciones"><br><sub><b>Ajustes</b></sub></td>
  </tr>
</table>

## Desarrollo

```bash
npm install
npm run dev
```

## Build

```bash
npm run dist
```

Genera el instalador y la versión portable para Windows en `release/`.

## Licencia

MIT — ver [LICENSE](LICENSE).
