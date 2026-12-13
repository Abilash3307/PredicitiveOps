import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cog,
  Link2,
  LogOut,
  Shield,
  User,
} from 'lucide-react';
import { useOpsStore } from '../store/useOpsStore';
import { triggerWorkflow } from '../api/workflowWebhook';

function WebhookStatusPill({ webhookState }) {
  if (webhookState.status === 'connected') {
    return (
      <span className="chip chip-good" title={`Last action: ${webhookState.lastAction} at ${webhookState.lastTime}`}>
        <CheckCircle2 size={13} aria-hidden="true" />
        <span>Connected ({webhookState.httpStatus})</span>
      </span>
    );
  }
  if (webhookState.status === 'sending') {
    return (
      <span className="chip chip-amber">
        <Clock size={13} aria-hidden="true" />
        <span>Sending...</span>
      </span>
    );
  }
  if (webhookState.status === 'error') {
    return (
      <span className="chip chip-alert" title={`Last action: ${webhookState.lastAction} at ${webhookState.lastTime}`}>
        <AlertTriangle size={13} aria-hidden="true" />
        <span>
          {webhookState.httpStatus ? `Error (${webhookState.httpStatus})` : 'Webhook unreachable'}
        </span>
      </span>
    );
  }
  return (
    <span className="chip chip-neutral">
      <Link2 size={13} aria-hidden="true" />
      <span>Webhook linked</span>
    </span>
  );
}

export function TopBar({ session, onSignOut, webhookNotice }) {
  const webhookState = useOpsStore((s) => s.webhookState);
  const tickets = useOpsStore((s) => s.tickets);
  const machines = useOpsStore((s) => s.machines);

  function handleTestWebhook() {
    triggerWorkflow({
      role: session.role,
      username: session.username,
      action: 'test_connection',
      tickets,
      machines,
    });
  }

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand-link">
          <span className="brand-icon" aria-hidden="true">
            <Cog size={20} />
          </span>
          <span>PredictiveOps</span>
        </div>

        <div className="topbar-right">
          <WebhookStatusPill webhookState={webhookState} />

          {session.role !== 'Admin' && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={webhookState.status === 'sending'}
              onClick={handleTestWebhook}
            >
              <Link2 size={15} aria-hidden="true" />
              <span>Test webhook</span>
            </button>
          )}

          <span className="chip chip-teal">
            <Shield size={13} aria-hidden="true" />
            <span>{session.role}</span>
          </span>
          <span className="topbar-username">
            <User
              size={14}
              aria-hidden="true"
              style={{ verticalAlign: '-2px', marginRight: 5, color: 'var(--muted)' }}
            />
            {session.username}
          </span>
          <button type="button" className="btn btn-secondary" onClick={onSignOut}>
            <LogOut size={16} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {webhookNotice && (
        <div className="topbar-amber-banner" role="status" aria-live="polite">
          <AlertTriangle size={15} aria-hidden="true" />
          <span>{webhookNotice}</span>
        </div>
      )}
    </header>
  );
}
