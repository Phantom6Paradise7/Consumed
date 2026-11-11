# Consumed — Especificação

**Status:** approved — aprovado pelo usuário em 2026-11-10; revisão da Rodada 13 aprovada em 2026-11-11
**Última atualização:** 2026-11-11

## 1. Problema

Quem consome muitos filmes e livros não tem um lugar único para registrar o que já consumiu. O histórico fica espalhado entre planilhas, memória e aplicativos separados por tipo de mídia. A consequência é perder o histórico, repetir títulos e não conseguir responder perguntas simples como "o que eu consumi neste mês?".

## 2. Usuários e casos de uso

- **Usuário principal:** o autor do projeto, sozinho, no PC, pelo navegador.
- **Uso futuro previsto:** o mesmo usuário, por um app (adiado, fora do MVP).

Casos de uso do MVP:
1. Registrar um filme ou livro que acabei de consumir.
2. Consultar o histórico do que já consumi.
3. Encontrar um item por título, autor, editora ou direção.
4. Ver estatísticas do que consumi por período.

## 3. Objetivos

- **G1:** em até 5 minutos de uso, registrar um item e responder "o que eu consumi neste mês?" sem planilha.
- **G2:** ter uma base de dados única que sirva à web agora e ao app no futuro, sem migração destrutiva.
- **G3:** subir a aplicação no PC com um único comando, via Docker.

## 4. Não-goals (fora de escopo)

- App mobile nativo no MVP — apenas o app desktop.
- Multiusuário, compartilhamento ou recursos sociais.
- **Sincronização entre dispositivos.** Como o cofre é compartilhado é responsabilidade do usuário; o app apenas lê e escreve uma pasta local.
- Integrações externas (importar de Goodreads/Letterboxd, scrapers, APIs de terceiros).
- Monetização, cobrança ou planos.
- IA, recomendações automáticas ou enriquecimento automático de metadados.

## 5. Escopo

### MVP

- Registro de **filmes** e **livros** consumidos, com nota e comentário.
- Metadados por tipo — livro: autor, editora, páginas, idioma, ISBN; filme: direção, duração, roteiro, produção, distribuição, idioma.
- **Home:** últimos 5 filmes assistidos e últimos 5 livros lidos.
- **Filmes** e **Livros:** grade de capas com busca.
- **Detalhe:** telas de filme selecionado e livro selecionado, com todos os metadados.
- **Statistics:** itens por mês, páginas por mês, nota média, editora mais lida e um gráfico.
- **Banner e foto de perfil** opcionais, escolhidos por seletor de arquivo, copiados para dentro do cofre e exibidos no cabeçalho de todas as telas.
- Persistência local em SQLite, numa pasta escolhida pelo usuário.
- Interface inteiramente em pt-BR, incluindo a navegação.

### Depois (não no MVP)

- App mobile.
- Outros tipos de mídia (séries, jogos, quadrinhos).
- Importação de dados externos.
- Metas de leitura e comparações entre anos.
- Sincronização entre dispositivos (responsabilidade do usuário).

### Modelo de dados (v1)

Uma única tabela `item`, com colunas específicas de cada tipo anuláveis — permite listar e agregar os dois tipos numa consulta só.

| Coluna | Tipo | Regra |
| --- | --- | --- |
| `id` | TEXT | UUID, chave primária |
| `type` | TEXT | `filme` \| `livro` |
| `title` | TEXT | obrigatório, não vazio |
| `year` | INTEGER | opcional; inteiro diferente de zero, negativo = a.C. (`-44` = 44 a.C.) |
| `rating` | INTEGER | 0–10, opcional |
| `consumed_on` | TEXT | data ISO (`YYYY-MM-DD`), NOT NULL; opcional na entrada de livro, derivada de `finished_on` → `started_on` → hoje |
| `notes` | TEXT | opcional |
| `language` | TEXT | opcional |
| `image_path` | TEXT | relativo à pasta do cofre |
| `author` | TEXT (JSON) | livro, opcional; lista de nomes (`string[]`) |
| `publisher` | TEXT | livro, opcional |
| `pages` | INTEGER | livro, opcional |
| `isbn` | TEXT | livro, opcional |
| `reading_status` | TEXT | livro: `nao_lido` \| `lendo` \| `lido`, default `lido` |
| `director` | TEXT | filme, opcional |
| `runtime_min` | INTEGER | filme, opcional |
| `screenplay_by` | TEXT (JSON) | filme, opcional; lista de nomes (`string[]`) |
| `produced_by` | TEXT (JSON) | filme, opcional; lista de nomes (`string[]`) |
| `distributed_by` | TEXT (JSON) | filme, opcional; lista de nomes (`string[]`) |
| `started_on` | TEXT | opcional (leitura) |
| `finished_on` | TEXT | opcional (leitura) |
| `created_at` / `updated_at` | TEXT | ISO timestamp, gerados pelo app |

Imagens ficam em `<cofre>/imagens/`. O banco fica em `<cofre>/consumed.db`.

### Configurações (schema v2)

| Tabela | Colunas | Regra |
| --- | --- | --- |
| `setting` | `key` TEXT, `value` TEXT | chave primária `key`; valores relativos ao cofre |

Chaves usadas no MVP: `profile_banner_image` e `profile_avatar_image`, com o caminho relativo
`imagens/<uuid>.webp`. As imagens em si ficam em `<cofre>/imagens/` e são servidas por
`media://vault/<arquivo>`, como as capas. A tabela é criada pela migração 2 (D48).

### Imagens no cofre (schema v2)

Toda imagem importada — capa de item, banner ou foto de perfil — passa pelo mesmo pipeline antes de
ser gravada (D51–D53):

| Tipo | Caixa máxima (2× o tamanho exibido) | Gravação |
| --- | --- | --- |
| Capa de item | 700 × 1036 px | `imagens/<uuid>.webp` |
| Banner | 2280 × 500 px | `imagens/<uuid>.webp` |
| Foto de perfil | 240 × 240 px | `imagens/<uuid>.webp` |

Regras do pipeline: **caber dentro** da caixa sem ampliar, **preservar a proporção** e **não
recortar**; orientação EXIF aplicada, demais metadados descartados; saída sempre WebP (qualidade
80); GIF guarda apenas o primeiro quadro. O limite de 10 MB e os formatos de entrada continuam
valendo como guarda. Imagens gravadas antes da Rodada 14 não são reescritas (D55).

## 6. Requisitos funcionais

| ID | Requisito | Prioridade |
| --- | --- | --- |
| R1 | Cadastrar filme ou livro consumido: título, tipo, data de consumo (livro: derivada de início/fim) e nota de 0 a 10 | must |
| R2 | Registrar metadados opcionais por tipo — ano (inclusive a.C., como inteiro negativo), livro: autores (lista), editora, páginas, idioma, ISBN e estado de leitura; filme: direção, duração, roteiro/produção/distribuição (listas) e idioma. Campos de nomes sugerem valores já usados | must |
| R3 | Anexar pôster/capa, com o arquivo copiado para dentro do cofre | must |
| R4 | Home com os últimos 5 filmes e os últimos 5 livros lidos (estado `lido`) | must |
| R5 | Grades de filmes e de livros, mais recentes primeiro | must |
| R6 | Busca por título, autor, editora ou direção, insensível a acento e caixa, com resultado instantâneo | must |
| R7 | Tela de detalhe para filme e para livro | must |
| R8 | Editar e excluir um item | must |
| R9 | Estatísticas: itens por mês, páginas por mês, nota média e editora mais lida, com gráfico, contando apenas consumidos (todos os filmes e livros `lido`) | must |
| R10 | Escolher a pasta do cofre na primeira execução e lembrar da escolha | must |
| R11 | Registrar início e fim de leitura (opcionais), para permitir páginas por período | should |
| R12 | Todos os textos visíveis da interface em pt-BR, incluindo a navbar (`INÍCIO`, `FILMES`, `LIVROS`, `ESTATÍSTICAS`); rotas e identificadores permanecem em inglês | must |
| R13 | No detalhe, a linha de ações (`Voltar`, `Editar`, `Excluir`) fica abaixo do bloco de observações, não entre os metadados | must |
| R14 | Banner e foto de perfil opcionais: escolher por seletor, copiar para o cofre, exibir no cabeçalho, trocar e remover | must |
| R15 | README em pt-BR (`README.md`) e em inglês (`README.en.md`), com links cruzados e conteúdo equivalente | must |
| R16 | Toda imagem importada (capa, banner e foto de perfil) é redimensionada para a caixa do seu tipo, sem recorte nem ampliação, e gravada em WebP, para o cofre não crescer com imagens maiores que a exibição | must |

*Métricas exatas de R9 foram fechadas na Rodada 7 (D27). R11 existe para não bloquear a decisão adiada sobre rateio de páginas. R12–R15 entraram na Rodada 13. R16 entrou na Rodada 14 e vale para as três imagens, inclusive capas.*

## 7. Requisitos não-funcionais

- **Execução local:** o produto é um executável desktop. Não há servidor nem container.
- **Rede:** nenhum serviço escuta em porta; nenhum acesso remoto. Sincronização entre dispositivos está fora do escopo.
- **Armazenamento:** banco SQLite numa pasta do usuário ("cofre"), com as imagens anexadas dentro dessa mesma pasta.
- **Durabilidade:** o cofre é copiável — backup é copiar a pasta. O app nunca grava fora da pasta escolhida.
- **Autenticação:** não se aplica; não há servidor.
- **Privacidade:** nenhuma telemetria, analytics ou chamada a serviço de terceiro. Logs não registram conteúdo dos itens.
- **Idioma:** interface em pt-BR, incluindo rótulos de navegação e mensagens de erro; nenhuma string visível em inglês. Datas em `dd/mm/aaaa`; identificadores e commits em inglês.
- **Acessibilidade:** navegação por teclado e rótulos em formulários (exigido por `.ia-instructions` para UI nova). Banner e foto de perfil são controles focáveis, com `aria-label` em pt-BR e ação de remover acessível por teclado.
- **Imagens de perfil:** mesmos formatos da capa (`png`, `jpg`, `jpeg`, `webp`, `gif`) e limite de 10 MB por arquivo; cópia para o cofre, exibição com `object-fit: cover` e sem ferramenta de recorte.
- **Peso das imagens:** nenhuma imagem maior que a exibição entra no cofre. Capa, banner e foto são redimensionados para 2× do tamanho exibido e gravados em WebP, preservando a proporção; metadados são descartados, exceto quando usados para orientar a imagem. Referência de ordem de grandeza: um item com capa fica na casa das centenas de KB, não dos MB.
- **Testes:** Vitest para unidade/componente e Playwright (Electron) para E2E; cobertura de linha e branch ≥80% em código novo.
- **Qualidade:** ESLint (Angular) + Prettier sem erros; build reprodutível.
- **CI:** GitHub Actions verde em PR (`georgejrdev/Consumed`).
- **Distribuição:** AppImage no Linux.
- **Desempenho:** Home e listas abrem em menos de 1 s com 5.000 itens no banco.

## 8. Critérios de aceite

Cada critério é verificável por um teste automatizado, um comando ou uma observação concreta.

**Primeira execução e cofre**
- [ ] **AC-1:** Em instalação limpa, o app abre na seleção de pasta; escolher uma pasta cria `consumed.db` nela.
- [ ] **AC-2:** A pasta escolhida persiste entre reinícios — reabrir o app não pede a pasta de novo.
- [ ] **AC-3:** O app nunca grava fora da pasta do cofre (verificável por teste de integração que observa o caminho resolvido).
- [ ] **AC-4:** Se a pasta estiver somente leitura, o app mostra erro claro e não apaga nem trunca dados.

**Cadastro e edição**
- [ ] **AC-5:** Cadastrar um livro com título, data e nota grava exatamente 1 registro e o item aparece na Home.
- [ ] **AC-6:** Nota fora de 0–10 (11, −1, 4.5) é rejeitada com mensagem e nada é gravado.
- [ ] **AC-7:** Título vazio ou só com espaços é rejeitado com mensagem e nada é gravado.
- [ ] **AC-8:** Anexar imagem copia o arquivo para dentro do cofre; apagar o arquivo original não impede a exibição no app.
- [ ] **AC-9:** Editar o título reflete na Home, na grade e no detalhe.
- [ ] **AC-10:** Excluir um item pede confirmação, remove do banco e desaparece de todas as telas.
- [ ] **AC-11:** O detalhe exibe os metadados preenchidos e omite os vazios (sem "null", sem rótulo órfão).

**Listas e busca**
- [ ] **AC-12:** A Home mostra no máximo 5 filmes e 5 livros, ordenados por data decrescente.
- [ ] **AC-13:** Films lista todos os filmes e Books todos os livros, mais recentes primeiro, sem misturar tipos.
- [ ] **AC-14:** Buscar "ilha" encontra "A Ilha Misteriosa"; buscar "ILHA" encontra o mesmo item.
- [ ] **AC-15:** Buscar por autor, editora ou direção encontra o item por esses campos.
- [ ] **AC-16:** Busca sem resultado mostra estado vazio explícito, não tela em branco.

**Estatísticas**
- [ ] **AC-17:** "Itens por mês" é igual à contagem de registros agrupados pela data de consumo.
- [ ] **AC-18:** "Páginas por mês" soma `pages` dos livros cuja data de consumo cai no mês.
- [ ] **AC-19:** "Nota média" é a média aritmética das notas não nulas, exibida com 1 casa decimal.
- [ ] **AC-20:** "Editora mais lida" é a editora com maior contagem; empate resolve em ordem alfabética (determinístico).
- [ ] **AC-21:** Sem dados, a tela mostra estado vazio e não lança erro.

**Qualidade e entrega**
- [ ] **AC-22:** `npm test` executa a suíte Vitest e passa 100%.
- [ ] **AC-23:** A cobertura de linha e branch do código novo é ≥80%, e o build falha abaixo disso.
- [ ] **AC-24:** `npm run e2e` executa o Playwright contra o Electron e passa.
- [ ] **AC-25:** `npm run lint` termina sem erros e sem warnings.
- [ ] **AC-26:** `npm run build` gera o app e `npm run make` (alias de `npm run package`) gera o AppImage no Linux.
- [ ] **AC-27:** O workflow do GitHub Actions roda lint, testes, build e E2E e fica verde em PR.
- [ ] **AC-28:** Com 5.000 itens no banco, a Home carrega em menos de 1 s na máquina de referência.

**Livros, nomes e capas (revisão 2026-11-10)**
- [ ] **AC-29:** Um livro cadastrado sem data de consumo recebe `consumed_on` igual a `finished_on`, senão `started_on`, senão a data atual; editá-lo sem datas preserva a data já gravada; o detalhe mostra apenas "Início da leitura" e "Fim da leitura".
- [ ] **AC-30:** `author`, `screenplay_by`, `produced_by` e `distributed_by` aceitam vários nomes, exibidos como chips, e sugerem valores já usados filtrados pelo tipo; `publisher`, `director` e `language` aceitam um valor com sugestões.
- [ ] **AC-31:** O livro tem estado `nao_lido`, `lendo` ou `lido`; a capa fica em grayscale, com saturação reduzida ou colorida, respectivamente, no card e no detalhe; apenas `lido` aparece na Home e nas Estatísticas.
- [ ] **AC-32:** A capa é servida por `media://vault/<arquivo>` e carrega no app empacotado; caminhos fora de `<cofre>/imagens/` retornam 403/404.
- [ ] **AC-33:** As observações aparecem num bloco único de largura total, abaixo da linha com capa e informações do detalhe.
- [ ] **AC-34:** Se o cofre salvo não existir mais (pasta apagada ou sem `consumed.db`), o app não recria a pasta, mantém o `vault.json`, mostra a tela de boas-vindas com erro claro e permite escolher outra pasta.

**Revisão 2026-11-11 (versão, migrações e anos a.C.)**
- [ ] **AC-35:** O ano aceita inteiro negativo para datas a.C. (`-44` = 44 a.C.), rejeita zero, decimais e texto; o card e o detalhe exibem `N a.C.` sem sinal negativo, e o detalhe posiciona `Ano:` após `Editora:` (livro) ou `Direção:` (filme).
- [ ] **AC-36:** A nota do detalhe é colorida por faixa: 0–2 vermelho, 3–5 laranja, 6–8 amarelo com texto escuro, 9–10 verde; sem nota usa fundo neutro.
- [ ] **AC-37:** A scrollbar usa track transparente e thumb de 6px na cor `#121518`, sem alterar o layout.
- [ ] **AC-38:** Ao abrir um cofre, o app lê e grava `<cofre>/.consumed-meta.json`; se a versão anterior for menor, mostra aviso de upgrade com recomendação de backup; se for maior, mostra aviso de downgrade; o aviso é dispensável e não bloqueia o uso.
- [ ] **AC-39:** O schema usa `PRAGMA user_version` e uma lista append-only de migrações; antes de migrar, cria backup em `<cofre>/backups/` (mantendo os 3 mais recentes), roda em transação com `quick_check` e recusa abrir schema mais novo que o app.

**Revisão 2026-11-11 (Rodada 13 — idioma, ações, perfil e README)**
- [ ] **AC-40:** A navbar exibe `INÍCIO`, `FILMES`, `LIVROS` e `ESTATÍSTICAS`; as rotas continuam `/home`, `/films`, `/books` e `/statistics`, e o teste de componente e o E2E da navegação passam com os novos rótulos.
- [ ] **AC-41:** Nenhuma string visível em inglês permanece nas telas do app (Home, listas, detalhe, estatísticas, boas-vindas, modal de cadastro, confirmação de exclusão e avisos), verificável por revisão dos templates e por um E2E que percorre as telas.
- [ ] **AC-42:** No detalhe, a linha com `Voltar`, `Editar` e `Excluir` aparece depois do bloco de observações tanto no DOM quanto visualmente; sem observações, aparece depois da linha com capa e informações. Teste de componente compara a ordem dos elementos.
- [ ] **AC-43:** Clicar no banner abre o seletor de arquivo; escolher uma imagem suportada copia o arquivo para `<cofre>/imagens/`, grava a chave `profile_banner_image` e exibe a imagem imediatamente; fechar e reabrir o app mantém a imagem. Verificação: teste de componente com bridge mockada e verificação manual no app empacotado.
- [ ] **AC-44:** Clicar na foto de perfil segue o mesmo fluxo com a chave `profile_avatar_image`; a foto é exibida em círculo com `object-fit: cover`, sem distorção.
- [ ] **AC-45:** Substituir banner ou foto apaga do cofre o arquivo anterior; remover apaga o arquivo, apaga a chave e volta ao placeholder. Nenhum arquivo órfão fica em `<cofre>/imagens/`, verificável por teste sobre a pasta do cofre.
- [ ] **AC-46:** Arquivo acima de 10 MB ou fora dos formatos suportados é rejeitado com mensagem em pt-BR; nada é copiado para o cofre e nenhuma chave é gravada.
- [ ] **AC-47:** Banner, foto e ação de remover são alcançáveis e acionáveis por teclado, com `aria-label` em pt-BR (`Alterar imagem do banner`, `Alterar foto de perfil`, `Remover imagem do banner`, `Remover foto de perfil`) e foco visível.
- [ ] **AC-48:** Copiar a pasta do cofre para outra máquina mantém banner e foto (caminhos relativos ao cofre). Apagar o arquivo original escolhido no upload não afeta a exibição.
- [ ] **AC-49:** Abrir um cofre da v1 cria a tabela `setting`, faz backup prévio em `<cofre>/backups/` e grava `user_version = 2`; reabrir o mesmo cofre não repete a migração. Cofre novo já nasce na versão 2.
- [ ] **AC-50:** O repositório tem `README.md` em pt-BR e `README.en.md` em inglês, com links `Português | English` no topo dos dois e os mesmos tópicos (requisitos, instalação, desenvolvimento, scripts, estrutura, dados, testes), refletindo banner/perfil e a tabela `setting`.
- [ ] **AC-51:** `npm test`, `npm run lint`, `npm run format:check` e `npm run e2e` passam; a cobertura de linha e branch do código novo é ≥80%.

**Revisão 2026-11-11 (Rodada 14 — otimização de imagens)**
- [ ] **AC-52:** Toda imagem importada — capa de item, banner e foto de perfil — é gravada em `<cofre>/imagens/<uuid>.webp`; a extensão original não é preservada. Verificável por teste sobre a pasta do cofre, nos três tipos.
- [ ] **AC-53:** A imagem gravada cabe na caixa do seu tipo (capa 700×1036, banner 2280×500, foto 240×240) mantendo a proporção original; imagem menor que a caixa é gravada sem ampliação, com as dimensões originais. Verificável lendo as dimensões do arquivo gerado no teste.
- [ ] **AC-54:** Nenhum recorte é aplicado na importação: a proporção do arquivo gravado coincide com a do original (tolerância de 1 px), inclusive para imagens fora da proporção da caixa.
- [ ] **AC-55:** Imagem com EXIF de orientação é gravada na orientação correta e sem metadados (EXIF e GPS ausentes na saída). Verificável por teste com EXIF sintético.
- [ ] **AC-56:** GIF é aceito e gravado como WebP estático (primeiro quadro), sem animação; a interface não promete animação.
- [ ] **AC-57:** Entrada acima de 10 MB ou fora dos formatos suportados continua rejeitada com mensagem em pt-BR e nada é gravado; falha de decodificação ou de escrita durante a conversão também não deixa arquivo em `<cofre>/imagens/` nem chave em `setting`.
- [ ] **AC-58:** `media://vault/<uuid>.webp` responde com `content-type: image/webp` e banner, foto e capas aparecem no app empacotado.
- [ ] **AC-59:** `npm run package` gera o AppImage com a dependência de imagem empacotada e o app instalado abre e exibe imagens (binário nativo fora do `asar`).
- [ ] **AC-60:** Cofre existente com imagens antigas (`png`/`jpg`) continua funcionando: os caminhos já gravados são servidos e exibidos, e nada é reescrito na abertura do cofre.

## 9. Restrições

> **Arquitetura decidida na Rodada 4 (D19):** app desktop nativo com cofre de arquivos. As restrições de stack da hipótese "servidor local em Docker" (Spring, Postgres, Maven, Flyway, Docker, nginx, OpenAPI) foram **descartadas**. Angular sobrevive como frontend.

- **Arquitetura (D19):** app desktop nativo. Sem servidor, sem Docker, sem autenticação.
- **Armazenamento (D23):** banco SQLite local (`consumed.db`) numa pasta do usuário — o "cofre", que ele pode mover, copiar ou versionar.
- **Shell (D24):** Electron 45.2.3, com Angular 22 no renderer.
- **Sync:** **fora do escopo.** O app não sincroniza; compartilhar a pasta é responsabilidade do usuário.
- **Distribuição:** instalador desktop; no Windows, assinatura recomendada (Smart App Control bloqueia app não assinado).
- **Monorepo:** mantido — shell nativo + app compartilhado, se houver mais de um alvo.
- **Versões pinadas até aqui (nov/2026):** Node 24 LTS (Angular 22 exige `^22.22.3 || ^24.15.0 || >=26`), TypeScript 6.0.x (Angular 22 exige `>=6.0 <6.1` — **TS 7 é incompatível**), Angular 22.2.5, Electron 45.2.3, Vitest 5.1.0, Playwright 1.65.0, SQLite (`better-sqlite3` 13.0.3 ou `node:sqlite`).
- **Uso pessoal de um único usuário**, sem prazo externo declarado.
- **Custo zero**: nada de nuvem, hospedagem paga ou serviço de terceiro. Tudo roda na máquina do usuário.
- **Sem exposição de rede:** nenhum serviço escuta em porta; não há acesso remoto.
- **Sem autenticação:** não há servidor a proteger; o cofre é protegido pelo sistema de arquivos do usuário.
- **Idioma da UI (D46):** todos os textos visíveis em pt-BR, com maiúsculas onde o design exige; rotas, tabelas, colunas e identificadores permanecem em inglês.
- **Imagens de perfil (D48, D49):** cópia para `<cofre>/imagens/` com caminho relativo na tabela `setting`; formatos de entrada `png`, `jpg`, `jpeg`, `webp` e `gif`; limite de 10 MB; sem recorte.
- **Peso das imagens (D51–D53):** capa 700×1036, banner 2280×500 e foto 240×240 como caixa máxima, sem ampliar nem recortar; gravação sempre em WebP, orientação EXIF aplicada e metadados descartados.
- **Dependência de imagem (D54):** `sharp` 0.35.5 pinado como dependência de runtime do desktop, com binário nativo fora do `asar` (junto do `better-sqlite3`); a geração do AppImage precisa continuar funcionando. Nenhuma outra dependência de imagem entra sem nova decisão.
- **Documentação (D50):** `README.md` em pt-BR é a entrada; `README.en.md` é a versão em inglês; ambos precisam ser atualizados juntos.
- **Instruções do repositório** em `.ia-instructions/`, que valem como restrição de processo:
  - Conventional Commits em inglês, um commit por mudança lógica.
  - Branch por tipo a partir de `main`, merge `--no-ff` preservando commits.
  - Cobertura tripla de testes (feliz / borda / falha) e ≥80% de linha e branch em código novo.
  - Suíte executada localmente antes e depois da mudança; proibido alterar teste legado para passar.

## 10. Decisões

| # | Decisão | Racional |
| --- | --- | --- |
| D1 | Produto é registro de mídia consumida; mídias iniciais: filmes e livros | Leitura direta do nome, MVP pequeno, valor imediato |
| D2 | Profundidade de MVP, 3–4 rodadas de spec | Repositório vazio; evita over-engineering e ainda cobre as portas sem volta |
| D3 | Usuário único, PC, navegador | Elimina multi-tenancy e auth complexa do MVP |
| D4 | Monorepo com web agora e app futuro | Decisão explícita do usuário; exige backend desacoplado do renderizador |
| D5 | Não-objetivos: app, multiusuário, integrações, monetização, IA | Cada um é porta sem volta e não bloqueia o marco de sucesso |
| D6 | Custo zero, solo, sem prazo externo | MVP pessoal não justifica ops nem custo recorrente |
| D7 | Só `localhost`, sem autenticação no MVP | Um usuário, uma máquina; gatilho de auth ao expor fora de localhost |
| D8 | Sem telemetria, analytics ou terceiros; logs sem conteúdo | Nenhum dado sai da máquina; LGPD por ausência de terceiro |
| D9 | Exportar/importar JSON pela interface no MVP | É a única perda irreversível; manual é mais barato que automação |
| D10 | UI pt-BR, código e commits em inglês, datas `dd/mm/aaaa` | i18n no MVP é custo sem usuário |
| D11 | Backend em Java + Spring; frontend em Angular | Decisão do usuário |
| D12 | Persistência via Spring Data JPA (Hibernate) | "ORM do Spring", escolhido pelo usuário |
| D13 | Monorepo com dois ecossistemas de build (Maven + npm) | Consequência de D11 |
| D14 | Postgres em container + JPA + Flyway | JPA é de primeira classe sobre Postgres; SQLite exigiria dialeto comunitário |
| D15 | Contrato OpenAPI gerado (`springdoc`) + tipos TS gerados | Fonte única entre Java e TypeScript |
| D16 | Maven como build do backend | Convenção em Spring; pouca cerimônia |
| D17 | `apps/api`, `apps/web`, `contracts/`, Makefile e compose na raiz | Builds nativos, sem orquestrador |
| D18 | Dois containers: nginx + Spring com proxy `/api` | Escolha do usuário; mesma origem, sem CORS |
| D19 | App desktop nativo + cofre de arquivos (modelo Obsidian); sync fora do escopo | Único modelo coerente com "cofre de arquivos"; compartilhar é problema do usuário |
| D20 | Estatísticas são requisito central | Justifica o app; Obsidian descartado pelo usuário |
| D21 | Metadados opcionais por tipo no mesmo arquivo | Validação forte nos campos que alimentam estatística |
| D22 | Sincronização fora do escopo | Decisão explícita do usuário |
| D23 | Banco SQLite local, não arquivos por item | A comparação com Obsidian era sobre o formato do cofre, não sobre Markdown; sync fora de escopo remove a razão para arquivos |
| D24 | Shell Electron com Angular no renderer | Uma linguagem só, I/O via Node, E2E com Playwright, webview consistente |
| D25 | Nota inteira de 0 a 10 | O design do Figma já usa essa escala |
| D26 | Imagens copiadas para dentro do cofre | Mantém o cofre autossuficiente; URL apodrece |
| D27 | Estatísticas: itens/mês, páginas/mês, nota média, editora mais lida + gráfico | Derivam de campos já modelados |
| D28 | Banco em pasta escolhida pelo usuário (`consumed.db`) | Preserva o conceito de cofre; backup trivial |
| D29 | Busca por título, autor, editora ou direção, sem acento/caixa | Cobre a maioria dos casos sem indexação extra |
| D30 | Cadastro e edição em diálogo modal | Mantém o contexto da grade; comporta os campos em duas colunas |
| D31 | Vitest + Playwright (Electron) + gate de 80% | Exigência de `.ia-instructions`; cobre a fronteira IPC/SQLite |
| D32 | ESLint (Angular) + Prettier | Único que analisa templates Angular, onde está a maior parte do código |
| D33 | `electron-builder` | Menos configuração para dois alvos |
| D34 | GitHub Actions (`georgejrdev/Consumed`) | Remote confirmado no repositório |
| D35 | Linux apenas (AppImage + deb) | Sistema do usuário único; Windows quando houver motivo |
| D42 | Ano aceita a.C. como inteiro negativo (`-44` = 44 a.C.); zero é inválido | Existem livros publicados antes de Cristo; inteiro negativo preserva ordenação e evita um campo extra |
| D43 | Nota colorida por faixa no detalhe | Leitura rápida da qualidade: 0–2 vermelho, 3–5 laranja, 6–8 amarelo, 9–10 verde; sem nota fica neutro |
| D44 | Versão do app registrada em `<cofre>/.consumed-meta.json` | Detecta upgrade/downgrade e recomenda backup antes de abrir um cofre usado por outra versão |
| D45 | Migrações com `PRAGMA user_version`, backup automático e bloqueio de schema futuro | Evolução segura do SQLite sem perder dados; mantém os 3 backups mais recentes |
| D46 | Navbar e todos os textos visíveis em pt-BR (`INÍCIO`, `FILMES`, `LIVROS`, `ESTATÍSTICAS`), mantendo maiúsculas e rotas em inglês | Coerência com o idioma do produto (D10); a navegação era o último resíduo em inglês |
| D47 | Ações do detalhe (`Voltar`, `Editar`, `Excluir`) abaixo do bloco de observações, inclusive `Voltar` | A leitura termina no texto; ações não interrompem os metadados e a tela tem uma única linha de ação previsível |
| D48 | Banner e foto de perfil no cofre (`<cofre>/imagens/`) com caminhos na tabela `setting` (migração 2) | Cofre autossuficiente e backup por cópia; reaproveita o protocolo `media://vault/` e o confinamento de caminho (D40); alternativas de nomes fixos ou `userData` foram descartadas por rigidez e perda no backup |
| D49 | Clique na área abre o seletor; remover na sobreposição por hover/foco; mesmos formatos da capa e limite de 10 MB; sem recorte | Menos ruído visual que botões fixos, acessível por teclado; o limite evita inflar o cofre e o backup |
| D50 | `README.md` em pt-BR como entrada e `README.en.md` em inglês, com links cruzados | Produto e usuário são pt-BR; o inglês atende quem chega pelo GitHub sem rebaixar a versão principal |
| D51 | A otimização de imagens vale para perfil **e** capas de item, com um pipeline único | Capas são o maior ofensor (pôster 4K guardado inteiro para exibir 350×518); os dois pontos de importação já são únicos, então o alcance extra custa pouco |
| D52 | Redimensionar para caber em caixa máxima de 2× o tamanho exibido (capa 700×1036, banner 2280×500, foto 240×240), sem ampliar, sem recortar e preservando a proporção | 2× mantém nitidez em tela retina; "caber dentro" evita recorte automático, coerente com D49; tamanhos derivam da UI já aprovada |
| D53 | Saída sempre WebP (qualidade 80), orientação EXIF aplicada e demais metadados descartados; GIF vira primeiro quadro | WebP reduz de 30% a 50% sobre JPEG/PNG no mesmo tamanho; descartar metadados encolhe o arquivo e evita levar GPS para dentro do cofre. Perder animação é aceitável para capa/perfil |
| D54 | `sharp` 0.35.5 como dependência de runtime do desktop, com binário nativo fora do `asar` | N-API é estável entre versões do Electron, há binário pré-compilado para linux-x64/arm64 e o decode cobre os cinco formatos aceitos. Alternativas descartadas: `jimp` 1.x não escreve WebP; canvas em janela oculta funciona sem dependência, mas adiciona janela, IPC extra e código próprio; `@napi-rs/image` é menos maduro em GIF e EXIF |
| D55 | Imagens já gravadas no cofre não são migradas nesta rodada | Reencodar na abertura é operação destrutiva sobre dados do usuário, com ganho apenas retroativo; novas importações já nascem otimizadas e a reotimização pode virar comando explícito depois |

**D12 a D18 foram substituídas por D19** (ver Kickoff, Rodada 4). Elas descrevem a hipótese "servidor local em Docker", incompatível com sincronização por arquivo. D11 (Angular) sobrevive parcialmente: Angular permanece como frontend.

## 11. Riscos

| Risco | Impacto | Mitigação |
| --- | --- | --- |
| Monorepo cedo demais gera tooling e cerimônia sem código | Médio | Workspace mínimo, sem pacote compartilhado até existir consumidor real |
| Backend acoplado ao framework web bloquear o app futuro | Alto | Contrato HTTP explícito, independente do renderizador |
| Escopo crescer para "todas as mídias" antes do MVP fechar | Médio | Modelo de dados com tipo extensível, UI limitada a filme/livro |
| Uso pessoal virar multiusuário sem decisão | Médio | Gatilho declarado em D7: exposição fora de localhost exige auth antes do acesso |
| Conflito causado por ferramenta externa de compartilhamento | Médio | Fora do escopo do app; o usuário copia/move o arquivo do banco por conta própria |
| App mobile futuro precisa ser um segundo cliente do mesmo formato | Médio | Modelo de dados e contrato explícitos desde a v1; nenhuma lógica de sync no app |
| Estatísticas definidas só depois de a UI existir | Médio | Fechar métricas na Rodada 7, antes do código |
| Driver SQLite nativo exige rebuild por versão do Electron | Baixo | Avaliar `node:sqlite` embutido vs `better-sqlite3` + `electron-rebuild` |
| Smart App Control no Windows 11 bloqueia app não assinado | Médio | Assinar o instalador ou documentar o passo manual de liberação |
| Entrada de dados mais lenta que no Obsidian pronto | Médio | Medir contra o marco de sucesso (5 min para registrar e consultar) |
| Capa, banner ou foto grande infla o cofre e o backup | Baixo | Redimensionar para 2× do tamanho exibido e gravar em WebP (D52/D53); limite de 10 MB como guarda de entrada |
| Dependência nativa (`sharp`) quebrar empacotamento ou ABI do Electron | Médio | N-API com binário pré-compilado; `asarUnpack` junto do `better-sqlite3`; AC-59 exige `npm run package` validado |
| Conversão falhar em imagem corrompida ou formato renomeado | Médio | Converter antes de gravar: erro em pt-BR, nada em `<cofre>/imagens/` e nenhuma chave em `setting` (AC-57) |
| Imagens antigas do cofre continuarem grandes | Baixo | Aceito em D55; reotimização retroativa fica como pergunta aberta |
| Arquivos órfãos ao trocar ou remover imagens de perfil | Médio | Apagar o arquivo anterior ao substituir/remover, com teste sobre a pasta do cofre |
| Troca dos rótulos da navbar quebrar testes existentes | Baixo | Atualização intencional documentada; E2E cobre a navegação em pt-BR |
| Banner e foto deixam de ser decorativos e criam controles com pouco contraste | Baixo | `aria-label` em pt-BR, foco visível e revisão visual dos controles |
| Migração 2 falhar em cofre antigo | Médio | Lista append-only, backup automático antes da migração e `quick_check`, com teste de upgrade |

## 12. Perguntas abertas

- [ ] Formato do arquivo por item: **resolvido** — banco SQLite local (D23)
- [ ] Shell nativo: **resolvido** — Electron 45.2.3 (D24)
- [ ] Painel lateral da Home: deixado em branco pelo usuário, sem decisão — o MVP não reserva espaço nem inventa conteúdo
- [ ] Driver SQLite: `better-sqlite3` + rebuild vs `node:sqlite` — antes do código
- [ ] Medição de "páginas por período": hoje AC-18 usa a data de consumo; rateio por intervalo fica para depois
- [ ] Reconsumo: um registro por evento vs por obra — adiada
- [ ] Caminho para o app mobile futuro — depois do MVP
- [ ] Recorte/reenquadramento manual de banner e foto — **adiado**; o MVP usa `object-fit: cover`
- [ ] Reotimizar retroativamente as imagens já gravadas no cofre (comando explícito com backup) — adiado em D55
- [ ] Múltiplos perfis ou usuários — fora de escopo (D3)

## 13. Change log

| Data | Mudança | Motivo |
| --- | --- | --- |
| 2026-11-10 | Criação inicial a partir da Rodada 0 | Enquadramento do produto e não-objetivos |
| 2026-11-10 | Rodada 1: custo, rede/auth, privacidade, backup, idioma | Restrições fechadas; offline adiado por dependência de infraestrutura |
| 2026-11-10 | Rodada 2: stack Java/Spring + Angular, Postgres, OpenAPI, Maven, dois containers | Decisão do usuário; substitui a recomendação TypeScript e a resposta SQLite |
| 2026-11-10 | Rodada 4: pivot para app nativo + cofre de arquivos; D12–D18 descartadas | Requisito de sincronização por arquivo (Syncthing) é incompatível com servidor e banco |
| 2026-11-10 | Rodada 5: estatísticas centrais (D20), campos por tipo (D21), sync fora do escopo (D22) | Decisão do usuário; sync deixa de ser responsabilidade do app |
| 2026-11-10 | Rodada 6: banco SQLite local (D23), Electron (D24), telas do Figma | Correção do usuário: Obsidian era referência de cofre, não de formato; UI definida em arquivo Figma |
| 2026-11-10 | Rodada 7: nota 0–10, imagens locais, métricas de estatística, pasta do cofre, busca | Decisões do usuário a partir do Figma |
| 2026-11-10 | Rodada 8: modal de cadastro, testes, lint, empacotamento, CI, alvo Linux; critérios de aceite escritos | Última rodada de decisões; SPEC pronto para aprovação |
| 2026-11-10 | **Aprovado pelo usuário** | Fronteira de decisões vazia; pendências declaradas |
| 2026-11-11 | Rodada 12: ano a.C. (D42), nota colorida (D43), versão no cofre (D44), migrações (D45); AC-35 a AC-39 | Uso real encontrou livros anteriores a Cristo e necessidade de evolução segura do banco |
| 2026-11-11 | Rodada 13: UI toda em pt-BR (D46), ações abaixo das observações (D47), banner e foto no cofre (D48), interação e limites (D49), README bilíngue (D50); AC-40 a AC-51 | Quatro ajustes pedidos após o uso: inglês residual na navbar, ações cortando a leitura, imagens de perfil decorativas e README só em português |
| 2026-11-11 | **Revisão da Rodada 13 aprovada pelo usuário** | Fronteira de decisões vazia; adiados declarados (recorte de imagens e múltiplos perfis) |
| 2026-11-11 | Rodada 14: otimização de imagens — perfil e capas (D51), caixas 2× sem ampliar nem recortar (D52), WebP com metadados descartados (D53), `sharp` (D54), sem migrar legado (D55); AC-52 a AC-60 | Uso real levantou acúmulo de imagens 4K no cofre; o import copiava o arquivo inteiro para exibir 350×518 |
