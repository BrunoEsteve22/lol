# LoL Online Draft

Draft de League of Legends en tiempo real entre dos equipos, cada uno desde su propio dispositivo. Un servidor valida cada acción y la transmite al instante a ambos.

## Orden del draft (22 pasos)
Cada equipo: **1 pick protegido → 3 bans → 3 picks → 2 bans → 2 picks**, con turnos alternados. Blue empieza; Red abre la fase 2.

| Fase | Pasos |
|---|---|
| Picks protegidos | 1 Blue · 2 Red |
| Bans 1 | 3 Blue · 4 Red · 5 Blue · 6 Red · 7 Blue · 8 Red |
| Picks 1 (1-2-2-1) | 9 Blue · 10-11 Red · 12-13 Blue · 14 Red |
| Bans 2 | 15 Red · 16 Blue · 17 Red · 18 Blue |
| Picks 2 (1-2-1) | 19 Red · 20-21 Blue · 22 Red |

## Reglas (validadas en el servidor)
- Solo el equipo en turno puede actuar, y solo con el tipo de acción del paso.
- El pick protegido es definitivo: no se puede modificar, reemplazar ni banear.
- Un campeón baneado no se puede elegir; un campeón elegido no se puede volver a elegir ni banear.
- Los espectadores (tercera persona en la sala) solo miran.
- **RESET por votación:** un equipo propone reiniciar y el draft solo se reinicia si el otro acepta. Un "Rechazar" o cualquier pick/ban posterior cancela la propuesta. Si aún no hay rival en la sala, el reinicio es inmediato.

## Ejecutar en local
```bash
npm install
npm run dev:server   # http://localhost:3001
npm run dev:client   # http://localhost:5173
npm test             # tests del motor y del servidor (Vitest + Socket.IO reales)
npm run build        # compila el cliente y revisa tipos del servidor
```
Para probar los dos equipos en el mismo ordenador usa dos navegadores distintos (o una ventana privada): cada navegador guarda su propio lugar en la sala.

## Estructura
```
shared/   motor del draft (orden, reglas, reducer) + contrato Socket.IO, usado por servidor y cliente
server/   Node + Socket.IO: salas en memoria, asientos con token, validación, presencia
client/   React + Vite: lobby, sala, panel de equipos, grilla de campeones (Data Dragon)
```

## Despliegue
Ver [DEPLOY.md](DEPLOY.md): servidor en Render (gratis) y web en Vercel (gratis).
