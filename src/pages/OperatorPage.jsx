import { useState } from 'react';
import { Play } from 'lucide-react';
import { useOpsStore } from '../store/useOpsStore';
import { StatusChip } from '../components/StatusChip';
import { triggerWorkflow } from '../api/workflowWebhook';

const OPERATOR_SESSION_KEY = 'predictiveops_operator_started';

export function OperatorPage({ session }) {
  const machines = useOpsStore((s) => s.machines);
  const tickets = useOpsStore((s) => s.tickets);
  const recordEvent = useOpsStore((s) => s.recordEvent);

  const [started, setStarted] = useState(() => {
    return sessionStorage.getItem(OPERATOR_SESSION_KEY) === 'true';
  });

  function handleRunMachines() {
    if (started) return;
    sessionStorage.setItem(OPERATOR_SESSION_KEY, 'true');
    setStarted(true);
    recordEvent({
      who: session.username,
      role: 'Operator',
      action: `${session.username} started the machine view`,
      machineId: 'All',
    });
    triggerWorkflow({
      role: 'operator',
      username: session.username,
      action: 'run_machines',
      tickets,
      machines,
    });
  }

  const totalCount = machines.length;
  const alertCount = machines.filter((m) => m.status === 'Alert').length;
  const goodCount = totalCount - alertCount;

  return (
    <main className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Energy &amp; Emission</h1>
          <p className="page-subtitle">View-only live telemetry across all 20 floor machines.</p>
        </div>

        <button
          type="button"
          className={`btn ${started ? 'btn-running' : 'btn-primary'}`}
          disabled={started}
          onClick={handleRunMachines}
        >
          {started ? (
            <>
              <span className="green-dot" aria-hidden="true" />
              <span>Running</span>
            </>
          ) : (
            <>
              <Play size={16} aria-hidden="true" />
              <span>Run machines</span>
            </>
          )}
        </button>
      </div>

      {!started ? (
        <section className="card" style={{ textAlign: 'center', padding: '56px 24px' }}>
          <h2 style={{ fontSize: 20, marginBottom: 8 }}>Machine feed is paused</h2>
          <p className="muted-text" style={{ maxWidth: 420, margin: '0 auto' }}>
            Click &ldquo;Run machines&rdquo; above to display live temperature, consumption, and status readings.
          </p>
        </section>
      ) : (
        <>
          <section className="tiles-grid" aria-label="Machine summary">
            <div className="tile-card">
              <div className="tile-label">Machines</div>
              <div className="tile-value">{totalCount}</div>
            </div>
            <div className="tile-card">
              <div className="tile-label">Running well</div>
              <div className="tile-value" style={{ color: 'var(--green)' }}>
                {goodCount}
              </div>
            </div>
            <div className="tile-card">
              <div className="tile-label">Alerts</div>
              <div className="tile-value" style={{ color: 'var(--red)' }}>
                {alertCount}
              </div>
            </div>
          </section>

          <section className="table-card" aria-label="Live machine readings">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Machine ID</th>
                    <th>Name</th>
                    <th>Temp</th>
                    <th>Time</th>
                    <th>Consumption</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {machines.map((m) => (
                    <tr key={m.id} className={m.status === 'Alert' ? 'row-alert' : ''}>
                      <td>
                        <strong>{m.id}</strong>
                      </td>
                      <td>{m.name}</td>
                      <td>{m.temp.toFixed(1)} °C</td>
                      <td>{m.time}</td>
                      <td>{m.energy.toFixed(1)} kWh</td>
                      <td>
                        <StatusChip status={m.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
