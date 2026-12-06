import { fileURLToPath } from 'node:url';
import { migrate, openDb, type Db } from '../src/db.ts';

/** Inserts one portfolio as the superuser. The only way to create a portfolio: `app` has no INSERT on it. */
export async function seed(db: Db): Promise<{ portfolioId: string }> {
  const { rows } = await db.query<{ id: string }>("insert into portfolios (name) values ('Demo portfolio') returning id");
  return { portfolioId: rows[0].id };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const db = await openDb(process.env.DATA_DIR);
  await migrate(db);
  const { portfolioId } = await seed(db);
  console.log(portfolioId);
  await db.close();
}
