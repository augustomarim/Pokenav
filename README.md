# PokéNav

Aplicação web de consulta Pokémon em português, organizada por jogo. Reúne Pokédex, compêndio de golpes e itens, mapas regionais e montagem de times competitivos.

Produção: https://pokenav-phi.vercel.app/

## Funcionalidades

- Pokédex com numeração nacional e regional, busca, filtros por região e tipo e visualização shiny.
- Ficha por espécie com formas, atributos, habilidades, linha evolutiva e golpes aprendidos no jogo selecionado.
- Compêndio de golpes, itens, Pokébolas, berries, habilidades e naturezas.
- Mapas de Kanto, Johto e Hoenn com páginas de local (encontros, treinadores e conexões).
- Builder de times com validação de regras por formato competitivo.
- Contas de usuário com sessão persistente, avatar, tema e jogo preferido.

## Stack

| Camada | Tecnologias |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4 |
| API | Node 22, Express 5, Prisma 7 |
| Banco | PostgreSQL (Neon) |
| Regras competitivas | `@pkmn/dex`, `@pkmn/sim` |
| Hospedagem | Vercel (frontend), Render (API) |

## Estrutura

```
backend/    API, schema Prisma, migrações e scripts de importação
  data/raw/ fontes de dados usadas na importação
  scripts/  importadores (catálogo, textos, geografia, treinadores, mapas)
  src/      rotas e regras da API
frontend/   aplicação React
```

## Desenvolvimento local

Requisitos: Node 22 e um banco PostgreSQL.

```powershell
cd backend
npm install
copy .env.example .env
```

Variáveis do `backend/.env`:

- `DATABASE_URL`: conexão PostgreSQL. As tabelas ficam no schema `pokenav`.
- `AUTH_SECRET`: segredo usado para assinar os tokens de autenticação.
- `PORT` e `HOST`: endereço da API (padrão `127.0.0.1:3000`).

Migrações, importação e API:

```powershell
npx prisma migrate deploy
npm run db:import
npm run dev
```

Frontend, em outro terminal:

```powershell
cd frontend
npm install
npm run dev
```

A aplicação fica em http://localhost:5173. O Vite encaminha `/api` para a API local.

## Dados

Toda a consulta é feita no banco da aplicação. Os importadores em `backend/scripts/` carregam:

- `db:import`: catálogo base a partir dos CSVs da [PokeAPI](https://github.com/PokeAPI/pokeapi).
- `db:import-descriptions`: textos de Pokédex, golpes, itens e habilidades.
- `db:import-geography`: regiões, locais e encontros.
- `db:import-trainers`: treinadores e equipes.
- `db:import-maps`, `db:import-original-map`, `db:import-crystal-maps`, `db:import-emerald-map`: mapas e marcadores, gerados a partir dos projetos [pret](https://github.com/pret).

Sprites e áudios são servidos pelos repositórios [PokeAPI/sprites](https://github.com/PokeAPI/sprites) e [PokeAPI/cries](https://github.com/PokeAPI/cries).

## Cache e disponibilidade

Respostas públicas da API ficam em cache na memória do servidor, no navegador (1 hora) e na CDN da Vercel (1 dia). Rotas autenticadas não são armazenadas. O workflow `.github/workflows/keep-api-awake.yml` mantém o serviço do Render ativo no plano gratuito.

## Verificação

```powershell
npm --prefix backend run check
npm --prefix frontend run check
npm --prefix frontend run build
```

## Deploy

Instruções em [DEPLOY.md](DEPLOY.md).

## Aviso legal

Projeto pessoal, sem fins comerciais e sem vínculo com Nintendo, Game Freak, Creatures ou The Pokémon Company. Pokémon e nomes relacionados são marcas de seus respectivos titulares.
