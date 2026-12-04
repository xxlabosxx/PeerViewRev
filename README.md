# PeerViewRev — Plataforma de Submissão e Revisão de Artigos Científicos (Double-Blind Review)

**Disciplina:** Programação WEB 2  
**Projeto 13:** Submissão de Artigos Científicos para Conferências  
**Autor:** Gustavo Labos (BI304257X)

---

## 1. Visão Geral e Arquitetura

O **PeerViewRev** é uma plataforma web completa para gerenciamento do ciclo de submissão, avaliação por pares às cegas (*Double-Blind Peer Review*), decisão editorial e publicação de artigos científicos em conferências.

O backend (`ppw_server`) foi construído em **NestJS + TypeScript + Prisma ORM (PostgreSQL)** seguindo **Arquitetura Hexagonal (Ports & Adapters)**, **Domain-Driven Design (DDD)** e os princípios **SOLID**:

* **Camada de Domínio (`src/modules/*/domain`):** Entidades ricas (`ArtigoEntity`, `RevisaoEntity`, `AuditLogEntity`, `Usuario`) e *Value Objects* (`StatusArtigoValueObject`, `ManuscritoValueObject`) 100% puros, sem acoplamento ao Prisma ou ao framework HTTP.
* **Segregação CQRS Estrita (`src/modules/submissao/{commands,queries,dtos,controllers}`):** Separação física e lógica entre **Commands** orientados a intenção de negócio (retornando exclusivamente `void` ou `{ id }`) e **Queries** *side-effect free* que retornam **Read Models** projetados para o Next.js (`ArtigoSummaryReadDto` e `ArtigoDetailReadDto`).
* **Camada de Infraestrutura (`src/modules/*/infrastructure`):** Adaptadores intercambiáveis que implementam as portas do domínio (`ArtigoPrismaWriteRepository`, `ArtigoPrismaReadRepository`, `ArtigoInMemoryWriteRepository`, `ArtigoInMemoryReadRepository`), respeitando o **LSP** (*Liskov Substitution Principle*), projetores puros de leitura (`ArtigoReadProjector`) e sanitizador de PDFs (`PdfSanitizerService` com `pdf-lib`).
* **Frontend (`ppw_client`):** Aplicação **Next.js (App Router) + Tailwind CSS** consumindo contratos estritamente segregados de Commands e Queries, integrada à máquina de estados, upload duplo de PDFs e trilha de auditoria.

---

## 2. Diagrama Entidade-Relacionamento (DER)

O modelo relacional abaixo reflete o schema definido em [`ppw_server/prisma/schema.prisma`](./ppw_server/prisma/schema.prisma):

```mermaid
erDiagram
    USUARIOS ||--o{ ARTIGOS : "submete (autor_id)"
    USUARIOS ||--o{ ARTIGOS : "coordena (editor_id)"
    USUARIOS ||--o{ ARTIGOS_REVISORES : "designado (revisor_id)"
    USUARIOS ||--o{ REVISOES : "avalia (revisor_id)"
    USUARIOS ||--o{ AUDIT_LOGS : "executa acao (autor_id)"

    ARTIGOS ||--o{ ARTIGOS_REVISORES : "possui revisores"
    ARTIGOS ||--o{ REVISOES : "recebe pareceres"
    ARTIGOS ||--o{ AUDIT_LOGS : "registra historico"

    USUARIOS {
        uuid id PK
        string nome
        string email UK
        string senha
        enum role "AUTOR | REVISOR | EDITOR"
        string instituicao
        datetime created_at
        datetime updated_at
    }

    ARTIGOS {
        uuid id PK
        string titulo
        string resumo
        uuid autor_id FK
        uuid editor_id FK "nullable"
        string arquivo_url "PDF anonimizado"
        string arquivo_identificado_url "PDF identificado (nullable)"
        int versao "Optimistic Locking (@default 1)"
        enum status "PENDENTE | EM_REVISAO | ACEITO | REJEITADO | PUBLICADO"
        datetime created_at
        datetime updated_at
    }

    ARTIGOS_REVISORES {
        uuid artigo_id PK, FK
        uuid revisor_id PK, FK
        datetime atribuido_em
    }

    REVISOES {
        uuid id PK
        uuid artigo_id FK
        uuid revisor_id FK
        string parecer
        int nota "1 a 5"
        enum recomendacao "ACEITAR | REJEITAR | RESSALVAS"
        datetime criado_em
    }

    AUDIT_LOGS {
        uuid id PK
        uuid artigo_id FK "onDelete: Restrict"
        enum estado_anterior "nullable"
        enum novo_estado
        uuid autor_id FK "onDelete: Restrict"
        string justificativa "nullable"
        datetime timestamp
    }
```

---

## 3. Máquina de Estados Finita (FSM) e Guardas de Transição

Toda alteração de status do artigo ocorre exclusivamente por métodos de negócio da entidade [`ArtigoEntity`](./ppw_server/src/modules/submissao/domain/entity/artigo.entity.ts), proibindo mutações arbitrárias via formulário:

```mermaid
stateDiagram-v2
    [*] --> PENDENTE : submeterArtigo() [Perfil: AUTOR]

    PENDENTE --> EM_REVISAO : atribuirRevisor() [Guarda: Editor assumiu + Sem Conflito Institucional]
    EM_REVISAO --> PENDENTE : desatribuirRevisor() [Guarda: Sem parecer enviado + 0 revisores restantes]
    EM_REVISAO --> EM_REVISAO : adicionarRevisao() [Guarda: Revisor atribuído ao artigo]

    EM_REVISAO --> ACEITO : decidirStatus(ACEITO) [Guarda: >= 1 revisão e todos os revisores avaliaram]
    EM_REVISAO --> REJEITADO : decidirStatus(REJEITADO) [Guarda: >= 1 revisão e todos os revisores avaliaram]

    ACEITO --> PUBLICADO : publicar() [Guarda: Status atual == ACEITO | Ação: Revela Autoria]
    REJEITADO --> [*]
    PUBLICADO --> [*]
```

### Matriz de Permissões (RBAC) e Guardas Principais

| Transição / Ação | Estado de Origem | Estado de Destino | Quem Pode Executar | Guarda de Transição (*Transition Guard*) |
| :--- | :--- | :--- | :--- | :--- |
| `submeterArtigo()` | — | `PENDENTE` | `AUTOR` | Título, resumo e PDF anonimizado obrigatórios. |
| `atribuirRevisor()` | `PENDENTE` / `EM_REVISAO` | `EM_REVISAO` | `EDITOR` | Revisor não pode ser o autor nem pertencer à mesma instituição/domínio acadêmico (*COI Check*). |
| `desatribuirRevisor()` | `EM_REVISAO` | `PENDENTE` (se 0 revisores) | `EDITOR` | Proibido remover revisor que já submeteu avaliação ou se o artigo estiver `PUBLICADO`. |
| `adicionarRevisao()` | `EM_REVISAO` | `EM_REVISAO` | `REVISOR` | Apenas revisores previamente atribuídos ao manuscrito; bloqueado após decisão final. |
| `decidirStatus()` | `EM_REVISAO` | `ACEITO` ou `REJEITADO` | `EDITOR` | Exige ao menos 1 revisão e que 100% dos revisores atribuídos tenham enviado parecer. |
| `publicar()` | `ACEITO` | `PUBLICADO` | `EDITOR` | Permitido apenas para artigos `ACEITO`; encerra o sigilo *Double-Blind* do autor. |

---

## 4. Mecanismos de Complexidade Implementados

1. **Double-Blind Review Completo no Backend (`ArtigoReadProjector` + `PdfSanitizerService`):**
   * **Sanitização de Payload HTTP por Perfil:** O backend filtra os dados antes de serializar o JSON — revisores recebem `autorId: "ANONIMO"` e não recebem o link do PDF identificado até que o artigo alcance o estado `PUBLICADO`; autores recebem os pareceres com revisores mascarados (`Revisor #1`, `Revisor #2`).
   * **Limpeza Automática de Metadados PDF (`pdf-lib`):** Durante o upload do manuscrito anonimizado, o backend remove `Author`, `Title`, `Subject`, `Keywords`, `Creator` e `Producer` dos metadados internos do binário PDF.
   * **Prevenção de Conflito de Interesse Institucional (*COI*):** Bloqueia a atribuição caso autor e revisor compartilhem a mesma instituição (normalizada sem acentos/caixa) ou o mesmo domínio de e-mail institucional (ex.: `@ifsp.edu.br`, `@usp.br`), ignorando provedores públicos (`gmail.com`, `outlook.com`, etc.).
2. **Transações ACID (`prisma.$transaction`) + Concorrência Otimista + `AuditLog` Imutável:**
   * No adaptador [`ArtigoPrismaWriteRepository`](./ppw_server/src/modules/submissao/infrastructure/adapters/artigo.prisma.write.repository.ts), toda mudança de estado executa dentro de `this.prisma.$transaction(async (tx) => { ... })`.
   * Utiliza o campo `versao` em `tx.artigo.updateMany({ where: { id, versao }, data: { ..., versao: { increment: 1 } } })` (*Optimistic Locking*). Caso outra requisição concorrente tenha alterado o artigo simultaneamente (`count === 0`), uma exceção é lançada, provocando **ROLLBACK** automático e retornando `HTTP 409 Conflict`.
   * O histórico em `audit_logs` opera em modo **Append-Only** (apenas `create`, sem `update`/`delete`) e possui `onDelete: Restrict` no `schema.prisma`.

---

## 5. Como Executar o Projeto Localmente

### Pré-requisitos
* **Node.js** 20+ e **npm**
* *(Opcional)* **PostgreSQL 15+** ou **Docker** (o sistema possui modo *InMemory* ativo por padrão para execução imediata em laboratório sem depender de banco externo, e modo *Prisma/PostgreSQL* ativável via variável de ambiente).

### Passo 1 — Instalar dependências

```bash
# 1. Instalar dependências do Backend (NestJS)
cd ppw_server
npm install

# 2. Instalar dependências do Frontend (Next.js)
cd ../ppw_client
npm install
```

### Passo 2 — Rodar os Testes Automatizados (Backend)

```bash
cd ppw_server
npm test
```

### Passo 3 — Iniciar Backend e Frontend

#### Opção A: Execução Rápida em Laboratório (Repositório em Memória + Trilha de Auditoria Ativa)
```bash
# Terminal 1 — Backend NestJS (porta 3000)
cd ppw_server
npm run start:dev

# Terminal 2 — Frontend Next.js (porta 3001, sem conflito com a porta 8000 do GlitchTip)
cd ppw_client
npm run dev
```

#### Opção B: Execução com PostgreSQL + Prisma (`USE_PRISMA=true`)
1. Configure a variável `DATABASE_URL` no arquivo `ppw_server/.env`:
   ```env
   DATABASE_URL="postgresql://postgres:postgres@localhost:5432/peerviewrev?schema=public"
   USE_PRISMA="true"
   ```
2. Aplique as migrações/schema e inicie o servidor:
   ```bash
   cd ppw_server
   npx prisma db push
   USE_PRISMA=true npm run start:dev
   ```

---

## 6. Documentação do Uso Pedagógico e Crítico da IA (AI-LOG)

O registro completo de todos os prompts consultados, respostas brutas da IA, trechos de código sugeridos e **reflexões críticas / refatorações realizadas pelo aluno** encontra-se em:

* 📄 **[`docs/ai.decisions.md`](./docs/ai.decisions.md)** (Documento consolidado)
* 📂 **[`docs/atividade/`](./docs/atividade/)** (Tópicos individuais enumerados de 01 a 05)
* 🖥️ **Catálogo Interativo (`DocsReferencia`):** Para abrir o gerador visual local na porta `3456`, execute `./DocsReferencia/start.sh` e acesse `http://localhost:3456`.

---

## 7. Quarto Trabalho Avaliativo — Resiliência Visual (Error Boundaries) e Monitoramento com GlitchTip

O projeto integra **Error Boundaries** em duas camadas no Next.js App Router (`@sentry/nextjs`) com captura centralizada de exceções no **GlitchTip** (APM open source compatível com a API do Sentry) rodando via Docker.

### Arquitetura de Portas (Sem Conflitos)
| Serviço | Porta no Host | Observação |
| :--- | :--- | :--- |
| **Backend (`ppw_server` / NestJS)** | `3000` | API REST de submissões, Double-Blind e AuditLog |
| **Frontend (`ppw_client` / Next.js)** | `3001` | Configurado em `ppw_client/package.json` (`next dev -p 3001`) |
| **GlitchTip Web (`infra/docker-compose.yml`)** | `8000` | PostgreSQL e Redis isolados na rede interna do Compose |

### Passo 1 — Subir o GlitchTip via Docker (Linux / WSL 2)

```bash
# 1. Subir PostgreSQL, Redis, migração, Web (porta 8000) e Worker Celery
docker compose -f infra/docker-compose.yml up -d

# Ou utilizando o script auxiliar (valida Docker e aguarda http://localhost:8000):
./infra/setup-glitchtip.sh
```

> **Caso precise rodar a migração manualmente:**
> ```bash
> docker compose -f infra/docker-compose.yml run --rm migrate
> ```

### Passo 2 — Criar o Projeto no GlitchTip e Configurar a DSN

1. Acesse **`http://localhost:8000`** e crie sua conta de administrador.
2. Crie uma organização (ex.: `PeerViewRev`) e um novo projeto selecionando a plataforma **JavaScript / Next.js**.
3. Copie a **DSN** gerada (formato `http://PUBLIC_KEY@localhost:8000/1`).
4. Crie/edite o arquivo `ppw_client/.env.local` (baseado em [`ppw_client/.env.example`](./ppw_client/.env.example)):
   ```env
   NEXT_PUBLIC_SENTRY_DSN="http://SUA_CHAVE_AQUI@localhost:8000/1"
   SENTRY_DSN="http://SUA_CHAVE_AQUI@localhost:8000/1"
   NEXT_PUBLIC_APP_ENV="development"
   ```

### Passo 3 — Camadas de Resiliência Implementadas

* **Error Boundaries de Rota (`error.tsx`):**
  * [`ppw_client/src/app/resiliencia/error.tsx`](./ppw_client/src/app/resiliencia/error.tsx)
  * [`ppw_client/src/app/submeter/error.tsx`](./ppw_client/src/app/submeter/error.tsx)
  * [`ppw_client/src/app/artigo/[id]/editar/error.tsx`](./ppw_client/src/app/artigo/[id]/editar/error.tsx)
  * Capturam erros de renderização client-side, Server Components e Server Actions, enviam automaticamente via `Sentry.captureException(error)` com tags/extras no `useEffect` e permitem recuperar o segmento com `reset()`.
* **Error Boundary Raiz (`global-error.tsx`):**
  * [`ppw_client/src/app/global-error.tsx`](./ppw_client/src/app/global-error.tsx)
  * Renderiza obrigatoriamente `<html>` e `<body>` próprios para tratar falhas críticas no `app/layout.tsx` / `ProfileProvider`, reportando com nível `fatal` ao GlitchTip.
* **Instrumentação Nativa Next.js 16:**
  * [`ppw_client/src/instrumentation.ts`](./ppw_client/src/instrumentation.ts) (`register()` + `onRequestError = Sentry.captureRequestError`)
  * [`ppw_client/src/instrumentation-client.ts`](./ppw_client/src/instrumentation-client.ts) + [`ppw_client/sentry.server.config.ts`](./ppw_client/sentry.server.config.ts) + [`ppw_client/sentry.edge.config.ts`](./ppw_client/sentry.edge.config.ts)

### Passo 4 — Validar os Cenários de Falha Intencionais

1. Inicie o frontend em `http://localhost:3001`:
   ```bash
   cd ppw_client
   npm run dev
   ```
2. Acesse **`http://localhost:3001/resiliencia`** (ou clique em **Resiliência / GlitchTip** na barra superior) e teste os disparadores:
   * **Cenário 1 — Erro de Renderização Client-side:** força exceção no formulário de submissão e testa recuperação com `reset()`.
   * **Cenário 2 — Erro Assíncrono em Server Component:** navega para `/resiliencia?falha=banco-dados` simulando queda de banco antes da renderização.
   * **Cenário 3 — Erro Assíncrono em Server Action:** simula falha na sanitização de metadados PDF (*Double-Blind*) no servidor.
   * **Cenário 4 — Colapso Estrutural Raiz:** força falha dentro do `ProfileProvider` (`app/layout.tsx`) para acionar `global-error.tsx`.
   * **Envio com Metadados Extras:** envia exceção controlada com tags e extras de negócio (*Optimistic Locking* / *AuditLog*).

### Evidências de Teste
Os roteiros e capturas de tela ficam organizados em [`docs/evidencias/`](./docs/evidencias/).

---

## 8. Quinto Trabalho Avaliativo — Refatoração para CQRS Estrito (`refactor/cqrs`)

O módulo principal [`ppw_server/src/modules/submissao`](./ppw_server/src/modules/submissao) foi integralmente refatorado para **CQRS (*Command Query Responsibility Segregation*)**, eliminando *services* e DTOs genéricos legados (`application/service`, `application/use-case`, `presentation`) e desacoplando completamente o modelo de mutação de domínio do modelo de projeção consumido pelo Next.js.

### 8.1. Divisão Física e Lógica do Módulo

```text
ppw_server/src/modules/submissao/
├── commands/                                  # Intenções de negócio (Escrita / Mutação)
│   ├── submeter-artigo.command.ts / .handler.ts
│   ├── atualizar-manuscrito.command.ts / .handler.ts
│   ├── excluir-artigo.command.ts / .handler.ts
│   ├── assumir-edicao-artigo.command.ts / .handler.ts
│   ├── abandonar-edicao-artigo.command.ts / .handler.ts
│   ├── atribuir-revisor.command.ts / .handler.ts
│   ├── desatribuir-revisor.command.ts / .handler.ts
│   ├── submeter-parecer-revisao.command.ts / .handler.ts
│   ├── decidir-status-artigo.command.ts / .handler.ts
│   └── publicar-artigo.command.ts / .handler.ts
├── queries/                                   # Consultas otimizadas e livres de efeitos colaterais
│   ├── list-artigos-summary.query.ts / .handler.ts
│   └── get-artigo-by-id.query.ts / .handler.ts
├── dtos/                                      # Read Models exclusivos de exibição
│   └── artigo-read.dto.ts                     # ArtigoSummaryReadDto & ArtigoDetailReadDto
├── controllers/                               # Endpoints HTTP segregados
│   ├── submissao-commands.controller.ts       # POST / PUT / PATCH / DELETE
│   └── submissao-queries.controller.ts        # GET
├── domain/                                    # Agregado ArtigoEntity, VOs e Portas
└── infrastructure/                            # Repositórios Write/Read, ArtigoReadProjector e PDF
```

* **Commands (Escrita):**
  * Expressam estritamente a intenção de negócio do domínio editorial científico (ex.: `SubmeterArtigoCommand`, `AssumirEdicaoArtigoCommand`, `AtribuirRevisorCommand`, `SubmeterParecerRevisaoCommand`, `DecidirStatusArtigoCommand`, `PublicarArtigoCommand`).
  * Carregam e persistem o agregado `ArtigoEntity` exclusivamente via `ArtigoWriteRepository`, validando invariantes da FSM, conflito institucional (*COI*), *Optimistic Locking* e `AuditLog` transacional.
  * **Retorno mínimo obrigatório:** retornam apenas `{ id: string }` ou `void` (`HTTP 204 No Content`), nunca expondo a entidade ou objeto recém-salvo.
* **Queries (Leitura):**
  * 100% *side-effect free*: não instanciam `ArtigoEntity`, não disparam regras de escrita e não alteram estado.
  * Retornam projeções dedicadas ao frontend Next.js ([`ppw_client/src/services/api.ts`](./ppw_client/src/services/api.ts)):
    * `ListArtigosSummaryQuery` → `ArtigoSummaryReadDto[]`: campos achatados, nomes resolvidos e contadores pré-calculados (`totalRevisores`, `totalRevisoes`, `mediaNotas`, `totalEventosAuditoria`, `jaAvaliadoPeloUsuario`, `prontoParaDecisaoEditorial`), sem trafegar listas brutas de pareceres ou histórico de auditoria nos cards.
    * `GetArtigoByIdQuery` → `ArtigoDetailReadDto`: projeção sob demanda com pareceres e trilha `AuditLog` já sanitizados pelas regras *Double-Blind* do perfil ativo.

### 8.2. Diagrama de Fluxo — Caminho de um Command vs. Caminho de uma Query

```mermaid
flowchart TB
    subgraph Frontend["Frontend Next.js (ppw_client)"]
        UI_Write["Ação de Negócio na UI (Submeter / Avaliar / Decidir Status)"]
        UI_List["Dashboard Cards (Listagem Enxuta)"]
        UI_Detail["Expansão de Detalhes / Tela de Edição"]
    end

    subgraph WriteSide["Caminho de Escrita — Command Stack (Mutação)"]
        CmdCtrl["SubmissaoCommandsController (POST / PUT / PATCH / DELETE)"]
        CmdObj["Command DTO (ex.: DecidirStatusArtigoCommand)"]
        CmdHandler["CommandHandler (ex.: DecidirStatusArtigoHandler)"]
        DomainAgg["Agregado ArtigoEntity + Value Objects (Valida Guardas FSM & COI)"]
        WriteRepo["ArtigoWriteRepository (Transação ACID + Optimistic Lock + AuditLog)"]
    end

    subgraph Database["Persistência (PostgreSQL / InMemory Store)"]
        DB[("Tabelas artigos, revisoes, audit_logs")]
    end

    subgraph ReadSide["Caminho de Leitura — Query Stack (Side-Effect Free)"]
        QryCtrl["SubmissaoQueriesController (GET /artigos | GET /artigo/:id)"]
        QryObj["Query Object (ListArtigosSummaryQuery | GetArtigoByIdQuery)"]
        QryHandler["QueryHandler (Filtra Visibilidade RBAC)"]
        ReadRepo["ArtigoReadRepository (Leitura Pura sem Entidades de Escrita)"]
        Projector["ArtigoReadProjector (Joins Resolvidos + Contadores + Máscara Double-Blind)"]
        ReadDtos["Read Models (ArtigoSummaryReadDto | ArtigoDetailReadDto)"]
    end

    UI_Write -->|"1. Envia payload de intenção"| CmdCtrl
    CmdCtrl -->|"2. Instancia"| CmdObj
    CmdObj -->|"3. Despacha"| CmdHandler
    CmdHandler -->|"4. Hidrata e executa invariantes"| DomainAgg
    DomainAgg -->|"5. Persiste estado + auditoria"| WriteRepo
    WriteRepo -->|"6. INSERT / UPDATE atômico"| DB
    CmdHandler -.->|"7. Retorna apenas { id } ou void (204)"| UI_Write

    UI_List -->|"A1. GET /submissoes/artigos"| QryCtrl
    UI_Detail -->|"A2. GET /submissoes/artigo/:id"| QryCtrl
    QryCtrl -->|"B. Instancia"| QryObj
    QryObj -->|"C. Executa"| QryHandler
    QryHandler -->|"D. Consulta registros planos"| ReadRepo
    DB -->|"E. Dados brutos"| ReadRepo
    ReadRepo -->|"F. Projeta por perfil"| Projector
    Projector -->|"G. Materializa DTO de Projeção"| ReadDtos
    ReadDtos -.->|"H. JSON otimizado para a tela"| Frontend
```
