# Terras Sem Coroa

RPG sandbox de fantasia da **M3 Games**: top-down, pixel art e combate autônomo, inspirado na liberdade de Kenshi.

**Jogar (versão de teste):** https://m3nezeslp.github.io/terras-sem-coroa/

## Situação

Marco 1, etapa **E1 — Primeira versão jogável**: criação de personagem, personagens modulares animados, movimento por toque com caminho, câmera com arrastar e pinça, NPCs sorteados por tipo e golpe visual. O combate de verdade chega na E2.

## Tecnologia

Phaser 4 · TypeScript · Vite · Zod · Vitest. Futuro APK Android com Capacitor.

```
src/core/      simulação em TypeScript puro (não conhece o Phaser)
src/render/    desenho com Phaser
src/ui/        interface em HTML/CSS
src/save/      salvamento versionado
src/schemas/   esquemas e validador de dados
src/platform/  armazenamento (IndexedDB)
data/          conteúdo do jogo em JSON (aparência, itens, tipos de NPC, movimentos)
public/assets/ imagens das peças dos personagens
tests/         testes automáticos
```

## Desenvolvimento

```
npm install
npm run dev
npm test
```
