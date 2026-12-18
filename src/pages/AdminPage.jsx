import { useOpsStore } from '../store/useOpsStore';
import { StatusChip } from '../components/StatusChip';
import { SUPERVISORS, countMachineFaults } from '../data/seedData';

export function AdminPage() {
  const machines = useOpsStore((s) => s.machines);
  const tickets = useOpsStore((s) => s.tickets);
  const orders = useOpsStore((s) => s.orders);
  const events = useOpsStore((s) => s.events);

  const openProblemsCount = tickets.filter((t) => t.status !== 'Fixed').length;
  const activeTechNames = new Set(
    tickets
      .filter((t) => t.assignedTo && (t.status === 'Assigned' || t.status === 'In Repair'))
      .map((t) => t.assignedTo)
  );
  const totalPartsOrdered = orders.reduce((sum, o) => sum + o.qty, 0);

  function getLatestTicketForMachine(machineId) {
    return (
      tickets.find((t) => t.machineId === machineId && t.status !== 'Fixed') ||
      tickets.find((t) => t.machineId === machineId) ||
      null
    );
  }

  return (
    <main className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Admin Operations Overview</h1>
          <p className="page-subtitle">
            Live read-only view across both Supervisor groups, Manager parts orders, and floor activity.
          </p>
        </div>
      </div>

      <section className="tiles-grid" aria-label="System metrics">
        <div className="tile-card">
          <div className="tile-label">Machines</div>
          <div className="tile-value">{machines.length}</div>
        </div>
        <div className="tile-card">
          <div className="tile-label">Open problems</div>
          <div className="tile-value" style={{ color: 'var(--red)' }}>
            {openProblemsCount}
          </div>
        </div>
        <div className="tile-card">
          <div className="tile-label">Technicians on a job</div>
          <div className="tile-value" style={{ color: 'var(--blue)' }}>
            {activeTechNames.size}
          </div>
        </div>
        <div className="tile-card">
          <div className="tile-label">Parts ordered</div>
          <div className="tile-value" style={{ color: 'var(--teal)' }}>
            {totalPartsOrdered}
          </div>
        </div>
      </section>

      <div className="section-stack">
        <section aria-label="Supervisor view">
          <h2 style={{ fontSize: 20, marginBottom: 14 }}>Supervisor view</h2>
          <div className="admin-two-col">
            {SUPERVISORS.map((supervisorName) => {
              const groupMachines = machines.filter((m) => m.supervisor === supervisorName);
              return (
                <div key={supervisorName} className="table-card">
                  <div
                    style={{
                      padding: '14px 16px',
                      borderBottom: '1px solid var(--border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <h3 style={{ fontSize: 16 }}>Supervisor: {supervisorName}</h3>
                    <span className="muted-text">10 machines</span>
                  </div>
                  <div className="table-scroll">
                    <table className="data-table" style={{ minWidth: 520 }}>
                      <thead>
                        <tr>
                          <th>Machine</th>
                          <th>Machine Fault</th>
                          <th>Status</th>
                          <th>Problem</th>
                          <th>Technician</th>
                          <th>Ticket</th>
                        </tr>
                      </thead>
                      <tbody>
                        {groupMachines.map((m) => {
                          const ticket = getLatestTicketForMachine(m.id);
                          return (
                            <tr key={m.id} className={m.status === 'Alert' ? 'row-alert' : ''}>
                              <td>
                                <strong>{m.id}</strong> {m.name}
                              </td>
                              <td>{countMachineFaults(m, tickets)}</td>
                              <td>
                                <StatusChip status={m.status} label={m.status === 'Good' ? 'Running' : undefined} />
                              </td>
                              <td className={ticket && ticket.status !== 'Fixed' ? 'red-text' : ''}>
                                {ticket ? ticket.problem : '—'}
                              </td>
                              <td>{ticket?.assignedTo || '—'}</td>
                              <td>
                                {ticket ? <StatusChip status={ticket.status} /> : <span className="muted-text">—</span>}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section aria-label="Manager view">
          <h2 style={{ fontSize: 20, marginBottom: 14 }}>Manager view</h2>
          <div className="admin-two-col">
            <div className="table-card">
              <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
                <h3 style={{ fontSize: 16 }}>Parts stock &amp; Access state (all 20 machines)</h3>
              </div>
              <div className="table-scroll">
                <table className="data-table" style={{ minWidth: 520 }}>
                  <thead>
                    <tr>
                      <th>Machine</th>
                      <th>Access</th>
                      <th>Parts Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {machines.map((m) => (
                      <tr key={m.id}>
                        <td>
                          <strong>{m.id}</strong> {m.name}
                        </td>
                        <td>
                          <StatusChip status={m.accessMode} />
                        </td>
                        <td>
                          {m.parts.map((p) => (
                            <div key={p.id} style={{ fontSize: 13 }}>
                              {p.name}:{' '}
                              <strong className={p.stock <= p.reorderLevel ? 'red-text' : ''}>
                                {p.stock}
                              </strong>
                              /{p.maxLevel}
                            </div>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="table-card">
              <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
                <h3 style={{ fontSize: 16 }}>Spare parts orders</h3>
              </div>
              {orders.length === 0 ? (
                <div style={{ padding: 20 }} className="muted-text">
                  No orders placed yet. Orders appear when the Manager turns Access on for machines with low stock.
                </div>
              ) : (
                <div className="table-scroll">
                  <table className="data-table" style={{ minWidth: 480 }}>
                    <thead>
                      <tr>
                        <th>Machine</th>
                        <th>Part</th>
                        <th>Qty</th>
                        <th>Status</th>
                        <th>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((order) => (
                        <tr key={order.id}>
                          <td>
                            <strong>{order.machineId}</strong>
                          </td>
                          <td>{order.partName}</td>
                          <td>{order.qty}</td>
                          <td>
                            <StatusChip status={order.status} />
                          </td>
                          <td>{order.time}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="table-card" aria-label="Activity feed">
          <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
            <h2 style={{ fontSize: 18 }}>Activity</h2>
          </div>
          <ul className="feed-list">
            {events.map((ev) => (
              <li key={ev.id} className="feed-item">
                <div>
                  <strong>{ev.who}</strong>{' '}
                  <span className="muted-text">({ev.role})</span> — {ev.action}{' '}
                  {ev.machineId && ev.machineId !== '-' && ev.machineId !== 'All' && (
                    <span className="chip chip-neutral" style={{ marginLeft: 6 }}>
                      {ev.machineId}
                    </span>
                  )}
                </div>
                <span className="muted-text" style={{ whiteSpace: 'nowrap' }}>
                  {ev.time}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
