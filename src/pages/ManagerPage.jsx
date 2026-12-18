import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useOpsStore } from '../store/useOpsStore';
import { StatusChip } from '../components/StatusChip';
import { triggerWorkflow } from '../api/workflowWebhook';

function getCardChipProps(machine) {
  const lowParts = machine.parts.filter((p) => p.stock <= p.reorderLevel);

  if (machine.accessMode === 'Denied') {
    return {
      status: lowParts.length > 0 ? 'Low' : 'Good',
      label: `${lowParts.length} ${lowParts.length === 1 ? 'part' : 'parts'} low, no order will be placed`,
    };
  }

  const orderedParts = machine.parts.filter((p) => p.orderStatus === 'Ordered');
  if (orderedParts.length > 0) {
    const qty = orderedParts.reduce((sum, p) => sum + p.orderedQty, 0);
    return {
      status: 'Ordered',
      label: `Ordering ${qty} parts, delivery in 5 seconds`,
    };
  }

  const deliveredParts = machine.parts.filter((p) => p.orderStatus === 'Delivered');
  if (deliveredParts.length > 0) {
    const qty = deliveredParts.reduce((sum, p) => sum + p.orderedQty, 0);
    return {
      status: 'Delivered',
      label: `Delivered ${qty} parts, stock now at max`,
    };
  }

  return {
    status: 'Good',
    label: 'Stock at max, nothing more to order',
  };
}

function getPartResult(machine, part) {
  if (machine.accessMode === 'Denied') {
    if (part.stock <= part.reorderLevel) {
      return { text: 'Low, not ordered', isRed: true };
    }
    return { text: 'Sufficient, not ordered', isRed: false };
  }

  if (part.orderStatus === 'Ordered') {
    return { text: `Ordered ${part.orderedQty}, arriving`, isRed: false };
  }
  if (part.orderStatus === 'Delivered') {
    return { text: `Delivered ${part.orderedQty}`, isRed: false };
  }
  if (part.orderStatus === 'Skipped') {
    return { text: 'Skipped, already at max', isRed: false };
  }
  return { text: 'Above 6, not ordered', isRed: false };
}

export function ManagerPage({ session }) {
  const machines = useOpsStore((s) => s.machines);
  const toggleMachineAccess = useOpsStore((s) => s.toggleMachineAccess);

  const [collapsedMap, setCollapsedMap] = useState({});

  function toggleCollapse(machineId) {
    setCollapsedMap((prev) => ({ ...prev, [machineId]: !prev[machineId] }));
  }

  return (
    <main className="page-container">
      <div className="page-header">
        <div>
          <h1 className="page-title">Spare parts prediction</h1>
          <p className="page-subtitle">
            Each machine has one switch. Denied: no order is placed. Access: parts at stock 6 or
            below are bought automatically up to the maximum of 10. Parts above 6 are never ordered.
          </p>
        </div>
      </div>

      <section className="machine-cards-stack" aria-label="Spare parts per machine">
        {machines.map((machine) => {
          const chip = getCardChipProps(machine);
          const isAccess = machine.accessMode === 'Access';
          const isCollapsed = !!collapsedMap[machine.id];

          return (
            <article key={machine.id} className="card">
              <div className="manager-card-header">
                <div className="manager-card-title-row">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ minHeight: 36, padding: '0 10px' }}
                    aria-expanded={!isCollapsed}
                    aria-label={isCollapsed ? `Expand ${machine.name}` : `Collapse ${machine.name}`}
                    onClick={() => toggleCollapse(machine.id)}
                  >
                    {isCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                  </button>
                  <h2 style={{ fontSize: 18 }}>
                    {machine.id} — {machine.name}
                  </h2>
                  <StatusChip status={chip.status} label={chip.label} />
                </div>

                <div className="switch-control">
                  <span className={`switch-label ${!isAccess ? 'active-denied' : ''}`}>
                    Denied
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isAccess}
                    aria-label={`Parts order access for ${machine.id} ${machine.name}`}
                    className="switch-btn"
                    onClick={async () => {
                      if (!await toggleMachineAccess({
                        machineId: machine.id,
                        managerName: session.username,
                      })) return;
                      const state = useOpsStore.getState();
                      const updated = state.machines.find((m) => m.id === machine.id);
                      triggerWorkflow({
                        role: 'manager',
                        username: session.username,
                        action: 'toggle_parts_access',
                        tickets: state.tickets,
                        machines: state.machines,
                        extra: {
                          machineId: machine.id,
                          machineName: machine.name,
                          accessMode: updated?.accessMode || (isAccess ? 'Denied' : 'Access'),
                        },
                      });
                    }}
                  >
                    <span className="switch-thumb" aria-hidden="true" />
                  </button>
                  <span className={`switch-label ${isAccess ? 'active-access' : ''}`}>
                    Access
                  </span>
                </div>
              </div>

              {!isCollapsed && (
                <div className="table-scroll" style={{ marginTop: 16 }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Part</th>
                        <th>Stock</th>
                        <th>Reorder at</th>
                        <th>Max</th>
                        <th>Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {machine.parts.map((part) => {
                        const result = getPartResult(machine, part);
                        const showRedStock =
                          machine.accessMode === 'Denied' && part.stock <= part.reorderLevel;

                        const stockDisplay =
                          isAccess &&
                          part.orderStatus === 'Delivered' &&
                          part.previousStock !== null
                            ? `${part.stock} (was ${part.previousStock})`
                            : part.stock;

                        return (
                          <tr key={part.id}>
                            <td>
                              <strong>{part.name}</strong>
                            </td>
                            <td className={showRedStock ? 'red-text' : ''}>{stockDisplay}</td>
                            <td>{part.reorderLevel}</td>
                            <td>{part.maxLevel}</td>
                            <td className={result.isRed ? 'red-text' : ''}>{result.text}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          );
        })}
      </section>
    </main>
  );
}
