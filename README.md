# Gametimer

Timers para juegos de mesa. El prototipo es para dos jugadores que comparten un móvil en horizontal.

## Modos

| Modo | Cómo funciona |
|---|---|
| Fijo por turno | El mismo tiempo en cada turno |
| Fijo más reserva | Tiempo por turno y una reserva para toda la partida |
| Banco total | Un único tiempo para toda la partida |
| Banco con incremento | Un banco que suma unos segundos al terminar cada turno |

Empieza quien toca primero su mitad. Quien juega toca su mitad para terminar. Al agotarse el tiempo suena una alarma y el contador sigue en negativo.

## Desarrollo

Requiere Node 22.12 o posterior.

```bash
npm install
npm run dev      # servidor local
npm test         # pruebas de la lógica
npm run check    # tipos
npm run build    # web estática en dist/
```

## Estructura

- `src/lib/engine.ts`: lógica del reloj, sin interfaz y con pruebas en `engine.test.ts`.
- `src/lib/storage.ts`: ajustes y partida en curso, guardados en el dispositivo.
- `src/lib/device.ts`: sonido, pantalla encendida y orientación.
- `src/lib/i18n.ts`: textos en español e inglés.
- `src/components/`: menú, configuración, partida y resumen.
