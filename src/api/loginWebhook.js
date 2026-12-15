import { formatTime } from '../data/seedData';
import { useOpsStore } from '../store/useOpsStore';
import { buildTechniciansPayload } from './workflowWebhook';

const WEBHOOK_URL =
  import.meta.env.VITE_WEBHOOK_URL ||
  'https://api.agents.snsihub.ai/webhook-test/57abc69b-2f79-422c-b923-1572bd05b9be';
const WEBHOOK_KEY = import.meta.env.VITE_WEBHOOK_KEY;

export async function sendLoginWebhook({ role, username }) {
  const { setWebhookState, tickets } = useOpsStore.getState();

  if (!WEBHOOK_URL) {
    setWebhookState({
      status: 'error',
      httpStatus: 0,
      lastAction: 'login',
      lastTime: formatTime(),
    });
    return { ok: false };
  }

  setWebhookState({
    status: 'sending',
    httpStatus: null,
    lastAction: 'login',
  });

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);

  try {
    const headers = {
      'Content-Type': 'application/json',
    };
    if (WEBHOOK_KEY) {
      headers['x-api-key'] = WEBHOOK_KEY;
    }

    const response = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        event: 'login',
        role,
        username,
        technicians: buildTechniciansPayload(tickets),
        time: new Date().toISOString(),
      }),
      signal: controller.signal,
    });

    setWebhookState({
      status: response.ok ? 'connected' : 'error',
      httpStatus: response.status,
      lastAction: 'login',
      lastTime: formatTime(),
    });

    return { ok: response.ok };
  } catch {
    setWebhookState({
      status: 'error',
      httpStatus: 0,
      lastAction: 'login',
      lastTime: formatTime(),
    });
    return { ok: false };
  } finally {
    clearTimeout(timeoutId);
  }
}
