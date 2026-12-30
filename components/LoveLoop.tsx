"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Heart, Search, Plus, Send, Image as ImageIcon, Smile, MoreVertical, LockKeyhole, Clock3, CheckCheck, Camera, Sparkles, MessageCircle, Settings, X, Eye, ShieldCheck, LogOut, Paperclip } from "lucide-react";
import { supabase, hasSupabase } from "@/lib/supabase";

type Msg = {id:string; sender:"me"|"them"; text?:string; image?:string; kind?:"text"|"view_once"|"photo"; created:number; seen?:boolean};
type Chat = {id:string;name:string;avatar:string;online:boolean;preview:string;time:string;unread:number;messages:Msg[]};

const seed:Chat[]=[
 {id:"maya",name:"Maya Rose",avatar:"🌷",online:true,preview:"That made me smile 🥹",time:"Now",unread:2,messages:[
  {id:"a",sender:"them",text:"Hey you ❤️",created:Date.now()-7200000},
  {id:"b",sender:"me",text:"Hey beautiful. How was your day?",created:Date.now()-7100000,seen:true},
  {id:"c",sender:"them",text:"Better now that you're here ✨",created:Date.now()-7000000},
  {id:"d",sender:"me",text:"You have my whole attention 💗",created:Date.now()-6900000,seen:true},
  {id:"e",sender:"them",text:"That made me smile 🥹",created:Date.now()-60000}
 ]},
 {id:"arjun",name:"Arjun",avatar:"🌙",online:false,preview:"Sent a photo",time:"9:42 PM",unread:0,messages:[
  {id:"f",sender:"them",text:"Good night, take care 🌙",created:Date.now()-86400000}
 ]},
 {id:"riya",name:"Riya",avatar:"🦋",online:true,preview:"You: ❤️",time:"Yesterday",unread:0,messages:[]}
];
const emojis=["❤️","🥰","😘","😍","💋","💕","💗","🫶","🌹","✨","🦋","🥹","😚","💞","🌙","🧸"];
const gifs=["https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif","https://media.giphy.com/media/MDJ9IbxxvDUQM/giphy.gif","https://media.giphy.com/media/26BRv0ThflsHCqDrG/giphy.gif"];

export default function LoveLoop(){
 const [chats,setChats]=useState(seed);
 const [active,setActive]=useState("maya");
 const [draft,setDraft]=useState("");
 const [mode,setMode]=useState<"24h"|"once"|"keep">("24h");
 const [picker,setPicker]=useState<"emoji"|"gif"|null>(null);
 const [query,setQuery]=useState("");
 const [mobileChat,setMobileChat]=useState(false);
 const [notice,setNotice]=useState("Your private space, just for two.");
 const [authOpen,setAuthOpen]=useState(false);
 const [email,setEmail]=useState("");
 const [password,setPassword]=useState("");
 const [user,setUser]=useState<any>(null);
 const [showSettings,setShowSettings]=useState(false);
 const fileRef=useRef<HTMLInputElement>(null);
 const bottomRef=useRef<HTMLDivElement>(null);
 const current=chats.find(c=>c.id===active) || chats[0];
 const visible=useMemo(()=>chats.filter(c=>c.name.toLowerCase().includes(query.toLowerCase())),[chats,query]);

 useEffect(()=>{bottomRef.current?.scrollIntoView({behavior:"smooth"});},[current.messages.length]);
 useEffect(()=>{
  if(!supabase)return;
  supabase.auth.getSession().then(({data})=>setUser(data.session?.user??null));
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,session)=>setUser(session?.user??null));
  return ()=>subscription.unsubscribe();
 },[]);
 useEffect(()=>{
  const timer=setInterval(()=>{
   setChats(prev=>prev.map(c=>({...c,messages:c.messages.filter(m=>m.kind==="view_once"? !m.seen : m.kind==="photo" ? Date.now()-m.created<86400000 : mode==="keep" ? true : Date.now()-m.created<86400000)})));
  },30000);
  return ()=>clearInterval(timer);
 },[mode]);

 function updateMessages(id:string,fn:(m:Msg[])=>Msg[]){
  setChats(prev=>prev.map(c=>c.id===id?{...c,messages:fn(c.messages)}:c));
 }
 function send(text=draft, image?:string, kind:Msg["kind"]="text"){
  if(!text.trim()&&!image)return;
  const msg:Msg={id:crypto.randomUUID(),sender:"me",text:text.trim(),image,kind,created:Date.now()};
  updateMessages(active,m=>[...m,msg]);
  setChats(prev=>prev.map(c=>c.id===active?{...c,preview:image?"Photo":text,time:"Now"}:c));
  setDraft("");setPicker(null);
 }
 function openMessage(m:Msg){
  if(m.kind==="view_once"&&m.sender==="them"&&!m.seen){
   updateMessages(active,arr=>arr.map(x=>x.id===m.id?{...x,seen:true}:x));
   setNotice("View-once message opened. It has disappeared from this chat.");
  }
 }
 async function signIn(){
  if(!supabase){setNotice("Add Supabase credentials to enable account login.");return;}
  const {error}=await supabase.auth.signInWithPassword({email,password});
  setNotice(error?error.message:"Welcome back to LoveLoop.");
 }
 async function signUp(){
  if(!supabase){setNotice("Add Supabase credentials to enable account registration.");return;}
  const {error}=await supabase.auth.signUp({email,password});
  setNotice(error?error.message:"Check your email to confirm your account.");
 }
 async function upload(file?:File){
  if(!file)return;
  if(file.size>8*1024*1024){setNotice("Please choose an image under 8 MB.");return;}
  const local=URL.createObjectURL(file);
  send("",local,mode==="once"?"view_once":"photo");
  setNotice("Preview added. Connect Supabase Storage for secure cross-device image sharing.");
 }
 async function logout(){await supabase?.auth.signOut();setUser(null);}

 return <main className="shell">
  <aside className={`sidebar ${mobileChat?"hide-mobile":""}`}>
   <div className="brand"><div className="brandmark"><Heart fill="currentColor" size={20}/></div><div><b>LoveLoop</b><span>private moments</span></div><button className="icon-btn sidebar-more" onClick={()=>setShowSettings(true)}><Settings size={18}/></button></div>
   <div className="profile-strip"><div className="my-avatar">Y</div><div className="profile-copy"><b>{user?.email?.split("@")[0]||"Your space"}</b><span><i className="online-dot"/> Here for the moments</span></div><button className="icon-btn" onClick={()=>setAuthOpen(true)} title="Account"><LockKeyhole size={17}/></button></div>
   <div className="search"><Search size={16}/><input placeholder="Find a conversation..." value={query} onChange={e=>setQuery(e.target.value)}/></div>
   <div className="section-label"><span>YOUR CIRCLES</span><button className="icon-btn tiny" onClick={()=>setNotice("Invite links and new conversations can be enabled after connecting your backend.")}><Plus size={16}/></button></div>
   <div className="chat-list">{visible.map(c=><button key={c.id} className={`chat-item ${active===c.id?"selected":""}`} onClick={()=>{setActive(c.id);setMobileChat(true);}}>
    <div className="chat-avatar">{c.avatar}{c.online&&<i/>}</div><div className="chat-meta"><div className="chat-line"><b>{c.name}</b><time>{c.time}</time></div><div className="chat-line"><span>{c.preview}</span>{c.unread>0&&<em>{c.unread}</em>}</div></div>
   </button>)}</div>
   <div className="sidebar-bottom"><div className="secure-pill"><ShieldCheck size={15}/> Your moments stay yours</div><span>LOVELOOP · MADE WITH <Heart size={11} fill="currentColor"/></span></div>
  </aside>
  <section className={`conversation ${!mobileChat?"hide-mobile":""}`}>
   <header className="chat-header"><button className="back-btn" onClick={()=>setMobileChat(false)}>←</button><div className="chat-avatar large">{current.avatar}{current.online&&<i/>}</div><div className="head-copy"><b>{current.name}</b><span>{current.online?"Active now":"Last seen recently"}</span></div><div className="head-actions"><div className="private-tag"><LockKeyhole size={13}/> PRIVATE</div><button className="icon-btn" onClick={()=>setShowSettings(true)}><MoreVertical size={19}/></button></div></header>
   <div className="chat-banner"><Sparkles size={14}/><span>{notice}</span></div>
   <div className="messages">
    <div className="date-divider"><span>TODAY · A LITTLE LOVE GOES A LONG WAY</span></div>
    {current.messages.map(m=><div key={m.id} className={`message-row ${m.sender==="me"?"mine":""}`}>
     {m.sender==="them"&&<div className="mini-avatar">{current.avatar}</div>}
     <div className={`bubble ${m.sender==="me"?"outgoing":""} ${m.kind==="view_once"?"once":""}`} onClick={()=>openMessage(m)}>
      {m.kind==="view_once"&&!m.seen?<div className="view-once"><Eye size={22}/><b>View once</b><small>Tap to open · disappears after viewing</small></div>:m.kind==="view_once"&&m.seen?<span className="expired">This photo has disappeared</span>:m.image?<img src={m.image} alt="Shared moment" className="shared-image"/>:m.text}
      <div className="bubble-foot"><time>{new Date(m.created).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</time>{m.sender==="me"&&<CheckCheck size={14}/>}</div>
     </div>
    </div>)}
    <div ref={bottomRef}/>
   </div>
   <div className="composer-wrap">
    {picker&&<div className="picker-panel"><div className="picker-title">{picker==="emoji"?"A little expression":"Romantic GIFs"}<button onClick={()=>setPicker(null)}><X size={15}/></button></div>{picker==="emoji"?<div className="emoji-grid">{emojis.map(e=><button key={e} onClick={()=>setDraft(d=>d+e)}>{e}</button>)}</div>:<div className="gif-grid">{gifs.map((g,i)=><button key={g} onClick={()=>send("",g,"photo")}><img src={g} alt={`Romantic GIF ${i+1}`}/></button>)}</div>}</div>}
    <div className="expiry-row"><span><Clock3 size={13}/> MESSAGE TIMER</span><div className="timer-options">{(["24h","once","keep"] as const).map(v=><button key={v} className={mode===v?"active":""} onClick={()=>setMode(v)}>{v==="24h"?"24 hours":v==="once"?"View once":"Keep"}</button>)}</div></div>
    <div className="composer"><button className="attach-btn" onClick={()=>fileRef.current?.click()} title="Add photo"><Paperclip size={19}/></button><input ref={fileRef} type="file" accept="image/*" hidden onChange={e=>upload(e.target.files?.[0])}/><input value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}}} placeholder="Write something lovely..." /><button className="tool-btn" onClick={()=>setPicker(p=>p==="emoji"?null:"emoji")}><Smile size={19}/></button><button className="tool-btn" onClick={()=>setPicker(p=>p==="gif"?null:"gif")}><span>GIF</span></button><button className="send-btn" onClick={()=>send()} aria-label="Send"><Send size={18}/></button></div>
    <div className="composer-note"><LockKeyhole size={11}/> Private conversation <span>·</span> {mode==="24h"?"Messages expire after 24 hours":mode==="once"?"Media disappears after opening":"Messages are kept"}</div>
   </div>
  </section>
  {authOpen&&<div className="modal-backdrop" onClick={()=>setAuthOpen(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="modal-x" onClick={()=>setAuthOpen(false)}><X/></button><div className="modal-heart"><Heart fill="currentColor"/></div><h2>Your LoveLoop account</h2><p>Sign in or create an account to keep your conversations connected.</p><input placeholder="Email address" value={email} onChange={e=>setEmail(e.target.value)}/><input type="password" placeholder="Password (6+ characters)" value={password} onChange={e=>setPassword(e.target.value)}/><div className="modal-actions"><button onClick={signIn}>Sign in</button><button onClick={signUp}>Create account</button></div><small>{hasSupabase?"Authentication powered by Supabase":"Connect Supabase to enable real accounts."}</small>{user&&<button className="logout" onClick={logout}><LogOut size={14}/> Sign out</button>}</div></div>}
  {showSettings&&<div className="modal-backdrop" onClick={()=>setShowSettings(false)}><div className="modal settings-modal" onClick={e=>e.stopPropagation()}><button className="modal-x" onClick={()=>setShowSettings(false)}><X/></button><h2><Settings size={20}/> Privacy & settings</h2><div className="setting-row"><ShieldCheck/><div><b>Private conversations</b><span>Use authenticated, access-controlled conversations.</span></div></div><div className="setting-row"><Clock3/><div><b>Disappearing messages</b><span>Choose 24 hours, view once, or keep for each message.</span></div></div><div className="setting-row"><Camera/><div><b>Media sharing</b><span>Connect private Supabase Storage for uploaded photos.</span></div></div><p className="settings-note">This preview uses sample conversations. Real multi-user messaging and server-enforced expiry require the Supabase setup in README.md.</p><button className="full-button" onClick={()=>{setShowSettings(false);setAuthOpen(true)}}>Set up account</button></div></div>}
 </main>;
}