[README](../../../README.md) | Português | [English](../en/usage.md)

# Uso

## Telas

- **Boas-vindas** — primeira execução. Pede a pasta do cofre e explica o que ele é.
- **Início** — os últimos 5 filmes assistidos e os últimos 5 livros lidos.
- **Filmes** e **Livros** — grades de capas, mais recentes primeiro, com campo de busca.
- **Detalhe** — todos os metadados de um item, a nota e as ações `Voltar`, `Editar` e `Excluir`.
  As datas (`Assistido em`, `Início da leitura`, `Fim da leitura`) são as últimas linhas de
  metadados e a linha da nota mostra apenas a nota. Campos vazios são omitidos; excluir pede
  confirmação.
- **Estatísticas** — duas seções independentes, **FILMES** e **LIVROS**, com um único filtro de ano.
  Cada uma tem seus próprios cartões e gráfico de barras mensal. Cofre vazio (ou seção vazia) mostra
  estado vazio explícito.
- **Formulário** — modal usado tanto para cadastrar quanto para editar, com sugestões de valores já
  usados. Filmes escolhem o gênero numa lista fixa (ou `Outro` com texto livre) e aceitam várias
  direções.

Os textos da interface são em pt-BR. Rotas e identificadores continuam em inglês (`/home`, `/films`,
`/books`, `/statistics`).

## Dados

- Banco: `<cofre>/consumed.db` (SQLite, WAL).
- Configurações: a tabela `setting` guarda os caminhos relativos `profile_banner_image` e
  `profile_avatar_image`.
- Formatos de imagem aceitos na importação: `png`, `jpg`, `jpeg`, `webp` e `gif`, com limite de
  10 MB por arquivo.
- Backup: copiar a pasta do cofre. O app nunca grava fora da pasta escolhida.

### A tabela `item`

Uma tabela guarda os dois tipos, com as colunas específicas de cada um anuláveis, para listar e
agregar numa consulta só.

| Coluna | Regra |
| --- | --- |
| `id` | UUID, chave primária |
| `type` | `filme` ou `livro` |
| `title` | obrigatório, não vazio |
| `year` | inteiro opcional, nunca zero; negativo significa a.C. (`-44` = 44 a.C.) |
| `rating` | inteiro opcional de 0 a 10 |
| `consumed_on` | data ISO, obrigatória; no livro é derivada de `finished_on`, depois `started_on`, depois hoje |
| `notes`, `language` | texto opcional |
| `image_path` | relativo à pasta do cofre |
| `author`, `director`, `screenplay_by`, `produced_by`, `distributed_by` | lista de nomes em JSON, opcional |
| `genre` | texto opcional; só filme, um valor da lista curada ou um valor livre de `Outro` |
| `publisher`, `isbn` | texto opcional |
| `pages`, `runtime_min` | inteiro positivo opcional |
| `reading_status` | só livro: `nao_lido`, `lendo` ou `lido`, padrão `lido` |
| `started_on`, `finished_on` | datas ISO opcionais |
| `created_at`, `updated_at` | timestamp ISO, gerado pelo app |

Um `director` legado em texto puro é lido como lista de um item; o app nunca reescreve valores
existentes por conta própria. Apenas livros com `reading_status = lido` aparecem na Home e nas
Estatísticas. A capa do livro fica em grayscale quando `nao_lido`, com saturação reduzida quando
`lendo` e colorida quando `lido`.

## Imagens no cofre

Capas, banner e foto de perfil ficam em `<cofre>/imagens/` como `imagens/<uuid>.webp`. Toda imagem
importada passa pelo mesmo pipeline antes de ser gravada:

- Redimensionada para caber na caixa do seu tipo, sem recorte e sem ampliação; a proporção é
  preservada e uma imagem menor que a caixa mantém as dimensões originais.
- Gravada em WebP com qualidade 80. O arquivo original do usuário não é alterado.
- Orientação EXIF aplicada; os demais metadados, incluindo GPS, são descartados.
- GIF é aceito e guardado como imagem estática (primeiro quadro).

| Tipo | Caixa máxima (2× o tamanho exibido) |
| --- | --- |
| Capa de item | 700 × 1036 px |
| Banner | 2280 × 500 px |
| Foto de perfil | 240 × 240 px |

O cofre é copiado para backup, então guardar um pôster 4K para exibir 350×518 encarece o backup e o
disco. Imagens já gravadas no cofre antes deste pipeline não são reprocessadas: continuam sendo
servidas como estão.

As capas são servidas pelo protocolo `media://vault/<arquivo>`, nunca por `file://`. Caminhos fora de
`<cofre>/imagens/` são recusados.

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Angular + Electron em modo desenvolvimento |
| `npm run build` | Compila contrato, renderer e processo main |
| `npm test` | Testes dos três workspaces (Vitest), com cobertura |
| `npm run test:coverage` | Alias de `npm test` |
| `npm run lint` | ESLint (TypeScript + templates Angular) |
| `npm run format` | Prettier em todo o repositório |
| `npm run format:check` | Verifica a formatação sem alterar |
| `npm run typecheck` | Checagem de tipos do contrato e do processo main |
| `npm run e2e` | Build completo + Playwright contra o Electron |
| `npm run package` | Gera o AppImage em `release/` |
| `npm run make` | Alias de `npm run package` |

## Testes

```bash
npm test          # unitários e de componente
npm run e2e       # ponta a ponta com Electron
```

A cobertura é barrada em 80% para statements, branches, functions e lines nos três workspaces; a
suíte falha abaixo disso.

## Licença

Este projeto é licenciado sob a GNU Affero General Public License v3.0 ou posterior. Veja
[LICENSE](../../../LICENSE).
