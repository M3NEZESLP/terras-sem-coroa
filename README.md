# Terras Sem Coroa

RPG sandbox de fantasia da **M3 Games**: top-down, personagens chibi desenhados por código e combate autônomo, inspirado na liberdade de Kenshi. Sem protagonista nem campanha: você cria seu personagem e faz sua própria história.

**Jogar (versão de teste):** https://m3nezeslp.github.io/terras-sem-coroa/

## Situação

Marco 1, etapa **E2 — Personagens e Criação**: criação de personagem (nome, 4 raças, 3 classes iniciais, aparência), personagens desenhados por código com a proteção equipada visível, NPCs sorteados por tipo/raça/potência e cenário técnico com Aren, Lysa e Miran. O combate de verdade chega na E3.

## Tecnologia

Phaser 4 · TypeScript · Vite · Zod · Vitest. Futuro APK Android com Capacitor.

```
src/core/      simulação em TypeScript puro (não conhece o Phaser)
src/render/    desenho com Phaser
src/ui/        interface em HTML/CSS
src/save/      salvamento versionado
src/schemas/   esquemas e validador de dados
src/platform/  armazenamento (IndexedDB)
data/          conteúdo do jogo em JSON (aparência, raças, itens, classes, tipos de NPC)
tests/         testes automáticos
```

## Desenvolvimento

```
npm install
npm run dev
npm test
```
