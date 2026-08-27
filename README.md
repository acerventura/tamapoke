# Pokegotchi

Hub com um jogo estilo Tamagotchi e dois minijogos, todos com monstrinhos inspirados em pokémons clássicos. Site 100% estático — HTML, CSS e JavaScript puros, sem build step.

## Jogos

| Jogo | Pasta | Criatura(s) | Mecânica |
|------|-------|-------------|----------|
| Tamagotchi | `games/tamagotchi/` | Charmander-like | Cuidar do bichinho: fome, energia, humor e evolução ao longo do tempo |
| Jokenpô | `games/jokenpo/` | Charmander-like vs Squirtle-like | Pedra, papel ou tesoura contra a CPU |
| Charizard Dash | `games/dino-charizard/` | Charizard-like | Endless runner aéreo (estilo Dino do Chrome), voando e desviando de ataques |

## Estrutura do projeto

```
index.html            hub — escolhe qual jogo abrir
shared/styles.css      design system (tokens de cor, tipografia, espaço, componentes base)
games/
  tamagotchi/          HTML + CSS + JS do minijogo
  jokenpo/
  dino-charizard/
  DAILY_LOG.md          registro de criaturas/mecânicas já usadas
```

## Rodando localmente

Como é um site estático, basta servir a pasta raiz com qualquer servidor HTTP simples (abrir os arquivos direto com `file://` também funciona, mas um servidor evita eventuais bloqueios de CORS):

```bash
python -m http.server 8792
```

Depois acesse `http://localhost:8792`. Há uma configuração pronta em [.claude/launch.json](.claude/launch.json) para quem usa o Claude Code.

## Design system

Todo o visual compartilhado vive em [shared/styles.css](shared/styles.css): cores, tipografia, espaçamento, raio de borda, sombra e os componentes base (`.btn`, `.btn-secondary`, `.btn-ghost`, `.card`, `.page-shell`).

Convenções para adicionar um novo jogo/tela:

1. Importe `shared/styles.css` **antes** do CSS específico do jogo.
2. Use as variáveis do design system (`var(--color-...)`, `var(--space-...)` etc.) em vez de valores soltos.
3. Não renomeie tokens existentes — os jogos atuais dependem desses nomes. Prefira adicionar novos tokens.
4. Prefixe as classes específicas do seu jogo (ex.: `jk-` no Jokenpô) para não colidir com o CSS de outro jogo.
5. Todo jogo deve ter um link `← Voltar ao hub` apontando para `../../index.html`.

## Persistência

Ainda não há sistema de salvar/carregar estado entre sessões — planejado como responsabilidade separada (ver memória do projeto).
