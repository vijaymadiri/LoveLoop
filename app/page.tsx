'use client';
import { useCallback, useEffect, useState } from 'react';
import { supabase as db } from '../lib/supabase';

const EMOJI = ['❤️','😘','🥰','😍','😂','🥺'], STICKERS = ['🌹','💋','💞','🧸'];
const Avatar = ({ name, on }: any) => <i className={'av' + (on ? ' on' : '')} aria-hidden>{name?.[0]?.toUpperCase() || '♥'}</i>;
const LABEL: any = { keep: 'Keep', '24h': '24 hours', once: 'View once' };

export default function App() {
  const [user, setUser] = useState<any>(undefined);
  const [recovering, setRecovering] = useState(false);
  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      setUser(s?.user ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (user === undefined) return <p className="center">Loading…</p>;
  if (recovering) return <NewPassword done={() => setRecovering(false)} />;
  return user ? <Home key={user.id} me={user.id} /> : <Auth />;
}

function NewPassword({ done }: { done: () => void }) {
  const [p, setP] = useState(''), [note, setNote] = useState('');
  return <main className="auth"><h1>New password</h1>
    <form onSubmit={async e => { e.preventDefault(); const { error } = await db.auth.updateUser({ password: p }); error ? setNote(error.message) : done(); }}>
      <label>Password<input type="password" minLength={8} required value={p} onChange={e => setP(e.target.value)} /></label>
      <button>Save password</button></form><p role="status">{note}</p></main>;
}

function Auth() {
  const [mode, setMode] = useState('login'), [note, setNote] = useState(''), [busy, setBusy] = useState(false);
  async function submit(e: any) {
    e.preventDefault(); setBusy(true); setNote('');
    const f: any = Object.fromEntries(new FormData(e.target));
    const redirect = location.origin;
    const { error } = mode === 'login' ? await db.auth.signInWithPassword({ email: f.email, password: f.password })
      : mode === 'join' ? await db.auth.signUp({ email: f.email, password: f.password, options: { emailRedirectTo: redirect, data: { username: f.username, display_name: f.name } } })
      : await db.auth.resetPasswordForEmail(f.email, { redirectTo: redirect });
    setBusy(false);
    setNote(error ? error.message : mode === 'join' ? 'Check your email to verify your account.' : mode === 'reset' ? 'If that account exists, a reset link is on its way.' : '');
  }
  return <main className="auth"><h1>LoveLoop</h1><p>Private moments. Just for two.</p>
    <form onSubmit={submit}>
      {mode === 'join' && <><label>Display name<input name="name" required maxLength={40} /></label>
        <label>Username (a–z, 0–9, _)<input name="username" required pattern="[a-z0-9_]{3,20}" /></label></>}
      <label>Email<input name="email" type="email" required /></label>
      {mode !== 'reset' && <label>Password<input name="password" type="password" required minLength={8} /></label>}
      {mode === 'join' && <label className="row"><input type="checkbox" required />I accept the Terms and Privacy Policy</label>}
      <button disabled={busy}>{{ login: 'Log in', join: 'Create account', reset: 'Send reset link' }[mode]}</button>
    </form>
    <p role="status">{note}</p>
    {[['login', 'Log in'], ['join', 'Create account'], ['reset', 'Forgot password?']].filter(([m]) => m !== mode)
      .map(([m, t]) => <button key={m} className="link" onClick={() => { setMode(m); setNote(''); }}>{t}</button>)}
  </main>;
}

function Home({ me }: { me: string }) {
  const [chats, setChats] = useState<any[]>([]), [open, setOpen] = useState<any>(null), [note, setNote] = useState(''), [code, setCode] = useState('');
  useEffect(() => { db.from('invite_codes').select('code').single().then(r => setCode(r.data?.code || '')); }, []);
  const load = useCallback(async () => {
    const { data: c } = await db.from('conversations').select('*');
    const { data: p } = await db.from('profiles').select('*');
    setChats((c || []).map(x => ({ id: x.id, other: p?.find(y => y.id === (x.a === me ? x.b : x.a)) })));
  }, [me]);
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);
  const [online, setOnline] = useState<any>({});
  const rooms = chats.map(c => c.id + ':' + c.other?.id).sort().join();
  useEffect(() => {
    const list = rooms ? rooms.split(',').map(x => x.split(':')) : [];
    const chs = list.map(([id, other]) => {
      const ch: any = db.channel('online:' + id, { config: { presence: { key: me } } });
      ch.on('presence', { event: 'sync' }, () => setOnline((o: any) => ({ ...o, [id]: !!ch.presenceState()[other] })))
        .subscribe((st: string) => { if (st === 'SUBSCRIBED' && !document.hidden) ch.track({}); });
      return ch;
    });
    const vis = () => chs.forEach(ch => document.hidden ? ch.untrack() : ch.track({}));
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); chs.forEach(ch => db.removeChannel(ch)); };
  }, [rooms, me]);
  async function find(e: any) {
    e.preventDefault();
    const { data, error } = await db.rpc('join_code', { p_code: e.target.u.value });
    setNote(error ? error.message : data ? '' : 'That code did not work.');
    if (data) { e.target.reset(); load(); }
  }
  return <div className={'shell' + (open ? ' chatting' : '')}>
    <nav><h1>LoveLoop</h1>
      <div className="ticket"><small>Your love code</small><strong>{code || '…'}</strong>
        <button className="link" disabled={!code} onClick={() => navigator.clipboard.writeText(code).then(() => setNote('Code copied'))}>Copy</button></div>
      <form onSubmit={find} className="row"><input name="u" aria-label="Partner code" placeholder="Enter their code" required /><button>Connect</button></form>
      <p role="status">{note}</p>
      {!chats.length && <p>No chats yet. Share your code or enter theirs.</p>}
      {chats.map(c => <button key={c.id} className="person" aria-current={open?.id === c.id} onClick={() => setOpen(c)}><Avatar name={c.other?.display_name} on={online[c.id]} /><span>{c.other?.display_name}<small>{online[c.id] ? 'Online' : 'Offline'}</small></span></button>)}
      <footer>
        <button className="link" onClick={() => db.auth.signOut()}>Log out</button>
        <button className="link" onClick={async () => {
          if (!confirm('Delete your account? Your chats and messages are removed for both people. This cannot be undone.')) return;
          const { error } = await db.rpc('delete_account');
          error ? setNote(error.message) : db.auth.signOut({ scope: 'local' });
        }}>Delete account</button>
      </footer>
    </nav>
    {open ? <Chat key={open.id} me={me} chat={open} on={online[open.id]} back={() => setOpen(null)} /> : <section className="center empty"><p><b>♥</b><br />Pick a chat, start a loop.</p></section>}
  </div>;
}

function Chat({ me, chat, back, on }: any) {
  const [tray, setTray] = useState(false);
  const [msgs, setMsgs] = useState<any[]>([]), [limit, setLimit] = useState(30), [text, setText] = useState('');
  const [mode, setMode] = useState('keep'), [note, setNote] = useState(''), [busy, setBusy] = useState(false), [blocked, setBlocked] = useState(false);
  const other = chat.other?.id;
  const load = useCallback(async () => {
    const { data, error } = await db.from('messages').select('*, message_content(body, media_path)').eq('conversation_id', chat.id).order('created_at', { ascending: false }).limit(limit);
    if (error) setNote('Could not load messages. Check your connection.'); else setMsgs(data.reverse());
  }, [chat.id, limit]);
  useEffect(() => {
    load();
    const ch = db.channel(chat.id).on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${chat.id}` }, load).subscribe();
    const t = setInterval(load, 20000);
    return () => { clearInterval(t); db.removeChannel(ch); };
  }, [load, chat.id]);
  useEffect(() => { db.from('blocks').select('*').eq('blocked_id', other).then(r => setBlocked(!!r.data?.length)); }, [other]);

  async function send(body: string | null, path: string | null = null) {
    const { error } = await db.rpc('send_message', { p_conv: chat.id, p_body: body, p_path: path, p_retention: mode });
    setNote(error ? 'Not sent: ' + error.message : '');
    if (!error) load();
    return !error;
  }
  async function upload(e: any) {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) return setNote('Images and GIFs must be 4 MB or smaller.');
    setBusy(true);
    const path = `${me}/${crypto.randomUUID()}`;
    const { error } = await db.storage.from('media').upload(path, file, { contentType: file.type });
    error ? setNote('Upload failed: ' + error.message) : await send(null, path);
    setBusy(false);
  }
  return <section className="chat">
    <header><button className="link back" onClick={back}>Back</button><Avatar name={chat.other?.display_name} on={on} /><strong>{chat.other?.display_name}<small>{on ? 'Online' : 'Offline'}</small></strong>
      <button className="link" onClick={async () => {
        const { error } = blocked ? await db.from('blocks').delete().eq('blocked_id', other) : await db.from('blocks').insert({ blocked_id: other });
        error ? setNote(error.message) : setBlocked(!blocked);
      }}>{blocked ? 'Unblock' : 'Block'}</button>
      <button className="link" onClick={async () => {
        const details = prompt('What happened?');
        if (!details) return;
        const { error } = await db.from('reports').insert({ reported_id: other, details });
        setNote(error ? error.message : 'Report sent.');
      }}>Report</button></header>
    <ol aria-live="polite">
      {msgs.length >= limit && <button className="link" onClick={() => setLimit(limit + 30)}>Load older</button>}
      {!msgs.length && <p>Say something sweet.</p>}
      {msgs.map(m => <Bubble key={m.id} m={m} mine={m.sender_id === me} />)}
    </ol>
    <p role="status">{busy ? 'Uploading…' : note}</p>
    {tray && <div className="row picks">
      {EMOJI.map(x => <button key={x} className="link" onClick={() => setText(text + x)}>{x}</button>)}
      {STICKERS.map(x => <button key={x} className="sticker" aria-label={'Send sticker ' + x} onClick={() => send(x)}>{x}</button>)}
    </div>}
    <form className="composer" onSubmit={async e => { e.preventDefault(); if (await send(text)) setText(''); }}>
      <select aria-label="Keep message for" value={mode} onChange={e => setMode(e.target.value)}>{Object.keys(LABEL).map(k => <option key={k} value={k}>{LABEL[k]}</option>)}</select>
      <button type="button" className="link" aria-label="Emojis and stickers" aria-expanded={tray} onClick={() => setTray(!tray)}>☺</button>
      <label className="file" title="Photo or GIF">＋<input aria-label="Photo or GIF" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={upload} disabled={busy} /></label>
      <input className="grow" aria-label="Message" value={text} maxLength={4000} onChange={e => setText(e.target.value)} placeholder="Message" />
      <button aria-label="Send">➤</button>
    </form>
  </section>;
}

function Bubble({ m, mine }: any) {
  const [shown, setShown] = useState<any>(null), [note, setNote] = useState('');
  const content = m.message_content;
  async function reveal() {
    if (m.message_type === 'image') {
      const { data } = await db.auth.getSession();
      const r = await fetch(`/api/media/${m.id}`, { method: 'POST', headers: { Authorization: `Bearer ${data.session?.access_token}` } });
      r.ok ? setShown({ url: URL.createObjectURL(await r.blob()) }) : setNote('No longer available');
    } else {
      const { data } = await db.rpc('open_message', { p_id: m.id });
      data?.[0] ? setShown({ body: data[0].body }) : setNote('No longer available');
    }
  }
  useEffect(() => { if (m.message_type === 'image' && m.retention !== 'once') reveal(); }, [m.id]);
  return <li className={mine ? 'mine' : ''}>
    {shown?.url ? <img src={shown.url} alt="Shared photo or GIF" /> : shown ? shown.body
      : m.retention === 'once' ? (m.viewed_at ? <em>Opened</em> : mine ? <em>View once, not opened yet</em> : <button onClick={reveal}>Open once</button>)
      : m.message_type === 'image' ? <em>Loading…</em> : content?.body}
    <small>{note || `${mine ? 'You, ' : ''}${new Date(m.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}${m.retention === 'keep' ? '' : ', ' + LABEL[m.retention]}`}</small>
  </li>;
}
