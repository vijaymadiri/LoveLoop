import { admin } from '../../../lib/supabase';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 });
  const db = admin();
  await db.from('messages').delete().lt('expires_at', new Date().toISOString());
  const { data } = await db.from('media_trash').select('path').limit(500);
  const paths = (data || []).map(r => r.path);
  if (paths.length) {
    const { error } = await db.storage.from('media').remove(paths);
    if (!error) await db.from('media_trash').delete().in('path', paths);
  }
  return Response.json({ removed: paths.length });
}
