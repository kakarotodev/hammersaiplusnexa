export const APP_NAME = 'Nexa IA';

export type PlanId = 'free' | 'pro' | 'premium';

export interface PlanInfo {
  id: PlanId;
  name: string;
  price: number;
  limit: number; // apenas exibição; o limite real é aplicado no backend
  features: string[];
  highlight?: boolean;
}

export const PLANS: PlanInfo[] = [
  { id: 'free', name: 'Gratuito', price: 0, limit: 10, features: ['10 mensagens por dia', 'Acesso ao chat', 'Histórico de conversas'] },
  { id: 'pro', name: 'Pro', price: 19.9, limit: 100, highlight: true, features: ['Até 100 mensagens por dia', 'Histórico de conversas', 'Prioridade de acesso quando disponível'] },
  { id: 'premium', name: 'Premium', price: 39.9, limit: 300, features: ['Até 300 mensagens por dia', 'Histórico de conversas', 'Maior limite de utilização'] },
];

export const planName = (id: string) => PLANS.find((p) => p.id === id)?.name ?? id;
export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
