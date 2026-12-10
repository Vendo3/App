# PostgreSQL na Vercel

Projeto Node.js mínimo para verificar a ligação entre uma função na Vercel e uma base de dados PostgreSQL no Neon.

1. Na Vercel, associa esta pasta a um projeto com `npx vercel link`.
2. No painel do projeto, abre **Storage**, escolhe **Neon** e cria ou associa uma base de dados. A integração configura `DATABASE_URL` nos ambientes selecionados.
3. Publica uma pré-visualização com `npx vercel`. Depois de validares a configuração de produção, usa `npx vercel --prod`.
4. Abre `/api/health` no endereço publicado. O endpoint devolve HTTP 200 e `{"ok":true}` quando o PostgreSQL responde à consulta. Se a ligação falhar, devolve HTTP 503.

Para testar localmente, instala as dependências com `npm ci`, executa `npx vercel env pull .env.local` e inicia a aplicação com `npx vercel dev`.
