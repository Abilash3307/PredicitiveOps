import { create } from 'zustand';
import { updateTelemetry } from './simulation.js';

const endpoint = '/.netlify/functions/ops-state';
let revision = -1;

async function sync(set, action, args) {
  try {
    const response = await fetch(endpoint, action ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, args }),
    } : { cache: 'no-store' });
    if (!response.ok) throw new Error('Simulation unavailable');
    const incoming = await response.json();
    if (incoming.revision > revision) {
      revision = incoming.revision;
      set({ ...incoming.snapshot, syncStatus: 'ready' });
    } else {
      set({ syncStatus: 'ready' });
    }
    return incoming.applied;
  } catch {
    set({ syncStatus: 'offline' });
    return false;
  }
}

export const useOpsStore = create((set) => ({
  machines: [], tickets: [], orders: [], events: [], syncStatus: 'loading',
  webhookState: { status: 'idle', httpStatus: null, lastAction: '', lastTime: '' },
  setWebhookState: (partial) => set((state) => ({ webhookState: { ...state.webhookState, ...partial } })),
  startSimulation: () => {
    let pending = false;
    async function refresh() {
      if (pending) return;
      pending = true;
      await sync(set);
      pending = false;
    }
    void refresh();
    const polling = setInterval(refresh, 3000);
    const telemetry = setInterval(() => set((state) => ({ machines: updateTelemetry(state.machines) })), 1000);
    return () => { clearInterval(polling); clearInterval(telemetry); };
  },
  ...Object.fromEntries([
    'recordEvent', 'assignTicket', 'acceptTicket', 'completeRepair', 'markRepairNotFixed', 'toggleMachineAccess',
  ].map((action) => [action, (args) => sync(set, action, args)])),
}));
