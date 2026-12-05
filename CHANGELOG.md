# Histórico de versões

## 0.0.1 — E0 Fundação (2026-12-05)

- Projeto Vite + TypeScript + Phaser 4.2.1, com versões fixas.
- Simulação em ticks fixos (10/s), com pausa, 1x e 2x, fila de comandos e eventos.
- Aleatoriedade com semente salva no estado.
- Dados em JSON (tiles, posturas, mapa de teste, redirecionamentos) validados por Zod.
- Salvamento versionado: envelope, checksum, gravação segura, save anterior preservado e migrações em cadeia.
- Pausa e salvamento automático ao ir para segundo plano; salvamento automático a cada 2 min de jogo.
- Interpolação visual entre ticks.
- 31 testes automáticos e publicação automática no GitHub Pages.
