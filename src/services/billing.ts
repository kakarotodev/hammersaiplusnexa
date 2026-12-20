import { invoke } from '../lib/functions';
import type { PlanId } from '../config/app';

export async function startCheckout(plan: Exclude<PlanId, 'free'>) {
  const r = await invoke<{ init_point: string }>('billing', { action: 'checkout', plan });
  window.location.href = r.init_point;
}

export const cancelSubscription = () => invoke<{ ok: boolean }>('billing', { action: 'cancel' });
