# Escopo do frontend · PokéNav

## Estrutura e stack

- `frontend/` concentra o aplicativo web. Stack proposta: React, TypeScript, Vite e Tailwind CSS.
- `backend/` contém a API Express, o schema Prisma, as migrações e as fontes de dados locais. Em desenvolvimento, o Vite encaminha `/api` à API. Em produção, a interface e a API usam a mesma origem.
- O frontend em português apresenta nomes de jogo, região e formato de maneira consistente. Os filtros de catálogo podem ser compartilhados por URL.

## Identidade visual

- **Claro · Centro Pokémon:** fundo marfim `#FAF8F2`, superfícies claras, vermelho `#C52D42` para ações, azul `#166B83` para navegação e texto grafite.
- **Escuro · Pokédex:** fundo quase preto `#0C1118`, superfícies `#151E2A`, vermelho `#F34858` e azul `#51B9F3`. Preferência inicial segue o sistema e a escolha do usuário persiste.
- **Marca:** usar a silhueta do PokéNav original de Hoenn como referência para um ícone simplificado, com visor e botões legíveis em tamanho de favicon. [Referência visual](https://archives.bulbagarden.net/wiki/Category:Pok%C3%A9Nav)
- Filtros de tipo e região têm seletores em forma de Pokébola, com rótulo, estado selecionado, foco e suporte a teclado.

## Telas e fluxos

| Tela | Escopo |
|---|---|
| Hub | Navegação para Pokédex, Compêndio, Mapa e Montador. Busca de acesso rápido. Sessão iniciada mostra os times recentes e um atalho para criar time. Usa a ideia de hub do Grimório como referência de navegação. |
| Pokédex | Grid por região com seleção de Pokédex regional quando houver mais de uma. Busca por nome ou número e filtros combináveis de região e tipo. A ficha mostra formas, tipos, atributos, habilidades, evolução, textos e golpes no contexto do jogo selecionado. |
| Compêndio | Índices e páginas de itens, Pokébolas, berries, golpes, habilidades e treinadores. Busca e filtros por categoria, região ou jogo conforme a seção. |
| Mapa | Mapa-múndi navegável, com zoom por região e seleção de versão. Clicar em rota ou cidade abre sua página com encontros, treinadores e conexões. Uma lista de locais oferece acesso quando o mapa da versão ainda não tiver marcadores. |
| Montador | Jogo → formato, quando disponível → equipe. A seleção oferece busca e filtros por tipo e região. O cartão do membro edita forma, nível, sexo, shiny, habilidade, item, natureza, IVs, EVs e golpes. |
| Perfil | Cadastro, login, configurações, avatar com envio, prévia e remoção, escolha de tema e logout. |

## Jogos, formatos e tiers

- O jogo escolhido determina o contexto do catálogo. Singles e Doubles indicam a modalidade de batalha. Monotype é uma regra ou formato oferecido quando houver suporte na fonte.
- OU, UU e outros tiers são exibidos com o contexto de geração e formato competitivo. Quando a fonte não classificar uma espécie naquele contexto, a interface mostra a ausência de classificação.
- A API atual grava a versão do jogo no time. Registrar formato, regras por formato e dados de tiers requer ampliar o contrato. Avaliar fontes competitivas por geração e formato. [Pokémon Showdown](https://github.com/smogon/pokemon-showdown) · [Dados Smogon](https://github.com/pkmn/smogon)

## Ordem de entrega

1. Base Tailwind, temas, ícone, navegação responsiva e Hub.
2. Pokédex regional e fichas, com filtros combináveis e integração com os dados existentes.
3. Compêndio, mapa e páginas dos locais. Construir a camada de coordenadas e completar a cobertura de mapas conforme cada região.
4. Login, configurações e montador. Adicionar armazenamento e endpoints de avatar, formatos de time e tiers competitivos.

A API já tem cobertura por versão. As telas devem usar esse dado para distinguir uma seção incompleta de uma consulta sem resultados.
