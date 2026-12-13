# Fúria Tropical — Arquitetura e Diretrizes

Jogo de luta 2D arcade estilo Street Fighter II rodando no navegador (HTML5 Canvas + TypeScript), focado em acessibilidade total no teclado, cenários identificáveis de cidades brasileiras e áudio sintetizado sem direitos autorais.

## Stack e Restrições de Uso
- **Renderização:** HTML5 Canvas a 60 FPS fixos com `requestAnimationFrame` e cálculo de `deltaTime`.
- **Áudio:** Web Audio API pura (osciladores, ruído e sintetizadores rítmicos). Não dependa de arquivos `.mp3`/`.wav` externos para evitar copyright e falhas de carregamento.
- **Controles:** Otimizados para teclado (`WASD` + `G/H/B/N` para P1; setas + `U/I/J/K` para P2 ou modo CPU toggleável).
- **Economia de tokens:** Mantenha módulos pequenos, tipados e bem separados. Evite reescrever arquivos inteiros quando uma alteração pontual resolver.

## Estrutura de Pastas
- `src/types/game.ts`: contratos de estado, `Fighter`, `Hitbox`, `Hurtbox`, `Projectile`, `Stage` e `AudioEngine`.
- `src/engine/`: loop principal, física, câmera dinâmica, *input buffer* de especiais, detecção de colisão e *hitstop*.
- `src/stages/`: cenários brasileiros animados (Rio de Janeiro, São Paulo, Brasília, Paraíba) e elementos culturais (Orelhão, Fusca, cachorro caramelo).
- `src/audio/`: sintetizador Web Audio com ritmos regionais (Funk, Rap, Rock, Forró) e efeitos sonoros de combate.
- `src/ui/`: HUD estilo arcade (vida com dano amarelo, barra de especial, cronômetro, rounds, guia de teclas).

## Subagentes Especializados
- `combat-engineer`: física 2D, máquina de estados, *frame data*, *hitboxes*/*hurtboxes* e *input buffer*.
- `brazil-stage-artist`: renderização em Canvas dos cenários e ícones culturais brasileiros.
- `chiptune-audio`: trilhas regionais sintéticas e SFX de impacto via Web Audio API.