# Terras Sem Coroa · O caminho do Ipê

## Edição Atlas 0.3

Esta é a versão experimental da branch `atlas-livre`. A página inicial abre o Vale dos Exilados. O jogo usa Canvas 2D, os personagens e as regras básicas da E2 e uma simulação própria com dez passos por segundo. A E2 original continua acessível em `e2.html`.

Em **Nova jornada**, fale com Dita na ponte. Guie-a, escolha onde cruzar e decida se vai pôr uma placa. Veja a rota no Diário. Três entregas por dois viajantes permitem batizar a estrada. No dia seguinte, procure a banca no Passo das Pedras. Em outra partida, tente resolver o problema com a balsa, a ponte comunitária ou o acordo com a Coroa.

- Toque para andar e arraste para olhar em volta. A mira volta para o personagem. Use dois dedos ou os botões laterais para o zoom.
- O mapa permite caminhar até treze locais. Os menus pausam o tempo. O relógio alterna a velocidade e permite dormir até a manhã seguinte.
- Uma jornada por navegador, com cópia local de recuperação. O salvamento Atlas usa a chave `m3.atlas.vale.v4` e permanece separado da E2.
- A simulação cobre um vale, um traçado ensinável e sete terrenos. Economia, trabalho, companheiros e equipamentos são versões simplificadas. Os efeitos sonoros usam Web Audio.
- `npm ci` instala as dependências. `npm run check` valida os tipos, executa os testes e gera os dois jogos em `dist`. O teste de cenários Atlas fica em `tests/atlas.test.ts`.

## Projeto original na main

RPG sandbox de fantasia da **M3 Games**: top-down, personagens chibi desenhados por código e combate autônomo, inspirado na liberdade de Kenshi. Sem protagonista nem campanha: você cria seu personagem e faz sua própria história.

**Jogar a versão original publicada na main** https://m3nezeslp.github.io/terras-sem-coroa/

## Situação da E2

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
