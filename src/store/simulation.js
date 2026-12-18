import {
  PROBLEMS,
  REPLACEMENT_FAULT_COUNT,
  TECHNICIANS,
  countMachineFaults,
  findMatchingTechnician,
  formatTime,
} from '../data/seedData.js';

function nudgeValue(current, min, max, maxStep) {
  let delta = (Math.random() * 2 - 1) * maxStep;
  if (Math.abs(delta) < 0.2) {
    delta = delta >= 0 ? 0.3 : -0.3;
  }
  let next = Number((current + delta).toFixed(1));
  if (next > max) {
    next = Number((max - Math.random() * (maxStep * 0.8) - 0.1).toFixed(1));
  } else if (next < min) {
    next = Number((min + Math.random() * (maxStep * 0.8) + 0.1).toFixed(1));
  }
  if (next === current) {
    next = current + 0.2 <= max ? Number((current + 0.2).toFixed(1)) : Number((current - 0.2).toFixed(1));
  }
  return next;
}

export function updateTelemetry(machines) {
  const time = formatTime();
  return machines.map((machine) => ({
    ...machine,
    temp: machine.status === 'Alert'
      ? nudgeValue(machine.temp, 86, 97.5, 1.1)
      : nudgeValue(machine.temp, 50, 80, 1.3),
    energy: nudgeValue(machine.energy, 10, 60, 1.4),
    time,
  }));
}

function raiseFollowUpAlert(state, previousTicket, time) {
  const { supervisor } = previousTicket;
  const healthy = state.machines.filter((machine) =>
    machine.supervisor === supervisor && machine.id !== previousTicket.machineId && machine.status === 'Good'
  );
  const repairable = healthy.filter((machine) => countMachineFaults(machine, state.tickets) + 1 < REPLACEMENT_FAULT_COUNT);
  const choices = repairable.length ? repairable : healthy;
  const machine = choices[Math.floor(Math.random() * choices.length)];
  if (!machine) return state;

  const faultCount = countMachineFaults(machine, state.tickets) + 1;
  const needsReplacement = faultCount >= REPLACEMENT_FAULT_COUNT;
  const alternatives = PROBLEMS.filter((problem) => problem.problem !== previousTicket.problem);
  const available = alternatives.filter((problem) => {
    const technician = findMatchingTechnician(supervisor, problem.skill);
    return technician && !state.tickets.some((ticket) =>
      ticket.assignedTo === technician.name && (ticket.status === 'Assigned' || ticket.status === 'In Repair')
    );
  });
  const problems = available.length ? available : alternatives;
  const problem = problems[Math.floor(Math.random() * problems.length)];
  const technician = needsReplacement ? null : findMatchingTechnician(supervisor, problem.skill);
  const ticket = {
    id: `T-${state.ticketSeq}`,
    machineId: machine.id,
    machineName: machine.name,
    ...problem,
    supervisor,
    status: needsReplacement ? 'New' : technician ? 'Assigned' : 'Alert',
    assignedTo: technician?.name ?? null,
    assignedTime: technician ? time : null,
    createdAt: time,
  };
  const event = {
    id: `EV-${state.eventSeq}`,
    who: 'System',
    role: 'System',
    action: needsReplacement
      ? `Replacement needed after ${faultCount} faults`
      : `Alert raised: ${problem.problem}${technician ? `; assigned to ${technician.name}` : ''}`,
    machineId: machine.id,
    time,
  };
  return {
    ...state,
    machines: state.machines.map((item) => item.id === machine.id ? {
      ...item,
      status: needsReplacement ? 'Replacement Needed' : 'Alert',
      temp: needsReplacement ? item.temp : Number((87.2 + Math.random() * 6.5).toFixed(1)),
    } : item),
    tickets: [ticket, ...state.tickets],
    events: [event, ...state.events].slice(0, 120),
    ticketSeq: state.ticketSeq + 1,
    eventSeq: state.eventSeq + 1,
  };
}

const simulationActions = (set) => ({
  advanceOrders: () => {
    const now = Date.now();
    const nowStr = formatTime(new Date(now));

    set((state) => {
      let eventSeq = state.eventSeq;
      const newEvents = [];
      let orders = state.orders;
      const machines = state.machines.map((m) => {

        let parts = m.parts;
        if (m.accessMode === 'Access') {
          let partsChanged = false;
          parts = m.parts.map((part) => {
            if (part.orderStatus === 'Ordered' && part.orderDeliverAt && now >= part.orderDeliverAt) {
              partsChanged = true;
              const prev = part.stock;
              orders = orders.map((o) =>
                o.machineId === m.id && o.partId === part.id && o.status === 'Ordered'
                  ? { ...o, status: 'Delivered', time: nowStr }
                  : o
              );
              newEvents.push({
                id: `EV-${eventSeq++}`,
                who: 'System',
                role: 'Manager',
                action: `Delivered ${part.orderedQty} ${part.name} (stock ${part.maxLevel}, was ${prev})`,
                machineId: m.id,
                time: nowStr,
              });
              return {
                ...part,
                previousStock: prev,
                stock: part.maxLevel,
                orderStatus: 'Delivered',
              };
            }
            if (part.orderStatus === 'Delivered' && part.orderSkipAt && now >= part.orderSkipAt) {
              partsChanged = true;
              orders = orders.map((o) =>
                o.machineId === m.id && o.partId === part.id && o.status === 'Delivered'
                  ? { ...o, status: 'Skipped', time: nowStr }
                  : o
              );
              newEvents.push({
                id: `EV-${eventSeq++}`,
                who: 'System',
                role: 'Manager',
                action: `Skipped ${part.name}, already at max (${part.maxLevel})`,
                machineId: m.id,
                time: nowStr,
              });
              return {
                ...part,
                orderStatus: 'Skipped',
              };
            }
            return part;
          });
          if (!partsChanged) {
            parts = m.parts;
          }
        }

        return parts === m.parts ? m : { ...m, parts };
      });

      if (newEvents.length === 0) return state;
      return {
        machines,
        orders,
        events: [...newEvents.reverse(), ...state.events].slice(0, 120),
        eventSeq,
      };
    });
  },

  recordEvent: ({ who, role, action, machineId = '-' }) => {
    const nowStr = formatTime();
    set((state) => {
      const event = {
        id: `EV-${state.eventSeq}`,
        who,
        role,
        action,
        machineId,
        time: nowStr,
      };
      const nextState = {
        events: [event, ...state.events].slice(0, 120),
        eventSeq: state.eventSeq + 1,
      };
      return nextState;
    });
  },

  assignTicket: ({ ticketId, technicianName, supervisorName }) => {
    const nowStr = formatTime();
    set((state) => {
      const target = state.tickets.find((t) => t.id === ticketId);
      if (!target || target.supervisor !== supervisorName || (target.status !== 'Alert' && target.status !== 'Not Fixed')) return state;
      if (!TECHNICIANS.some((technician) => technician.name === technicianName && technician.supervisor === supervisorName)) return state;

      const tickets = state.tickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status: 'Assigned',
              assignedTo: technicianName,
              assignedTime: nowStr,
            }
          : t
      );

      const event = {
        id: `EV-${state.eventSeq}`,
        who: supervisorName,
        role: 'Supervisor',
        action: `Assigned ${target.problem} to ${technicianName}`,
        machineId: target.machineId,
        time: nowStr,
      };

      const nextState = {
        tickets,
        events: [event, ...state.events].slice(0, 120),
        eventSeq: state.eventSeq + 1,
      };
      return nextState;
    });
  },

  acceptTicket: ({ ticketId, technicianName }) => {
    const nowStr = formatTime();
    set((state) => {
      const target = state.tickets.find((t) => t.id === ticketId);
      if (!target || target.status !== 'Assigned' || target.assignedTo !== technicianName) return state;

      const tickets = state.tickets.map((t) =>
        t.id === ticketId ? { ...t, status: 'In Repair' } : t
      );

      const event = {
        id: `EV-${state.eventSeq}`,
        who: technicianName,
        role: 'Technician',
        action: `Accepted repair for ${target.faultyPart}`,
        machineId: target.machineId,
        time: nowStr,
      };

      const nextState = {
        tickets,
        events: [event, ...state.events].slice(0, 120),
        eventSeq: state.eventSeq + 1,
      };
      return nextState;
    });
  },

  completeRepair: ({ ticketId, technicianName }) => {
    const nowStr = formatTime();
    set((state) => {
      const target = state.tickets.find((t) => t.id === ticketId);
      if (!target || target.status !== 'In Repair' || target.assignedTo !== technicianName) return state;

      const tickets = state.tickets.map((t) =>
        t.id === ticketId ? { ...t, status: 'Fixed', fixedTime: nowStr } : t
      );

      const machines = state.machines.map((m) =>
        m.id === target.machineId
          ? {
              ...m,
              status: 'Good',
              temp: Number((62 + Math.random() * 10).toFixed(1)),
            }
          : m
      );

      const event = {
        id: `EV-${state.eventSeq}`,
        who: technicianName,
        role: 'Technician',
        action: `Completed repair of ${target.faultyPart} (status Fixed)`,
        machineId: target.machineId,
        time: nowStr,
      };

      return raiseFollowUpAlert({
        ...state,
        machines,
        tickets,
        events: [event, ...state.events].slice(0, 120),
        eventSeq: state.eventSeq + 1,
      }, target, nowStr);
    });
  },

  markRepairNotFixed: ({ ticketId, technicianName }) => {
    const nowStr = formatTime();
    set((state) => {
      const target = state.tickets.find((t) => t.id === ticketId);
      if (!target || target.status !== 'In Repair' || target.assignedTo !== technicianName) return state;

      const tickets = state.tickets.map((t) =>
        t.id === ticketId ? { ...t, status: 'Not Fixed', notFixedTime: nowStr } : t
      );

      const event = {
        id: `EV-${state.eventSeq}`,
        who: technicianName,
        role: 'Technician',
        action: `Marked repair Not Fixed for ${target.faultyPart} (needs re-dispatch)`,
        machineId: target.machineId,
        time: nowStr,
      };

      return raiseFollowUpAlert({
        ...state,
        tickets,
        events: [event, ...state.events].slice(0, 120),
        eventSeq: state.eventSeq + 1,
      }, target, nowStr);
    });
  },

  toggleMachineAccess: ({ machineId, managerName }) => {
    const now = Date.now();
    const nowStr = formatTime(new Date(now));

    set((state) => {
      const machine = state.machines.find((m) => m.id === machineId);
      if (!machine) return state;

      let orderSeq = state.orderSeq;
      let orders = [...state.orders];
      let machines;
      let eventAction = '';

      if (machine.accessMode === 'Denied') {
        let totalOrdered = 0;
        const newOrders = [];

        const updatedParts = machine.parts.map((part) => {
          const alreadyHasOrder =
            part.orderStatus === 'Ordered' ||
            orders.some(
              (o) =>
                o.machineId === machine.id &&
                o.partId === part.id &&
                o.status === 'Ordered'
            );

          if (part.stock <= part.reorderLevel && !alreadyHasOrder) {
            const qty = part.maxLevel - part.stock;
            totalOrdered += qty;
            newOrders.push({
              id: `ORD-${orderSeq++}`,
              machineId: machine.id,
              machineName: machine.name,
              partId: part.id,
              partName: part.name,
              qty,
              status: 'Ordered',
              time: nowStr,
            });
            return {
              ...part,
              orderStatus: 'Ordered',
              orderedQty: qty,
              previousStock: part.stock,
              orderStartedAt: now,
              orderDeliverAt: now + 5000,
              orderSkipAt: now + 10000,
            };
          }

          return {
            ...part,
            orderStatus: null,
            orderedQty: 0,
          };
        });

        orders = [...newOrders, ...orders];
        machines = state.machines.map((m) =>
          m.id === machineId ? { ...m, accessMode: 'Access', parts: updatedParts } : m
        );

        eventAction =
          totalOrdered > 0
            ? `Switched to Access: ordered ${totalOrdered} low spare parts`
            : 'Switched to Access: all parts above reorder level 6';
      } else {
        // Switching back to Denied cancels pending orders and resets the card
        orders = orders.filter(
          (o) => !(o.machineId === machineId && o.status === 'Ordered')
        );

        const resetParts = machine.parts.map((part) => ({
          ...part,
          orderStatus: null,
          orderedQty: 0,
          previousStock: null,
          orderStartedAt: null,
          orderDeliverAt: null,
          orderSkipAt: null,
        }));

        machines = state.machines.map((m) =>
          m.id === machineId ? { ...m, accessMode: 'Denied', parts: resetParts } : m
        );

        eventAction = 'Switched to Denied: cancelled pending orders and reset card';
      }

      const event = {
        id: `EV-${state.eventSeq}`,
        who: managerName,
        role: 'Manager',
        action: eventAction,
        machineId,
        time: nowStr,
      };

      const nextState = {
        machines,
        orders,
        orderSeq,
        events: [event, ...state.events].slice(0, 120),
        eventSeq: state.eventSeq + 1,
      };
      return nextState;
    });
  },
});

export function runSimulationAction(state, action, args) {
  const actions = simulationActions((update) => {
    const next = update(state);
    if (next !== state) state = { ...state, ...next };
  });
  actions[action](args);
  return state;
}
