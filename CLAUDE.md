# Terras Sem Coroa — instruções para o Claude

RPG sandbox de fantasia da M3 Games (top-down, personagens chibi desenhados por código, combate autônomo, sem protagonista nem campanha). Projeto de longo prazo: cada mudança deve preservar a fundação.

## Documentos oficiais (Google Drive do Cauê: M3 Games / Terras Sem Coroa)

- TSC-TEC-01 Documento Técnico: arquitetura e plano de etapas.
- TSC-MEC-01 v1.1 + TSC-MEC-02 v1.2: mecânicas do Marco 1 (a v1.2 prevalece nos pontos que responde).
- TSC-DIR-01: decisões da Direção Criativa. TSC-DIR-02/02-A (guildas, superado em parte), TSC-DIR-03 (2 potências + 4 raças), TSC-DIR-04 (sem protagonista; origens).
- TSC-MEC-03 + 03-A + 03-B + 03-C: personagens e equipamentos (a 03-C prevalece: o tronco mostra a proteção equipada; cabeça é só cosmética).
- TSC-MEC-04: criação de personagem (raça + classe inicial de 24 pontos; raças só visuais; 1 personagem; Aren/Lysa/Miran só no cenário técnico).
- TSC-ART-02 (revisada na E2): molde chibi desenhado por código, camadas, encaixes e regras de cada peça.
- 05 Registros de Etapas: um registro TSC-REG-Ex por etapa concluída.

Todo documento novo do projeto vai para essa pasta do Drive. Mensagens para o Atlas (ChatGPT) sempre num bloco pronto para copiar, indicando o departamento de destino.

## Regras de arquitetura (não quebrar)

- `src/core/` é TypeScript puro e nunca importa Phaser nem DOM.
- O jogador nunca altera o estado diretamente: toda ordem vira um `Command` aplicado no próximo tick.
- Ticks fixos (10/s). Pausa = 0 ticks; comandos em pausa ficam na fila e não avançam o tempo.
- Tudo em unidades lógicas (tiles). Pixels só em `src/render/`.
- Aleatoriedade só pelo `Rng` com semente, cujo estado fica no save.
- Conteúdo em `data/*.json` com IDs estáveis `categoria.nome`, validado por `src/schemas/`. Um ID publicado nunca é reutilizado; aposentados vão para `data/redirects.json`.
- O save guarda só estado, com IDs. Mudou o formato? Suba `CURRENT_FORMAT_VERSION`, crie a migração e um teste.
- Personagens: aparência só por IDs (`data/appearance.json`), desenhada por código em `src/render/character/chibi.ts` (formas simples, contorno grosso; nada de imagens). Peça nova = forma nova no desenho + ID nos dados + validação. Raça e peças de cabeça nunca mudam números.
- O cenário técnico (`scenario: 'tecnico'`) nunca grava no save normal.
- Sem abstrações prematuras: efeitos da v1 são uma lista fechada (dano, cura, modificador temporário, dano contínuo, atordoamento).

## Comandos

- `npm run dev`: servidor local.
- `npm test`: testes (inclui validação dos dados).
- `npm run build`: verifica tipos e gera `dist/`.

Publicação: todo push na `main` roda os testes e publica em https://m3nezeslp.github.io/terras-sem-coroa/

## Comunicação

O Cauê não é programador: explicar em português do Brasil, de forma simples. Testes de versão por link no Chrome do celular (Poco X8 Pro), nunca por arquivo.
