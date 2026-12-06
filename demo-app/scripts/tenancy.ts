import type { Db } from '../src/db.ts';

/** Returns problems for public tables lacking forced RLS or any policy (schema_migrations exempt), and RLS-bypassing views. */
export async function tenancyCheck(db: Db): Promise<string[]> {
  const { rows } = await db.query<{ table: string; rls: boolean; forced: boolean; policies: number }>(`
    select c.relname as "table", c.relrowsecurity as rls, c.relforcerowsecurity as forced,
      (select count(*)::int from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname) as policies
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r','p') and c.relname <> 'schema_migrations'
    order by c.relname`);
  const problems: string[] = [];
  for (const r of rows) {
    const why: string[] = [];
    if (!r.rls) why.push('rls-disabled');
    if (!r.forced) why.push('rls-not-forced');
    if (r.policies === 0) why.push('no-policy');
    if (why.length) problems.push(`${r.table}: ${why.join(', ')}`);
  }
  // Views run with their owner's rights; the owner here is a superuser, which bypasses RLS on the tables
  // underneath. A public view must be security_invoker; a materialized view cannot enforce RLS at all.
  const views = await db.query<{ name: string; kind: string; invoker: boolean }>(`
    select c.relname as name, c.relkind as kind,
      coalesce('security_invoker=true' = any(c.reloptions) or 'security_invoker=on' = any(c.reloptions), false) as invoker
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('v','m')
    order by c.relname`);
  for (const v of views.rows) {
    if (v.kind === 'm') problems.push(`${v.name}: materialized-view`);
    else if (!v.invoker) problems.push(`${v.name}: view-not-security-invoker`);
  }
  return problems;
}
