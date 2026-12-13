import { useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, Cog, Eye, EyeOff, Link2 } from 'lucide-react';
import { ROLES, ROLE_META, validateCredentials } from '../credentials';
import { sendLoginWebhook } from '../api/loginWebhook';
import { triggerWorkflow } from '../api/workflowWebhook';
import { useOpsStore } from '../store/useOpsStore';

export function LoginPage({ onLoginSuccess }) {
  const tickets = useOpsStore((s) => s.tickets);
  const machines = useOpsStore((s) => s.machines);
  const webhookState = useOpsStore((s) => s.webhookState);
  const [role, setRole] = useState('Technician');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [securityKey, setSecurityKey] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showSecurityKey, setShowSecurityKey] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const meta = ROLE_META[role];
  const isFormFilled =
    username.trim() !== '' &&
    password !== '' &&
    (role !== 'Manager' || securityKey !== '');

  function handleRoleChange(nextRole) {
    setRole(nextRole);
    setUsername('');
    setPassword('');
    setSecurityKey('');
    setShowPassword(false);
    setShowSecurityKey(false);
    setError('');
    triggerWorkflow({
      role: nextRole,
      action: 'select_role',
      tickets,
      machines,
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!isFormFilled || submitting) return;

    const check = validateCredentials({
      role,
      username,
      password,
      securityKey,
    });

    if (!check.valid) {
      setError(check.error);
      return;
    }

    setError('');
    setSubmitting(true);

    const webhookResult = await sendLoginWebhook({ role, username });
    setSubmitting(false);

    onLoginSuccess({
      role,
      username,
      webhookOk: webhookResult.ok,
    });
  }

  return (
    <main className="login-shell">
      <section className="login-left" aria-label="PredictiveOps overview">
        <div className="login-left-brand">
          <span className="brand-icon" aria-hidden="true">
            <Cog size={20} />
          </span>
          <span>PredictiveOps</span>
        </div>

        <div>
          <h1 className="login-left-headline">Every machine, every role, one portal.</h1>
          <p className="login-left-sub">
            Live readings, guided repairs and spare parts, shown to the person who needs them.
          </p>
        </div>
      </section>

      <section className="login-right" aria-label="Sign in form">
        <div className="login-form-card">
          <h2 className="login-title">Sign in</h2>
          <p className="login-subtitle">Choose your role, then enter your own login.</p>

          <div className="role-grid" role="group" aria-label="Select role">
            {ROLES.map((r) => (
              <button
                key={r}
                type="button"
                className={`role-btn ${role === r ? 'selected' : ''}`}
                aria-pressed={role === r}
                onClick={() => handleRoleChange(r)}
              >
                {r}
              </button>
            ))}
          </div>

          <p className="role-note">{meta.note}</p>

          <form onSubmit={handleSubmit} noValidate>
            <div className="form-field">
              <label className="form-label" htmlFor="login-username">
                Username
              </label>
              <select
                id="login-username"
                className="form-select"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (error) setError('');
                }}
              >
                <option value="">Select username</option>
                {meta.usernames.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="login-password">
                Password
              </label>
              <div className="password-wrap">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {role === 'Manager' && (
              <div className="form-field">
                <label className="form-label" htmlFor="login-security-key">
                  Security key
                </label>
                <div className="password-wrap">
                  <input
                    id="login-security-key"
                    type={showSecurityKey ? 'text' : 'password'}
                    className="form-input"
                    value={securityKey}
                    onChange={(e) => {
                      setSecurityKey(e.target.value);
                      if (error) setError('');
                    }}
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowSecurityKey((prev) => !prev)}
                    aria-label={showSecurityKey ? 'Hide security key' : 'Show security key'}
                  >
                    {showSecurityKey ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div className="form-error" role="alert">
                <AlertCircle size={16} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={!isFormFilled || submitting}
            >
              {submitting ? 'Signing in...' : `Sign in as ${role}`}
            </button>

            <div
              style={{
                marginTop: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              {webhookState.status === 'connected' ? (
                <span className="chip chip-good">
                  <CheckCircle2 size={13} aria-hidden="true" />
                  <span>Webhook connected ({webhookState.httpStatus})</span>
                </span>
              ) : webhookState.status === 'sending' ? (
                <span className="chip chip-amber">
                  <Clock size={13} aria-hidden="true" />
                  <span>Sending to webhook...</span>
                </span>
              ) : webhookState.status === 'error' ? (
                <span className="chip chip-alert">
                  <AlertCircle size={13} aria-hidden="true" />
                  <span>
                    {webhookState.httpStatus
                      ? `Webhook error (${webhookState.httpStatus})`
                      : 'Webhook unreachable'}
                  </span>
                </span>
              ) : (
                <span className="chip chip-neutral">
                  <Link2 size={13} aria-hidden="true" />
                  <span>Webhook linked</span>
                </span>
              )}

              <button
                type="button"
                className="btn btn-secondary"
                style={{ minHeight: 44, padding: '0 12px', fontSize: 13 }}
                disabled={webhookState.status === 'sending'}
                onClick={() =>
                  triggerWorkflow({
                    role,
                    username,
                    action: 'test_connection',
                    tickets,
                    machines,
                  })
                }
              >
                <Link2 size={14} aria-hidden="true" />
                <span>Test webhook</span>
              </button>
            </div>
          </form>
        </div>
      </section>
    </main>
  );
}
