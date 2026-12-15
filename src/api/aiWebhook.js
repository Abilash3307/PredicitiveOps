import { formatTime } from '../data/seedData';
import { useOpsStore } from '../store/useOpsStore';
import { buildTechniciansPayload } from './workflowWebhook';

const WEBHOOK_URL =
  import.meta.env.VITE_WEBHOOK_URL ||
  'https://api.agents.snsihub.ai/webhook-test/57abc69b-2f79-422c-b923-1572bd05b9be';
const WEBHOOK_KEY = import.meta.env.VITE_WEBHOOK_KEY;

function extractReplyText(payload) {
  if (!payload) return '';
  if (typeof payload === 'string') return payload.trim();
  if (Array.isArray(payload) && payload.length > 0) {
    return extractReplyText(payload[0]);
  }
  if (typeof payload === 'object') {
    const candidate =
      payload.reply ??
      payload.answer ??
      payload.output ??
      payload.response ??
      payload.message ??
      payload.text ??
      payload.content ??
      payload.data;
    if (typeof candidate === 'string') return candidate.trim();
    if (candidate && typeof candidate === 'object') {
      return extractReplyText(candidate);
    }
  }
  return '';
}

export async function sendAiAssistanceWebhook({
  question,
  username,
  ticket,
  machine,
  stepIndex,
  steps,
}) {
  const { setWebhookState, tickets } = useOpsStore.getState();

  if (!WEBHOOK_URL) {
    setWebhookState({
      status: 'error',
      httpStatus: 0,
      lastAction: 'ai_assistance',
      lastTime: formatTime(),
    });
    return { ok: false, reply: '' };
  }

  setWebhookState({
    status: 'sending',
    httpStatus: null,
    lastAction: 'ai_assistance',
  });

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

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
        event: 'ai_assistance',
        action: 'ai_assistance',
        question,
        role: 'technician',
        username: username || '',
        technicians: buildTechniciansPayload(tickets),
        ticket: ticket
          ? {
              id: ticket.id,
              machineId: ticket.machineId,
              machineName: ticket.machineName,
              problem: ticket.problem,
              faultyPart: ticket.faultyPart,
              status: ticket.status,
            }
          : null,
        machine: machine
          ? {
              id: machine.id,
              name: machine.name,
              temp: machine.temp,
              energy: machine.energy,
              status: machine.status,
              time: machine.time,
            }
          : null,
        currentStep:
          ticket?.status === 'In Repair' && steps[stepIndex]
            ? {
                number: stepIndex + 1,
                total: steps.length,
                text: steps[stepIndex],
              }
            : null,
        time: new Date().toISOString(),
      }),
      signal: controller.signal,
    });

    setWebhookState({
      status: response.ok ? 'connected' : 'error',
      httpStatus: response.status,
      lastAction: 'ai_assistance',
      lastTime: formatTime(),
    });

    if (!response.ok) {
      return { ok: false, reply: '' };
    }

    const rawText = await response.text();
    if (!rawText) {
      return { ok: true, reply: '' };
    }

    try {
      const parsed = JSON.parse(rawText);
      return { ok: true, reply: extractReplyText(parsed) };
    } catch {
      return { ok: true, reply: rawText.trim() };
    }
  } catch {
    setWebhookState({
      status: 'error',
      httpStatus: 0,
      lastAction: 'ai_assistance',
      lastTime: formatTime(),
    });
    return { ok: false, reply: '' };
  } finally {
    clearTimeout(timeoutId);
  }
}
