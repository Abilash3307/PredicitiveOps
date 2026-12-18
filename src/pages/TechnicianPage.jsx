import { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Wrench, XCircle } from 'lucide-react';
import { REPAIR_STEPS } from '../data/seedData';
import { useOpsStore } from '../store/useOpsStore';
import { StatusChip } from '../components/StatusChip';
import { ArRepairViewport } from '../components/ArRepairViewport';
import { AiAssistance } from '../components/AiAssistance';
import { triggerWorkflow } from '../api/workflowWebhook';

export function TechnicianPage({ session }) {
  const machines = useOpsStore((s) => s.machines);
  const tickets = useOpsStore((s) => s.tickets);
  const acceptTicket = useOpsStore((s) => s.acceptTicket);
  const completeRepair = useOpsStore((s) => s.completeRepair);
  const markRepairNotFixed = useOpsStore((s) => s.markRepairNotFixed);

  const myTickets = tickets.filter((t) => t.assignedTo === session.username);

  const [selectedId, setSelectedId] = useState(null);
  const [stepIndex, setStepIndex] = useState(0);

  const selectedTicket =
    myTickets.find((t) => t.id === selectedId) ||
    myTickets.find((t) => t.status !== 'Fixed') ||
    myTickets[0] ||
    null;
  const selectedMachine = selectedTicket
    ? machines.find((m) => m.id === selectedTicket.machineId) || null
    : null;
  const steps = selectedTicket ? REPAIR_STEPS[selectedTicket.faultyPart] || [] : [];

  function handleSelectTicket(ticket) {
    setSelectedId(ticket.id);
    setStepIndex(0);
    triggerWorkflow({
      role: 'technician',
      username: session.username,
      action: 'open_ticket',
      tickets,
      machines,
      extra: {
        ticketId: ticket.id,
        machineId: ticket.machineId,
        faultyPart: ticket.faultyPart,
      },
    });
  }

  return (
    <main className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Hello, {session.username}</h1>
          <p className="page-subtitle">
            Only repairs assigned directly to you appear here.
          </p>
        </div>
      </div>

      {myTickets.length === 0 ? (
        <div className="section-stack">
          <section className="card" style={{ padding: '44px 24px', textAlign: 'center' }}>
            <h2 style={{ fontSize: 20, marginBottom: 8 }}>No assigned repairs yet</h2>
            <p className="muted-text">
              When your supervisor dispatches a machine alert to you, it will appear here within 1 to 2 seconds.
            </p>
          </section>

          <div className="tech-bottom-right-row">
            <div />
            <AiAssistance
              username={session.username}
              ticket={null}
              machine={null}
              stepIndex={0}
              steps={[]}
            />
          </div>
        </div>
      ) : (
        <div className="section-stack">
          <section className="table-card" aria-label="Assigned tickets">
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Machine ID</th>
                    <th>Name</th>
                    <th>Problem</th>
                    <th>Faulty Part</th>
                    <th>Assigned Time</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {myTickets.map((ticket) => {
                    const isSelected = selectedTicket?.id === ticket.id;
                    return (
                      <tr key={ticket.id} className={isSelected ? 'row-selected' : ''}>
                        <td>
                          <strong>{ticket.machineId}</strong>
                        </td>
                        <td>{ticket.machineName}</td>
                        <td className={ticket.status !== 'Fixed' ? 'red-text' : ''}>
                          {ticket.problem}
                        </td>
                        <td style={{ textTransform: 'capitalize' }}>{ticket.faultyPart}</td>
                        <td>{ticket.assignedTime || '—'}</td>
                        <td>
                          <StatusChip status={ticket.status} />
                        </td>
                        <td>
                          <button
                            type="button"
                            className={`btn ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                            style={{ minHeight: 36, padding: '0 12px', fontSize: 13 }}
                            onClick={() => handleSelectTicket(ticket)}
                          >
                            {isSelected ? 'Selected' : 'Open'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {selectedTicket && selectedTicket.status === 'Assigned' && (
            <div className="ar-grid">
              <section className="card" aria-label="Accept repair job">
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 16,
                  }}
                >
                  <div>
                    <div className="muted-text">Selected repair job</div>
                    <h2 style={{ fontSize: 20, marginTop: 4 }}>
                      {selectedTicket.machineId} — {selectedTicket.machineName}
                    </h2>
                    <p style={{ marginTop: 6 }}>
                      Faulty part:{' '}
                      <strong style={{ textTransform: 'capitalize', color: 'var(--red)' }}>
                        {selectedTicket.faultyPart}
                      </strong>{' '}
                      ({selectedTicket.problem})
                    </p>
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={async () => {
                      if (!await acceptTicket({
                        ticketId: selectedTicket.id,
                        technicianName: session.username,
                      })) return;
                      setStepIndex(0);
                      triggerWorkflow({
                        role: 'technician',
                        username: session.username,
                        action: 'accept_repair',
                        tickets: useOpsStore.getState().tickets,
                        machines,
                        extra: {
                          machineId: selectedTicket.machineId,
                          faultyPart: selectedTicket.faultyPart,
                        },
                      });
                    }}
                  >
                    <Wrench size={16} aria-hidden="true" />
                    <span>Accept</span>
                  </button>
                </div>
              </section>

              <AiAssistance
                username={session.username}
                ticket={selectedTicket}
                machine={selectedMachine}
                stepIndex={stepIndex}
                steps={steps}
              />
            </div>
          )}

          {selectedTicket && selectedTicket.status === 'In Repair' && (
            <section className="ar-grid" aria-label="AR repair guide">
              <ArRepairViewport
                faultyPart={selectedTicket.faultyPart}
                machineName={selectedTicket.machineName}
                stepNumber={stepIndex + 1}
                stepText={steps[stepIndex] || ''}
              />

              <div className="side-stack">
                <div className="card">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                    }}
                  >
                    <h2 style={{ fontSize: 18 }}>Repair steps</h2>
                    <StatusChip status="In Repair" />
                  </div>
                  <p className="muted-text" style={{ marginTop: 4, textTransform: 'capitalize' }}>
                    {selectedTicket.machineId} {selectedTicket.machineName} — {selectedTicket.faultyPart}
                  </p>

                  <ol className="step-list">
                    {steps.map((text, idx) => {
                      const isActive = idx === stepIndex;
                      const isDone = idx < stepIndex;
                      return (
                        <li
                          key={text}
                          className={`step-item ${isActive ? 'active' : isDone ? 'completed' : ''}`}
                        >
                          <span className="step-num">{idx + 1}</span>
                          <span>{text}</span>
                        </li>
                      );
                    })}
                  </ol>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={stepIndex === 0}
                      onClick={() => {
                        const prevIdx = Math.max(0, stepIndex - 1);
                        setStepIndex(prevIdx);
                        triggerWorkflow({
                          role: 'technician',
                          username: session.username,
                          action: 'repair_step_previous',
                          tickets,
                          machines,
                          extra: {
                            machineId: selectedTicket.machineId,
                            step: prevIdx + 1,
                            stepText: steps[prevIdx] || '',
                          },
                        });
                      }}
                    >
                      <ArrowLeft size={16} aria-hidden="true" />
                      <span>Previous</span>
                    </button>

                    {stepIndex < steps.length - 1 && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ flex: 1 }}
                        onClick={() => {
                          const nextIdx = Math.min(steps.length - 1, stepIndex + 1);
                          setStepIndex(nextIdx);
                          triggerWorkflow({
                            role: 'technician',
                            username: session.username,
                            action: 'repair_step_next',
                            tickets,
                            machines,
                            extra: {
                              machineId: selectedTicket.machineId,
                              step: nextIdx + 1,
                              stepText: steps[nextIdx] || '',
                            },
                          });
                        }}
                      >
                        <span>Next</span>
                        <ArrowRight size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {stepIndex === steps.length - 1 && (
                    <div
                      style={{
                        display: 'flex',
                        gap: 10,
                        flexWrap: 'wrap',
                        marginTop: 12,
                        paddingTop: 12,
                        borderTop: '1px solid var(--border)',
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-green"
                        style={{ flex: 1 }}
                        onClick={async () => {
                          if (!await completeRepair({
                            ticketId: selectedTicket.id,
                            technicianName: session.username,
                          })) return;
                          triggerWorkflow({
                            role: 'technician',
                            username: session.username,
                            action: 'repair_fixed',
                            tickets: useOpsStore.getState().tickets,
                            machines,
                            extra: {
                              machineId: selectedTicket.machineId,
                              faultyPart: selectedTicket.faultyPart,
                              result: 'fixed',
                            },
                          });
                        }}
                      >
                        <CheckCircle2 size={16} aria-hidden="true" />
                        <span>Fixed</span>
                      </button>

                      <button
                        type="button"
                        className="btn btn-red"
                        style={{ flex: 1 }}
                        onClick={async () => {
                          if (!await markRepairNotFixed({
                            ticketId: selectedTicket.id,
                            technicianName: session.username,
                          })) return;
                          triggerWorkflow({
                            role: 'technician',
                            username: session.username,
                            action: 'repair_not_fixed',
                            tickets: useOpsStore.getState().tickets,
                            machines,
                            extra: {
                              machineId: selectedTicket.machineId,
                              faultyPart: selectedTicket.faultyPart,
                              result: 'not_fixed',
                            },
                          });
                        }}
                      >
                        <XCircle size={16} aria-hidden="true" />
                        <span>Not Fixed</span>
                      </button>
                    </div>
                  )}
                </div>

                <AiAssistance
                  username={session.username}
                  ticket={selectedTicket}
                  machine={selectedMachine}
                  stepIndex={stepIndex}
                  steps={steps}
                />
              </div>
            </section>
          )}

          {selectedTicket && selectedTicket.status === 'Not Fixed' && (
            <div className="ar-grid">
              <section className="card" aria-label="Repair not fixed">
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    <h2 style={{ fontSize: 18 }}>
                      {selectedTicket.machineId} — {selectedTicket.machineName}
                    </h2>
                    <p className="muted-text" style={{ marginTop: 4 }}>
                      Marked Not Fixed at {selectedTicket.notFixedTime}. Returned to supervisor for re-dispatch.
                    </p>
                  </div>
                  <StatusChip status="Not Fixed" />
                </div>
              </section>

              <AiAssistance
                username={session.username}
                ticket={selectedTicket}
                machine={selectedMachine}
                stepIndex={stepIndex}
                steps={steps}
              />
            </div>
          )}

          {selectedTicket && selectedTicket.status === 'Fixed' && (
            <div className="ar-grid">
              <section className="card" aria-label="Repair completed">
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    <h2 style={{ fontSize: 18 }}>
                      {selectedTicket.machineId} — {selectedTicket.machineName}
                    </h2>
                    <p className="muted-text" style={{ marginTop: 4 }}>
                      Repair of {selectedTicket.faultyPart} completed at {selectedTicket.fixedTime}.
                    </p>
                  </div>
                  <StatusChip status="Fixed" />
                </div>
              </section>

              <AiAssistance
                username={session.username}
                ticket={selectedTicket}
                machine={selectedMachine}
                stepIndex={stepIndex}
                steps={steps}
              />
            </div>
          )}
        </div>
      )}
    </main>
  );
}
