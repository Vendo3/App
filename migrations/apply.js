const { readdirSync, readFileSync } = require('node:fs');
const { neon } = require('@neondatabase/serverless');

async function migrate() {
  const sql = neon(process.env.DATABASE_URL);
  const files = readdirSync('migrations').filter(file => /^\d+_.*\.sql$/.test(file)).sort();
  for (const file of files) {
    const migration = readFileSync('migrations/' + file, 'utf8');
    const statements = migration.trim().replace(/^BEGIN;\s*/, '').replace(/\s*COMMIT;$/, '')
      .split(';').map(statement => statement.trim()).filter(Boolean);
    await sql.transaction(statements.map(statement => sql.query(statement)));
  }
  const tables = await sql`SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    AND tablename IN ('colaboradores', 'faltas', 'horas_extra') ORDER BY tablename`;
  if (tables.length !== 3) throw new Error('Migração incompleta.');
  console.log(tables.map(table => table.tablename).join(', '));
}

migrate().catch(error => {
  console.error('Migração falhou:', error.code || error.name);
  process.exitCode = 1;
});
