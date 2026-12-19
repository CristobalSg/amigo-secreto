import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'
export async function localDatabase(path) {
  const db = new PGlite(path)
  const { rows } = await db.query("select to_regnamespace('amigo') is not null as installed")
  if (!rows[0].installed) {
    await db.exec('create role anon; create role authenticated; create role service_role;')
    const sql = await readFile('supabase/migrations/202612180001_amigo_secreto.sql', 'utf8')
    await db.exec('begin;' + sql + 'commit;')
  }
  const rpc = async (p) =>
    (await db.query('select public.amigo_api($1::jsonb) as result', [JSON.stringify(p)])).rows[0]
      .result
  return { db, rpc }
}
