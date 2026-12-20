import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, LayoutDashboard, Menu, MessageSquarePlus, Pencil, Send, Square, Trash2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { streamChat, ChatError } from '../services/chat';
import { Markdown, CopyButton } from '../components/Markdown';
import { Logo } from '../components/Logo';
import type { ChatMessage, Conversation } from '../types';

export default function Chat() {
  const { user, profile } = useAuth();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState('');
  const [sidebar, setSidebar] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadConvs = useCallback(async () => {
    const { data } = await supabase.from('conversations').select('id,title,updated_at').order('updated_at', { ascending: false });
    setConvs((data as Conversation[]) ?? []);
  }, []);

  useEffect(() => { void loadConvs(); }, [loadConvs]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  async function openConv(id: string) {
    if (streaming) return;
    setActiveId(id);
    setSidebar(false);
    setError('');
    const { data } = await supabase.from('messages').select('id,role,content').eq('conversation_id', id).order('created_at');
    setMessages((data as ChatMessage[]) ?? []);
  }

  function newChat() {
    if (streaming) return;
    setActiveId(null);
    setMessages([]);
    setError('');
    setSidebar(false);
  }

  async function removeConv(id: string) {
    if (!window.confirm('Excluir esta conversa? Esta ação não pode ser desfeita.')) return;
    await supabase.from('conversations').delete().eq('id', id);
    setConvs((c) => c.filter((x) => x.id !== id));
    if (id === activeId) newChat();
  }

  async function saveRename(id: string) {
    const title = renameValue.trim().slice(0, 120);
    setRenaming(null);
    if (!title) return;
    await supabase.from('conversations').update({ title }).eq('id', id);
    setConvs((c) => c.map((x) => (x.id === id ? { ...x, title } : x)));
  }

  async function send() {
    const text = input.trim();
    if (!text || streaming || !user) return;
    setError('');

    let convId = activeId;
    if (!convId) {
      const { data, error: err } = await supabase.from('conversations')
        .insert({ user_id: user.id, title: text.slice(0, 50) }).select('id,title,updated_at').single();
      if (err || !data) return setError('Não foi possível criar a conversa.');
      convId = data.id as string;
      setActiveId(convId);
      setConvs((c) => [data as Conversation, ...c]);
    }

    const stamp = Date.now();
    setMessages((m) => [...m, { id: `u${stamp}`, role: 'user', content: text }, { id: `a${stamp}`, role: 'assistant', content: '' }]);
    setInput('');
    setStreaming(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      await streamChat(convId, text, (d) => {
        setMessages((m) => m.map((x) => (x.id === `a${stamp}` ? { ...x, content: x.content + d } : x)));
      }, ctrl.signal);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        setMessages((m) => m.filter((x) => x.id !== `u${stamp}` && x.id !== `a${stamp}`));
        setInput(text);
        setError(e instanceof ChatError ? e.message : 'Falha de conexão. Tente novamente.');
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
      void loadConvs();
    }
  }

  return (
    <div className="flex h-screen overflow-hidden">
      {sidebar && <div className="fixed inset-0 z-30 bg-black/60 md:hidden" onClick={() => setSidebar(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-ink-700 bg-ink-900 transition-transform md:static md:translate-x-0 ${sidebar ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between p-4">
          <Logo to="/chat" />
          <button className="md:hidden" aria-label="Fechar menu" onClick={() => setSidebar(false)}><X size={20} /></button>
        </div>
        <div className="px-3">
          <button className="btn-primary w-full" onClick={newChat}><MessageSquarePlus size={16} /> Nova conversa</button>
        </div>
        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3">
          {convs.length === 0 && <p className="px-2 text-sm text-slate-500">Nenhuma conversa ainda.</p>}
          {convs.map((c) => (
            <div key={c.id} className={`group flex items-center gap-1 rounded-lg px-2 py-2 text-sm ${c.id === activeId ? 'bg-ink-700 text-white' : 'text-slate-300 hover:bg-ink-800'}`}>
              {renaming === c.id ? (
                <>
                  <input autoFocus className="min-w-0 flex-1 rounded bg-ink-950 px-2 py-1 text-sm outline-none" value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void saveRename(c.id)} />
                  <button aria-label="Salvar" onClick={() => void saveRename(c.id)}><Check size={16} /></button>
                </>
              ) : (
                <>
                  <button className="min-w-0 flex-1 truncate text-left" onClick={() => void openConv(c.id)}>{c.title}</button>
                  <button aria-label="Renomear" className="opacity-60 hover:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                    onClick={() => { setRenaming(c.id); setRenameValue(c.title); }}><Pencil size={14} /></button>
                  <button aria-label="Excluir" className="opacity-60 hover:text-red-400 hover:opacity-100 md:opacity-0 md:group-hover:opacity-100"
                    onClick={() => void removeConv(c.id)}><Trash2 size={14} /></button>
                </>
              )}
            </div>
          ))}
        </nav>
        <div className="border-t border-ink-700 p-3">
          <Link to="/painel" className="btn-ghost w-full"><LayoutDashboard size={16} /> Meu painel</Link>
          <p className="mt-2 truncate text-center text-xs text-slate-500">{profile?.full_name ?? user?.email}</p>
        </div>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-ink-700 px-4 py-3 md:hidden">
          <button aria-label="Abrir menu" onClick={() => setSidebar(true)}><Menu /></button>
          <span className="font-semibold text-white">Nexa IA</span>
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
            {messages.length === 0 && (
              <div className="py-24 text-center fade-in">
                <h1 className="text-3xl font-extrabold"><span className="gradient-text">Como posso ajudar hoje?</span></h1>
                <p className="mt-2 text-slate-400">Escreva sua pergunta abaixo para começar.</p>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={m.id} className={m.role === 'user' ? 'flex justify-end' : ''}>
                {m.role === 'user' ? (
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-gradient-to-r from-brand-600 to-sky2-500 px-4 py-2.5 text-white">{m.content}</div>
                ) : (
                  <div className="max-w-full">
                    {m.content ? <Markdown>{m.content}</Markdown> : streaming && i === messages.length - 1 && (
                      <span className="dots text-2xl text-brand-400"><span>•</span><span>•</span><span>•</span></span>
                    )}
                    {m.content && !(streaming && i === messages.length - 1) && <div className="mt-1"><CopyButton text={m.content} /></div>}
                  </div>
                )}
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
        </div>

        <div className="border-t border-ink-700 p-3 md:p-4">
          <div className="mx-auto max-w-3xl">
            {error && <p className="mb-2 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200" role="alert">{error}</p>}
            <div className="flex items-end gap-2 rounded-2xl border border-ink-600 bg-ink-900 p-2 focus-within:border-brand-500">
              <textarea
                rows={1}
                value={input}
                maxLength={8000}
                placeholder="Envie uma mensagem…"
                className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-slate-500"
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }}
              />
              {streaming ? (
                <button className="btn-ghost h-10 w-10 !p-0" aria-label="Parar geração" onClick={() => abortRef.current?.abort()}><Square size={16} /></button>
              ) : (
                <button className="btn-primary h-10 w-10 !p-0" aria-label="Enviar" disabled={!input.trim()} onClick={() => void send()}><Send size={16} /></button>
              )}
            </div>
            <p className="mt-2 text-center text-xs text-slate-500">A IA pode cometer erros. Confira informações importantes.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
