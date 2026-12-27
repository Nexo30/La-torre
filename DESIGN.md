# La Torre (roguelike por turnos, pixel art, Android)
Concepto: sube una torre de 10 pisos con niebla de guerra; 4 clases (Guerrero, Maga, Arquero, Asesino) y sexo Hombre/Mujer (cambia look y pequeños stats).
Mecánica: cada acción válida (paso, ataque, habilidad, poción, esperar) gasta 1 turno y luego actúan los enemigos. Piso 10 tiene al Guardián.
Arte: arte anime de ocho variantes de personaje (cuatro clases en ambos géneros), con poses de espera, ataque y técnica extraídas de las hojas del usuario. El tilesheet del usuario aporta pisos de piedra y madera, paredes, ventanas, puertas, alfombra, escaleras, trampas, portales, cofres, barriles, altar y charcos.

## Journal
- Balance (bot headless): Guardián bajado a 36 vida / ataque 6 sin escalar; menos enemigos por piso (2 + 0.6·piso); subir piso da +2 vida máxima y 50% curación. Bot medio llega al piso 6-7.
- Bug corregido: la niebla no se actualizaba al caminar (faltaba updateVision en endTurn).
- Bug corregido: los toques quedaban desalineados porque el tablero cambia de alto cuando crece el registro; ahora se usa ResizeObserver.
- Primera versión creada: controles táctiles (tocar casilla), habilidad por clase, cofres, 5 tipos de enemigos.

- Renovación visual: actores HD y atlas de dungeon HD para el mapa; controles de teclado añadidos para jugar en escritorio.

- Combate: los encuentros pasan a una pantalla dedicada por turnos con ataque básico, técnica de clase, poción, defensa y poder especial.

- Actores: solo se dibujan los atlas HD aportados; el jugador orienta su pose en el mapa y ambos combatientes se miran en la batalla.
- Exploración: movimiento por casillas, espera y poderes de mutación; ataques, técnicas y pociones quedan dentro del combate.

- Mapa: dos portales enlazados por piso, altar y agua como puntos de recuperación, barril rompible, trampas de púas, fosas y suelo frágil con caída al piso anterior. Se guardan las salas recorridas al subir para poder volver a ellas desde una caída.
