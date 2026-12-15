import { TECHNICIANS, formatTime } from '../data/seedData';
import { useOpsStore } from '../store/useOpsStore';

const WEBHOOK_URL =
  import.meta.env.VITE_WEBHOOK_URL ||
  'https://api.agents.snsihub.ai/webhook-test/57abc69b-2f79-422c-b923-1572bd05b9be';
const WEBHOOK_KEY = import.meta.env.VITE_WEBHOOK_KEY;

export function buildTechniciansPayload(tickets = []) {
  return TECHNICIANS.map((tech) => {
    const isBusy = tickets.some(
      (t) =>
        t.assignedTo === tech.name &&
        (t.status === 'Assigned' || t.status === 'In Repair')
    );
    return {
      name: tech.name,
      status: isBusy ? 'busy' : 'free',
      skill: tech.skill,
      supervisor: tech.supervisor,
    };
  });
}

export async function triggerWorkflow({
  role = '',
  username = '',
  action = 'button_click',
  tickets = [],
  machines = [],
  extra = {},
}) {
  const { setWebhookState } = useOpsStore.getState();

  if (!WEBHOOK_URL) {
    setWebhookState({
      status: 'error',
      httpStatus: 0,
      lastAction: action,
      lastTime: formatTime(),
    });
    return { ok: false, status: 0 };
  }

  setWebhookState({
    status: 'sending',
    httpStatus: null,
    lastAction: action,
  });

  try {
    const headers = {
      'Content-Type': 'application/json',
    };
    if (WEBHOOK_KEY) {
      headers['x-api-key'] = WEBHOOK_KEY;
    }

    const alertsCount = machines.filter((m) => m.status === 'Alert').length;
    const openTickets = tickets.filter((t) => t.status !== 'Fixed').length;

    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        event: action,
        action,
        role: String(role || '').toLowerCase(),
        username,
        technicians: buildTechniciansPayload(tickets),
        summary: {
          machinesTotal: machines.length || 20,
          alertsCount,
          openTickets,
        },
        ...extra,
        time: new Date().toISOString(),
      }),
    });

    console.log('Request sent, status:', response.status);
    setWebhookState({
      status: response.ok ? 'connected' : 'error',
      httpStatus: response.status,
      lastAction: action,
      lastTime: formatTime(),
    });
    return { ok: response.ok, status: response.status };
  } catch (error) {
    console.error('Error sending to workflow:', error);
    setWebhookState({
      status: 'error',
      httpStatus: 0,
      lastAction: action,
      lastTime: formatTime(),
    });
    return { ok: false, status: 0 };
  }
}
