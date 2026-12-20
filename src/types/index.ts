export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  role: 'user' | 'admin';
  is_active: boolean;
  created_at: string;
}
export interface Conversation { id: string; title: string; updated_at: string; }
export interface ChatMessage { id: string; role: 'user' | 'assistant'; content: string; }
export interface MyStatus {
  plan: 'free' | 'pro' | 'premium';
  daily_limit: number;
  used_today: number;
  subscription_status: 'pending' | 'active' | 'cancelled' | 'expired' | null;
  current_period_end: string | null;
  plan_limits: Record<string, number>;
}
