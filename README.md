# Assiduidade

Protótipo com acesso para um gestor e dados no PostgreSQL do Neon.

## Teste local

1. Instala as dependências com `npm ci`.
2. Cria o ficheiro `.env.assiduidade.local` a partir de `.env.example`. Usa a ligação do Neon em `DATABASE_URL` e escolhe uma palavra-passe longa e única em `APP_PASSWORD`. O Git ignora o ficheiro local.
3. Para preparar uma base de dados nova, executa `node --env-file=.env.assiduidade.local migrations/apply.js`.
4. Executa `npm run dev` e abre [Assiduidade](http://localhost:3000). No formulário de entrada, usa a palavra-passe definida em `APP_PASSWORD`.

Adiciona um colaborador, guarda um registo de falta ou de horas extra e consulta o resumo do mês. Usa dados fictícios nesta fase.

## Publicação

A API está preparada para o runtime Node.js da Vercel. Um deploy que disponibilize a app precisa de `DATABASE_URL` e `APP_PASSWORD` configuradas no ambiente do projeto. O endpoint `/api/health` valida a ligação ao PostgreSQL.

O plano Vercel Hobby tem uso pessoal e não comercial. A operação comercial requer alojamento cujo plano permita esse uso. O protótipo tem um único acesso de gestor.

## Publicação automática no Cloudflare

O Cloudflare Workers Builds acompanha o ramo `main`. Cada push executa `npm ci && npm run check` e, se as verificações passarem, publica a app com `npx wrangler deploy`. Os segredos de produção são configurados no Worker.
