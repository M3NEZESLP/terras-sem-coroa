# Histórico de versões

## 0.2.1 — Arco com as duas mãos (2026-12-06)

- Ao atirar, a outra mão vai até a corda e puxa a flecha (antes o arqueiro atirava com uma mão só).

## 0.2.0 — E2 Personagens e Criação (2026-12-06)

- Personagens novos desenhados por código (estilo chibi, sem pernas, mãos flutuantes, contorno grosso): nítidos em qualquer zoom. Saíram as imagens do manequim antigo, os movimentos de vídeo e o modo pixel.
- Tela de criação: nome, raça (Humano, Varkhan, Sylvari, Gronn), classe inicial (Guerreiro, Arqueiro, Mago, TSC-MEC-04), pele, olhos, cabelo, cores e peça de cabeça cosmética.
- O tronco mostra a proteção equipada (roupa comum, couro desgastado, armadura de couro, cota de malha, TSC-MEC-03-C); a cor do tecido só pinta as partes de pano.
- Insígnias das potências: faixa dourada vertical (Coroa Dourada) e faixa vermelha diagonal (Pacto das Terras Livres).
- NPCs sorteados por tipo com raça, peça de cabeça e insígnia; guardas da Coroa e combatentes do Pacto no mapa.
- Atributos, vida, mana e habilidades iniciais pelas fórmulas da TSC-MEC-01 (ainda sem combate).
- Partida normal com 1 personagem; botão "Cenário técnico" com Aren, Lysa e Miran (toque para escolher quem recebe as ordens; nunca grava no save normal).
- Save formato 3: saves da E1 são migrados (Humano, classe "Desconhecida", nada concedido) e uma cópia do original é guardada antes.
- 20 testes novos (74 no total).

## 0.1.3 — Teste de visual pixel art (2026-12-06)

- Novo botão "Visual: Pixel / Liso" (só visual, não entra no save; a escolha fica no navegador).
- Modo Pixel: o personagem é desenhado já pequeno (40 px de arte), com bordas duras, contorno escuro de 1 pixel e sombra no chão, para ler bem de longe.

## 0.1.2 — E1 nitidez com zoom afastado (2026-12-06)

- Ao afastar, o desenho do personagem é reduzido com suavização (antes perdia pixels e serrilhava). De perto continua em pixels nítidos.
- Zoom mínimo um pouco maior, para o personagem nunca ficar pequeno demais para ler.

## 0.1.1 — E1 ajuste de nitidez (2026-12-06)

- O jogo passa a desenhar na densidade real da tela do celular (até 2x), em vez de esticar uma imagem menor.
- Cada personagem é desenhado já no tamanho em que aparece na tela: fica nítido com zoom aproximado ou afastado.

## 0.1.0 — E1 Primeira versão jogável (2026-12-06)

- Personagens modulares (TSC-ART-02): manequim, roupa, olhos, cabelo e cores, desenhados por camadas e animados com os movimentos capturados dos vídeos (andar, parado, ataque) nas 4 direções.
- Criação de personagem: corpo, pele, olhos, cabelo e cor, roupa e cor do tecido, cor do sapato; arma e escudo de teste.
- Movimento por toque com caminho (A*) em tiles, contornando água e ruínas; sempre via comando na simulação.
- Câmera: arrastar move, pinça e roda do mouse dão zoom; só toque curto vira ordem. Botão Centralizar.
- 7 NPCs sorteados por tipo (habitante, viajante, bandido) com a semente do mundo, passeando perto de casa. A aparência é salva por IDs e não muda ao carregar.
- Golpe só visual, com duração igual ao intervalo da arma (sem dano; combate na E2).
- Dados novos validados: aparência, itens (TSC-MEC-03) e tipos de NPC (TSC-MEC-03-B).
- Save no formato 2, com migração do formato 1 (E0) e teste com save de exemplo.
- 54 testes automáticos (31 da E0 mantidos).

## 0.0.1 — E0 Fundação (2026-12-05)

- Projeto Vite + TypeScript + Phaser 4.2.1, com versões fixas.
- Simulação em ticks fixos (10/s), com pausa, 1x e 2x, fila de comandos e eventos.
- Aleatoriedade com semente salva no estado.
- Dados em JSON (tiles, posturas, mapa de teste, redirecionamentos) validados por Zod.
- Salvamento versionado: envelope, checksum, gravação segura, save anterior preservado e migrações em cadeia.
- Pausa e salvamento automático ao ir para segundo plano; salvamento automático a cada 2 min de jogo.
- Interpolação visual entre ticks.
- 31 testes automáticos e publicação automática no GitHub Pages.
