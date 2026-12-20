import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Code2, History, Languages, MessageSquare, ShieldCheck, Zap } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { PlanCards } from '../components/PlanCards';
import { APP_NAME } from '../config/app';
import { useAuth } from '../contexts/AuthContext';

const FEATURES = [
  { icon: Languages, title: 'Em português por padrão', text: 'Converse naturalmente: a IA responde em português do Brasil e entende seu contexto.' },
  { icon: MessageSquare, title: 'Chat em tempo real', text: 'Respostas aparecem enquanto são geradas, com formatação Markdown e opção de interromper.' },
  { icon: History, title: 'Histórico completo', text: 'Crie várias conversas, renomeie, apague e retome de onde parou, em qualquer dispositivo.' },
  { icon: Code2, title: 'Ótima para código', text: 'Blocos de código organizados com botão de copiar, ideais para programadores.' },
  { icon: ShieldCheck, title: 'Seus dados protegidos', text: 'Cada usuário acessa somente as próprias conversas, com isolamento garantido no banco de dados.' },
  { icon: Zap, title: 'Planos flexíveis', text: 'Comece grátis e faça upgrade quando precisar de mais mensagens por dia.' },
];

const FAQ = [
  ['Preciso pagar para usar?', 'Não. O plano gratuito inclui 10 mensagens por dia. Se precisar de mais, você pode assinar o Pro ou o Premium.'],
  ['Como funciona a cobrança?', 'A assinatura é mensal e processada pelo Mercado Pago. Você pode cancelar quando quiser no seu painel e continua com o acesso até o fim do período pago.'],
  ['Minhas conversas são privadas?', 'Sim. Cada conta só consegue acessar as próprias conversas. Consulte nossa política de privacidade para mais detalhes.'],
  ['A IA pode errar?', 'Pode. Respostas geradas por IA devem ser conferidas, principalmente em temas importantes como saúde, direito e finanças.'],
  ['O que acontece quando acabam minhas mensagens do dia?', 'O limite é renovado todos os dias à meia-noite (horário de Brasília). Você também pode fazer upgrade de plano a qualquer momento.'],
];

export default function Landing() {
  const loc = useLocation();
  const nav = useNavigate();
  const { session } = useAuth();

  useEffect(() => {
    const section = (loc.state as { section?: string } | null)?.section;
    if (section) setTimeout(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' }), 80);
  }, [loc.state]);

  return (
    <PublicLayout>
      <section className="mx-auto max-w-4xl px-4 pb-10 pt-20 text-center fade-in">
        <span className="rounded-full border border-brand-500/40 bg-brand-500/10 px-3 py-1 text-xs font-semibold text-brand-400">Inteligência artificial em português</span>
        <h1 className="mt-6 text-4xl font-extrabold leading-tight text-white md:text-6xl">
          Seu assistente de IA para <span className="gradient-text">pensar, criar e resolver</span> mais rápido
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-400">
          A {APP_NAME} reúne chat inteligente, histórico de conversas e planos acessíveis em uma plataforma rápida, segura e feita para o público brasileiro.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to={session ? '/chat' : '/cadastrar'} className="btn-primary px-6 py-3">{session ? 'Abrir o chat' : 'Começar grátis'}</Link>
          {!session && <Link to="/entrar" className="btn-ghost px-6 py-3">Já tenho conta</Link>}
        </div>
      </section>

      <section id="recursos" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16">
        <h2 className="text-center text-3xl font-extrabold text-white">Tudo o que você precisa</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-6 transition hover:-translate-y-1 hover:border-brand-500/60">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-600/20 text-brand-400"><Icon size={20} /></span>
              <h3 className="mt-4 font-bold text-white">{title}</h3>
              <p className="mt-2 text-sm text-slate-400">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="planos" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-16">
        <h2 className="text-center text-3xl font-extrabold text-white">Planos para cada necessidade</h2>
        <p className="mt-2 text-center text-slate-400">Cancele quando quiser. Sem fidelidade.</p>
        <div className="mt-10">
          <PlanCards onSelect={(p) => nav(session ? (p === 'free' ? '/chat' : '/painel') : '/cadastrar')} labelFor={(p) => (p === 'free' ? 'Começar grátis' : 'Assinar')} />
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-16">
        <h2 className="text-center text-3xl font-extrabold text-white">Perguntas frequentes</h2>
        <div className="mt-8 space-y-3">
          {FAQ.map(([q, a]) => (
            <details key={q} className="card group p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-white">
                {q}<ChevronDown size={18} className="transition group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-sm text-slate-400">{a}</p>
            </details>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}
