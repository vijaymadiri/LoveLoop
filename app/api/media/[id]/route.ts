import { asUser, admin } from '../../../../lib/supabase';
export const dynamic = 'force-dynamic';
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // The database checks membership and expiry, and consumes view-once items atomically.
  const { data, error } = await asUser(req.headers.get('authorization') || '').rpc('open_message', { p_id: id });
  const item = data?.[0];
  if (error || !item?.media_path) return new Response('Not available', { status: 403 });
  const store = admin().storage.from('media');
  const file = await store.download(item.media_path);
  if (file.error) return new Response('Not found', { status: 404 });
  const bytes = await file.data.arrayBuffer();
  if (item.once) await store.remove([item.media_path]);
  return new Response(bytes, { headers: { 'Content-Type': file.data.type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}
