import { PublicLayout } from '../components/PublicLayout';
import { APP_NAME } from '../config/app';

export function Terms() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl space-y-4 px-4 py-14 text-slate-300">
        <h1 className="text-3xl font-extrabold text-white">Termos de uso</h1>
        <p>Ao usar a {APP_NAME}, você concorda com estes termos. O serviço oferece um assistente de inteligência artificial por meio de chat, com planos gratuito e pagos.</p>
        <h2 className="text-xl font-bold text-white">1. Conta</h2>
        <p>Você é responsável pelos dados informados no cadastro e pela segurança da sua senha. Contas podem ser suspensas em caso de abuso ou violação destes termos.</p>
        <h2 className="text-xl font-bold text-white">2. Uso aceitável</h2>
        <p>É proibido usar a plataforma para atividades ilegais, para violar direitos de terceiros, para gerar conteúdo que cause dano ou para tentar burlar limites e mecanismos de segurança.</p>
        <h2 className="text-xl font-bold text-white">3. Respostas da IA</h2>
        <p>As respostas são geradas automaticamente e podem conter erros. Verifique informações importantes e não use o conteúdo como aconselhamento médico, jurídico ou financeiro.</p>
        <h2 className="text-xl font-bold text-white">4. Planos e pagamentos</h2>
        <p>As assinaturas são cobradas mensalmente pelo Mercado Pago e podem ser canceladas a qualquer momento no painel. O acesso permanece até o fim do período já pago.</p>
        <h2 className="text-xl font-bold text-white">5. Limites de uso</h2>
        <p>Cada plano possui um limite diário de mensagens, aplicado automaticamente pelo sistema.</p>
        <p className="text-sm text-slate-500">Texto-modelo: revise com um advogado e ajuste com os dados da sua empresa antes de operar comercialmente.</p>
      </article>
    </PublicLayout>
  );
}

export function Privacy() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl space-y-4 px-4 py-14 text-slate-300">
        <h1 className="text-3xl font-extrabold text-white">Política de privacidade</h1>
        <p>Esta política descreve como a {APP_NAME} trata seus dados pessoais, em conformidade com a Lei Geral de Proteção de Dados (LGPD).</p>
        <h2 className="text-xl font-bold text-white">Dados coletados</h2>
        <p>Nome, e-mail, histórico de conversas e mensagens, dados de uso (quantidade de mensagens por dia) e informações da assinatura. Dados de cartão são tratados exclusivamente pelo Mercado Pago e não passam por nossos servidores.</p>
        <h2 className="text-xl font-bold text-white">Finalidade</h2>
        <p>Prestar o serviço, manter seu histórico, aplicar limites do plano, processar pagamentos e garantir a segurança da plataforma.</p>
        <h2 className="text-xl font-bold text-white">Compartilhamento</h2>
        <p>Suas mensagens são enviadas a um provedor de modelos de IA para gerar as respostas. Utilizamos Supabase para armazenamento e autenticação e Mercado Pago para pagamentos.</p>
        <h2 className="text-xl font-bold text-white">Seus direitos</h2>
        <p>Você pode acessar, corrigir e excluir seus dados, inclusive suas conversas, e solicitar a exclusão da conta entrando em contato com o suporte.</p>
        <p className="text-sm text-slate-500">Texto-modelo: revise com um advogado e inclua os dados do controlador (razão social, CNPJ e e-mail do encarregado).</p>
      </article>
    </PublicLayout>
  );
}
