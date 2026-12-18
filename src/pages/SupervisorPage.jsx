import { useRef, useState } from 'react';
import { UserCheck, Wrench } from 'lucide-react';
import { TECHNICIANS, countMachineFaults } from '../data/seedData';
import { useOpsStore } from '../store/useOpsStore';
import { StatusChip } from '../components/StatusChip';
import { triggerWorkflow } from '../api/workflowWebhook';

export function SupervisorPage({ session }) {
  const machines = useOpsStore((s) => s.machines);
  const tickets = useOpsStore((s) => s.tickets);
  const assignTicket = useOpsStore((s) => s.assignTicket);

  const myMachines = machines.filter((m) => m.supervisor === session.username);
  const myTechnicians = TECHNICIANS.filter((t) => t.supervisor === session.username);

  const openAlerts = tickets.filter(
    (t) =>
      t.supervisor === session.username &&
      (t.status === 'Alert' || t.status === 'Not Fixed')
  );

  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [replacementMachineId, setReplacementMachineId] = useState(null);
  const replacementDialog = useRef(null);
  const replacementMachine = myMachines.find((machine) => machine.id === replacementMachineId);

  const activeTicket =
    openAlerts.find((t) => t.id === selectedTicketId) || openAlerts[0] || null;

  function getActiveJobCount(techName) {
    return tickets.filter(
      (t) =>
        t.assignedTo === techName &&
        (t.status === 'Assigned' || t.status === 'In Repair')
    ).length;
  }

  function getSuggestedTechnician(ticket) {
    if (!ticket) return null;
    const ranked = [...myTechnicians].sort((a, b) => {
      const aMatch = a.skill === ticket.skill ? 0 : 1;
      const bMatch = b.skill === ticket.skill ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return getActiveJobCount(a.name) - getActiveJobCount(b.name);
    });

    const chosen = ranked[0];
    const jobs = getActiveJobCount(chosen.name);
    const jobText = jobs === 0 ? 'no active jobs' : `${jobs} active job${jobs > 1 ? 's' : ''}`;
    return {
      ...chosen,
      reason: `${chosen.skill} skills, ${jobText}`,
    };
  }

  const suggestedTech = getSuggestedTechnician(activeTicket);

  function getMachineTicket(machineId) {
    return tickets.find(
      (t) => t.machineId === machineId && t.status !== 'Fixed'
    );
  }

  return (
    <main className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Supervisor Dispatch — {session.username}</h1>
          <p className="page-subtitle">
            Live readings for your 10 assigned machines ({myMachines[0]?.id} to{' '}
            {myMachines[myMachines.length - 1]?.id}) and 4 technicians.
          </p>
        </div>
      </div>

      <div className="supervisor-grid">
        <section className="table-card" aria-label="Supervisor machines">
          <div className="table-scroll">
            <table className="data-table supervisor-machine-table">
              <thead>
                <tr>
                  <th scope="col" className="supervisor-machine-name">Machine</th>
                  <th scope="col" className="supervisor-machine-fault">Machine Fault</th>
                  <th scope="col" className="supervisor-machine-status">Status</th>
                  <th>Technician</th>
                  <th>Temp</th>
                  <th>Time</th>
                  <th>Consumption</th>
                </tr>
              </thead>
              <tbody>
                {myMachines.map((m) => {
                  const ticket = getMachineTicket(m.id);
                  const isAlertRow = m.status === 'Alert';
                  const isSelected = activeTicket && ticket && activeTicket.id === ticket.id;

                  return (
                    <tr
                      key={m.id}
                      className={`${isSelected ? 'row-selected' : isAlertRow ? 'row-alert' : ''}`}
                    >
                      <td>
                        <strong>{m.id}</strong> <span className="supervisor-machine-label">{m.name}</span>
                      </td>
                      <td className="supervisor-machine-fault">{countMachineFaults(m, tickets)}</td>
                      <td className="supervisor-machine-status">
                        {m.status === 'Replacement Needed' ? (
                          <button
                            type="button"
                            className="btn btn-replacement"
                            aria-haspopup="dialog"
                            aria-label={`New: replacement details for ${m.id}`}
                            onClick={() => {
                              setReplacementMachineId(m.id);
                              replacementDialog.current.showModal();
                            }}
                          >
                            New
                          </button>
                        ) : (
                          <StatusChip status={m.status} />
                        )}
                      </td>
                      <td>
                        {m.status === 'Replacement Needed' ? (
                          <span className="muted-text">—</span>
                        ) : ticket?.status === 'Alert' || ticket?.status === 'Not Fixed' ? (
                          <button
                            type="button"
                            className={`btn ${ticket.status === 'Alert' ? 'btn-primary' : 'btn-secondary'}`}
                            style={{ minHeight: 36, padding: '0 12px', fontSize: 13 }}
                            onClick={() => {
                              setSelectedTicketId(ticket.id);
                              triggerWorkflow({
                                role: 'supervisor',
                                username: session.username,
                                action: 'select_alert',
                                tickets,
                                machines,
                                extra: {
                                  machineId: m.id,
                                  ticketId: ticket.id,
                                  problem: ticket.problem,
                                },
                              });
                            }}
                          >
                            {ticket.status === 'Not Fixed' ? 'Not Fixed' : 'Assign'}
                          </button>
                        ) : ticket?.assignedTo ? (
                          <StatusChip status="Assigned" label={ticket.assignedTo} />
                        ) : (
                          <span className="muted-text">—</span>
                        )}
                      </td>
                      <td>{m.temp.toFixed(1)} °C</td>
                      <td>{m.time}</td>
                      <td>{m.energy.toFixed(1)} kWh</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <dialog ref={replacementDialog} className="card supervisor-replacement-dialog" aria-labelledby="replacement-title">
          <h2 id="replacement-title">Replacement needed</h2>
          {replacementMachine && (
            <p>
              {replacementMachine.id} — {replacementMachine.name} has recorded {countMachineFaults(replacementMachine, tickets)} faults and is no longer assignable for repair.
            </p>
          )}
          <form method="dialog">
            <button type="submit" className="btn btn-secondary">Close</button>
          </form>
        </dialog>

        <aside className="side-stack">
          <section className="card" aria-label="Dispatch panel">
            <h2 style={{ fontSize: 18, marginBottom: 12 }}>Dispatch</h2>

            {activeTicket && suggestedTech ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <div className="muted-text">Machine</div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>
                    {activeTicket.machineId} — {activeTicket.machineName}
                  </div>
                </div>

                <div>
                  <div className="muted-text">Problem</div>
                  <div className="red-text" style={{ fontSize: 15 }}>
                    {activeTicket.problem} ({activeTicket.faultyPart})
                  </div>
                </div>

                {activeTicket.status === 'Not Fixed' && <StatusChip status="Not Fixed" />}

                <div
                  style={{
                    backgroundColor: '#F7F9F8',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: 12,
                  }}
                >
                  <div className="muted-text" style={{ marginBottom: 4 }}>
                    Suggested technician
                  </div>
                  <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <UserCheck size={16} aria-hidden="true" style={{ color: 'var(--teal)' }} />
                    <span>{suggestedTech.name}</span>
                  </div>
                  <div className="muted-text" style={{ marginTop: 2 }}>
                    {suggestedTech.reason}
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-primary btn-full"
                  onClick={async () => {
                    if (!await assignTicket({
                      ticketId: activeTicket.id,
                      technicianName: suggestedTech.name,
                      supervisorName: session.username,
                    })) return;
                    triggerWorkflow({
                      role: 'supervisor',
                      username: session.username,
                      action: 'assign_technician',
                      tickets: useOpsStore.getState().tickets,
                      machines,
                      extra: {
                        machineId: activeTicket.machineId,
                        technician: suggestedTech.name,
                      },
                    });
                  }}
                >
                  {activeTicket.status === 'Not Fixed' ? 'Reassign' : 'Assign'} {suggestedTech.name}
                </button>
              </div>
            ) : (
              <p className="muted-text">
                No unassigned alerts in your group right now. Assigned jobs are shown in the table.
              </p>
            )}
          </section>

          <section className="card" aria-label="My technicians">
            <h2 style={{ fontSize: 18, marginBottom: 12 }}>My technicians</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {myTechnicians.map((tech) => {
                const jobs = getActiveJobCount(tech.name);
                return (
                  <div
                    key={tech.name}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>{tech.name}</div>
                      <div className="muted-text">{tech.skill}</div>
                    </div>
                    <span className={`chip ${jobs > 0 ? 'chip-blue' : 'chip-neutral'}`}>
                      <Wrench size={13} aria-hidden="true" />
                      <span>
                        {jobs} active {jobs === 1 ? 'job' : 'jobs'}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}
