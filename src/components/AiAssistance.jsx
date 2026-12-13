import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles } from 'lucide-react';
import { sendAiAssistanceWebhook } from '../api/aiWebhook';

const PART_GUIDANCE = {
  'bearing housing': {
    tools: '13mm socket wrench, bearing puller, torque wrench (28 Nm), lint-free cloth, bearing 6205.',
    safety: 'Lock out and tag out (LOTO) main breaker. Verify shaft rotation is zero and housing cools below 45 °C before touching.',
    spec: 'Use SKF/FAG 6205-2RS sealed deep-groove bearing; torque flange bolts in a cross pattern to 28 Nm.',
  },
  'pressure valve': {
    tools: 'Adjustable wrench, PTFE thread tape, calibrated pressure gauge, drain pan.',
    safety: 'Close upstream air isolation valve and bleed residual line pressure to 0 bar via drain cock before loosening threads.',
    spec: 'Target operating pressure: 6.2–6.8 bar. Wrap 3 turns of PTFE tape clockwise on male threads.',
  },
  'hydraulic hose': {
    tools: '19mm & 22mm flare-nut wrenches, oil drip tray, clean rags, hydraulic fluid (ISO VG 46).',
    safety: 'Shut down hydraulic power pack and cycle relief valve to zero pressure. Wear safety goggles—pinhole leaks can inject fluid.',
    spec: 'Ensure replacement braided hose bend radius is at least 10x hose diameter and torque JIC fittings to 42 Nm.',
  },
  'motor fuse': {
    tools: 'True-RMS multimeter, insulated fuse puller, insulated screwdriver, rated replacement cartridge fuse.',
    safety: 'Open main disconnect, apply personal padlock, and perform Live-Dead-Live voltage verification on all 3 phases.',
    spec: 'Confirm motor nameplate FLA and verify phase-to-phase resistance is balanced before re-energizing.',
  },
  'drive belt': {
    tools: 'Belt tension gauge, 14mm spanner, straightedge alignment bar, replacement V-belt.',
    safety: 'Isolate machine drive and wait for pulley sheaves to come to a complete mechanical stop. Keep fingers clear of pinch points.',
    spec: 'Deflection target: 10–12 mm at mid-span under 45 N force. Check sheave alignment with straightedge.',
  },
  'coolant pump': {
    tools: 'Hose pinch clamps, 10mm socket, gasket scraper, multimeter, replacement pump & gasket.',
    safety: 'Disconnect electrical supply and wear chemical-resistant gloves and splash goggles before clamping coolant lines.',
    spec: 'Prime pump chamber after unclamping lines and check flow sight-glass for steady return without air bubbles.',
  },
};

function buildInitialTip({ ticket, machine, stepIndex, steps }) {
  if (!ticket) {
    return 'Waiting for a dispatched job. Ask me about LOTO safety, tool prep, or machine specs anytime.';
  }
  if (ticket.status === 'Assigned') {
    return `Ready for ${ticket.machineId} (${ticket.machineName}). Faulty part: ${ticket.faultyPart}. Click Accept to launch 3D AR, or ask me for required tools and safety checks.`;
  }
  if (ticket.status === 'In Repair') {
    const activeStep = steps[stepIndex] || '';
    const tempText = machine ? ` (live temp ${machine.temp.toFixed(1)} °C)` : '';
    return `Step ${stepIndex + 1} of ${steps.length} on ${ticket.machineId}${tempText}: "${activeStep}". Ask me for torque specs, tools, or safety checks.`;
  }
  return `${ticket.machineId} (${ticket.machineName}) is marked Fixed. Ask me for post-repair test checks if needed.`;
}

function generateReply({ question, ticket, machine, stepIndex, steps }) {
  const q = question.toLowerCase().trim();
  const partKey = ticket?.faultyPart;
  const guide = PART_GUIDANCE[partKey];

  if (!ticket) {
    if (q.includes('safety') || q.includes('loto')) {
      return 'Always apply Lockout/Tagout (LOTO), verify zero energy with a calibrated meter or pressure gauge, and confirm guards are secured before testing.';
    }
    return 'No ticket is active right now. Once a supervisor dispatches a repair to you, I can walk through tools, safety checks, specs, and live machine readings.';
  }

  if (q.includes('tool') || q.includes('prep') || q.includes('need')) {
    return guide
      ? `Recommended tools for ${partKey}: ${guide.tools}`
      : `Standard mechanical/electrical toolkit recommended for ${ticket.machineName}.`;
  }

  if (q.includes('safety') || q.includes('danger') || q.includes('lock') || q.includes('hazard')) {
    return guide
      ? `Safety check (${partKey}): ${guide.safety}`
      : 'Perform Lockout/Tagout and verify zero stored mechanical, pneumatic, or electrical energy before starting.';
  }

  if (q.includes('step') || q.includes('explain') || q.includes('how') || q.includes('current')) {
    if (ticket.status === 'In Repair' && steps[stepIndex]) {
      const extra = guide ? ` Reference spec: ${guide.spec}` : '';
      return `Current Step ${stepIndex + 1}: "${steps[stepIndex]}".${extra}`;
    }
    if (ticket.status === 'Assigned') {
      return `Click "Accept" first to unlock the 5-step 3D AR procedure for ${partKey}.`;
    }
    return `All 5 repair steps for ${partKey} are complete and the ticket is Fixed.`;
  }

  if (q.includes('stock') || q.includes('part') || q.includes('spare') || q.includes('inventory')) {
    if (machine && machine.parts?.length) {
      const summary = machine.parts
        .map((p) => `${p.name}: ${p.stock}/${p.maxLevel}${p.stock <= p.reorderLevel ? ' (low)' : ''}`)
        .join('; ');
      return `${machine.id} spare parts on hand — ${summary}.`;
    }
    return 'Spare parts stock data is unavailable for this machine.';
  }

  if (q.includes('temp') || q.includes('energy') || q.includes('reading') || q.includes('status')) {
    if (machine) {
      return `${machine.id} (${machine.name}) live reading: ${machine.temp.toFixed(1)} °C, ${machine.energy.toFixed(1)} kWh, status ${machine.status} (updated ${machine.time}).`;
    }
  }

  if (guide) {
    return `For ${ticket.problem} (${partKey}) on ${ticket.machineId}: ${guide.spec} Ask about "tools", "safety", "explain this step", or "part stock" for more.`;
  }

  return `Working on ${ticket.machineId} (${ticket.problem}). Ask about tools, safety checks, current step details, or part stock.`;
}

export function AiAssistance({ username, ticket, machine, stepIndex, steps }) {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [connectionNote, setConnectionNote] = useState('');
  const listRef = useRef(null);

  const ticketKey = ticket ? `${ticket.id}-${ticket.status}` : 'none';
  const initialTip = buildInitialTip({ ticket, machine, stepIndex, steps });

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, loading, ticketKey]);

  async function askQuestion(text) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsgId = `${Date.now()}-u`;
    setMessages((prev) => [...prev, { id: userMsgId, sender: 'user', text: trimmed }]);
    setInput('');
    setLoading(true);
    setConnectionNote('');

    const webhookResult = await sendAiAssistanceWebhook({
      question: trimmed,
      username,
      ticket,
      machine,
      stepIndex,
      steps,
    });

    const fallbackReply = generateReply({
      question: trimmed,
      ticket,
      machine,
      stepIndex,
      steps,
    });

    const replyText =
      webhookResult.ok && webhookResult.reply ? webhookResult.reply : fallbackReply;

    if (!webhookResult.ok) {
      setConnectionNote('Webhook not reachable — answered with local repair guide.');
    } else if (!webhookResult.reply) {
      setConnectionNote('Webhook connected (no text returned) — answered with local repair guide.');
    } else {
      setConnectionNote('Connected to AI agent webhook.');
    }

    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-a`, sender: 'ai', text: replyText },
    ]);
    setLoading(false);
  }

  function handleSubmit(e) {
    e.preventDefault();
    askQuestion(input);
  }

  return (
    <section className="card ai-assist-card" aria-label="AI Assistance">
      <div className="ai-assist-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="ai-assist-icon" aria-hidden="true">
            <Bot size={18} />
          </span>
          <h2 style={{ fontSize: 18 }}>AI Assistance</h2>
        </div>
        <span className="chip chip-teal">
          <Sparkles size={13} aria-hidden="true" />
          <span>Repair Copilot</span>
        </span>
      </div>

      <div className="ai-assist-messages" ref={listRef}>
        <div className="ai-msg ai-msg-bot">
          <div className="ai-msg-role">AI Assistance</div>
          <div>{initialTip}</div>
        </div>

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`ai-msg ${msg.sender === 'user' ? 'ai-msg-user' : 'ai-msg-bot'}`}
          >
            <div className="ai-msg-role">
              {msg.sender === 'user' ? 'You' : 'AI Assistance'}
            </div>
            <div>{msg.text}</div>
          </div>
        ))}

        {loading && (
          <div className="ai-msg ai-msg-bot">
            <div className="ai-msg-role">AI Assistance</div>
            <div className="muted-text">Connecting to agent webhook...</div>
          </div>
        )}
      </div>

      {connectionNote && (
        <div className="muted-text" style={{ fontSize: 12 }}>
          {connectionNote}
        </div>
      )}

      <div className="ai-quick-prompts" role="group" aria-label="Quick prompts">
        {['Tools needed', 'Safety check', 'Explain this step', 'Part stock'].map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="btn btn-secondary ai-quick-btn"
            disabled={loading}
            onClick={() => askQuestion(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>

      <form className="ai-assist-form" onSubmit={handleSubmit}>
        <label htmlFor="ai-assist-input" className="sr-only">
          Ask AI Assistance
        </label>
        <input
          id="ai-assist-input"
          type="text"
          className="form-input"
          placeholder="Ask about tools, safety, or this step..."
          value={input}
          disabled={loading}
          onChange={(e) => setInput(e.target.value)}
        />
        <button
          type="submit"
          className="btn btn-primary"
          disabled={!input.trim() || loading}
          aria-label="Send question"
        >
          <Send size={16} aria-hidden="true" />
          <span>{loading ? 'Sending...' : 'Ask'}</span>
        </button>
      </form>
    </section>
  );
}
