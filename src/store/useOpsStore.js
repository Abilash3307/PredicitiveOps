import { create } from 'zustand';
import {
  PROBLEMS,
  REPLACEMENT_FAULT_COUNT,
  SUPERVISORS,
  TARGET_ALERTS_PER_SUPERVISOR,
  countMachineFaults,
  createInitialState,
  formatTime,
} from '../data/seedData';

const STORAGE_KEY = 'predictiveops_store_v1';
const ALERT_DELAY_MS = 20000;

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.machines) || parsed.machines.length !== 20) {
      return createInitialState();
    }
    const machines = parsed.machines.map((m) => ({
      ...m,
      parts: Array.isArray(m.parts)
        ? m.parts.map((p) => ({
            ...p,
            maxLevel: 10,
            stock: p.maxLevel === 50 && p.stock === 50 ? 10 : Math.min(p.stock, 10),
          }))
        : [],
    }));
    return { ...parsed, machines };
  } catch {
    return createInitialState();
  }
}

function persistState(state) {
  try {
    const snapshot = {
      machines: state.machines,
      tickets: state.tickets,
      orders: state.orders,
      events: state.events,
      nextAlertAt: state.nextAlertAt,
      lastAlertMeta: state.lastAlertMeta,
      ticketSeq: state.ticketSeq,
      orderSeq: state.orderSeq,
      eventSeq: state.eventSeq,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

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

const initialState = loadPersistedState();
persistState(initialState);

let simulationIntervalId = null;
let storageListenerAttached = false;

export const useOpsStore = create((set, get) => ({
  ...initialState,
  webhookState: {
    status: 'idle', // 'idle' | 'sending' | 'connected' | 'error'
    httpStatus: null,
    lastAction: '',
    lastTime: '',
  },

  setWebhookState: (partial) =>
    set((state) => ({
      webhookState: {
        ...state.webhookState,
        ...partial,
      },
    })),

  startSimulation: () => {
    if (!storageListenerAttached && typeof window !== 'undefined') {
      storageListenerAttached = true;
      window.addEventListener('storage', (e) => {
        if (e.key === STORAGE_KEY && e.newValue) {
          try {
            const incoming = JSON.parse(e.newValue);
            if (incoming && Array.isArray(incoming.machines)) {
              set(incoming);
            }
          } catch {
            // Ignore malformed storage updates
          }
        }
      });
    }

    if (simulationIntervalId !== null) return;
    simulationIntervalId = setInterval(() => {
      get().tick();
    }, 1000);
  },

  tick: () => {
    const now = Date.now();
    const nowStr = formatTime(new Date(now));

    set((state) => {
      let ticketSeq = state.ticketSeq;
      let eventSeq = state.eventSeq;
      const newEvents = [];
      let tickets = state.tickets.map((t) => ({ ...t }));
      let orders = state.orders.map((o) => ({ ...o }));
      const nextAlertAt = { ...state.nextAlertAt };
      const lastAlertMeta = { ...state.lastAlertMeta };

      // 1. Update all 20 machines every second & handle manager timers
      let machines = state.machines.map((m) => {
        const temp =
          m.status === 'Alert'
            ? nudgeValue(m.temp, 86.0, 97.5, 1.1)
            : nudgeValue(m.temp, 50.0, 80.0, 1.3);
        const energy = nudgeValue(m.energy, 10.0, 60.0, 1.4);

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

        return {
          ...m,
          temp,
          energy,
          time: nowStr,
          parts,
        };
      });

      for (const supervisor of SUPERVISORS) {
        const groupMachines = machines.filter((m) => m.supervisor === supervisor);
        const alertCount = groupMachines.filter((m) => m.status === 'Alert').length;
        if (alertCount >= TARGET_ALERTS_PER_SUPERVISOR) continue;

        nextAlertAt[supervisor] ??= now + ALERT_DELAY_MS;
        if (now >= nextAlertAt[supervisor]) {
          const healthyMachines = groupMachines.filter((m) => m.status === 'Good');
          if (healthyMachines.length === 0) continue;

          const lastMeta = lastAlertMeta[supervisor] || {};
          const candidateMachines = healthyMachines.filter((m) => m.id !== lastMeta.machineId);
          const chosenMachine =
            candidateMachines[Math.floor(Math.random() * candidateMachines.length)] ||
            healthyMachines[0];

          const candidateProblems = PROBLEMS.filter(
            (p) => p.problem !== lastMeta.problem
          );
          const chosenProblem =
            candidateProblems[Math.floor(Math.random() * candidateProblems.length)] || PROBLEMS[0];
          const faultCount = countMachineFaults(chosenMachine, tickets) + 1;
          const needsReplacement = faultCount >= REPLACEMENT_FAULT_COUNT;

          machines = machines.map((m) =>
            m.id === chosenMachine.id
              ? {
                  ...m,
                  status: needsReplacement ? 'Replacement Needed' : 'Alert',
                  temp: needsReplacement ? m.temp : Number((87.2 + Math.random() * 6.5).toFixed(1)),
                }
              : m
          );

          const newTicket = {
            id: `T-${ticketSeq++}`,
            machineId: chosenMachine.id,
            machineName: chosenMachine.name,
            problem: chosenProblem.problem,
            faultyPart: chosenProblem.faultyPart,
            skill: chosenProblem.skill,
            supervisor,
            status: needsReplacement ? 'New' : 'Alert',
            assignedTo: null,
            assignedTime: null,
            createdAt: nowStr,
          };
          tickets = [newTicket, ...tickets];

          nextAlertAt[supervisor] = alertCount + Number(!needsReplacement) < TARGET_ALERTS_PER_SUPERVISOR
            ? now + ALERT_DELAY_MS
            : null;
          lastAlertMeta[supervisor] = {
            machineId: chosenMachine.id,
            problem: chosenProblem.problem,
          };

          newEvents.push({
            id: `EV-${eventSeq++}`,
            who: 'System',
            role: 'System',
            action: needsReplacement
              ? `Replacement needed after ${faultCount} faults`
              : `Alert raised: ${chosenProblem.problem} (${chosenProblem.faultyPart})`,
            machineId: chosenMachine.id,
            time: nowStr,
          });
        }
      }

      const events =
        newEvents.length > 0
          ? [...newEvents.reverse(), ...state.events].slice(0, 120)
          : state.events;

      const nextState = {
        machines,
        tickets,
        orders,
        events,
        nextAlertAt,
        lastAlertMeta,
        ticketSeq,
        orderSeq: state.orderSeq,
        eventSeq,
      };
      persistState({ ...state, ...nextState });
      return nextState;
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
      persistState({ ...state, ...nextState });
      return nextState;
    });
  },

  assignTicket: ({ ticketId, technicianName, supervisorName }) => {
    const nowStr = formatTime();
    set((state) => {
      const target = state.tickets.find((t) => t.id === ticketId);
      if (!target || (target.status !== 'Alert' && target.status !== 'Not Fixed')) return state;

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
      persistState({ ...state, ...nextState });
      return nextState;
    });
  },

  acceptTicket: ({ ticketId, technicianName }) => {
    const nowStr = formatTime();
    set((state) => {
      const target = state.tickets.find((t) => t.id === ticketId);
      if (!target || target.status !== 'Assigned') return state;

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
      persistState({ ...state, ...nextState });
      return nextState;
    });
  },

  completeRepair: ({ ticketId, technicianName }) => {
    const now = Date.now();
    const nowStr = formatTime(new Date(now));
    set((state) => {
      const target = state.tickets.find((t) => t.id === ticketId);
      if (!target || target.status !== 'In Repair') return state;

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

      const nextAlertAt = {
        ...state.nextAlertAt,
        [target.supervisor]: state.nextAlertAt[target.supervisor] ?? now + ALERT_DELAY_MS,
      };

      const event = {
        id: `EV-${state.eventSeq}`,
        who: technicianName,
        role: 'Technician',
        action: `Completed repair of ${target.faultyPart} (status Fixed)`,
        machineId: target.machineId,
        time: nowStr,
      };

      const nextState = {
        machines,
        tickets,
        nextAlertAt,
        events: [event, ...state.events].slice(0, 120),
        eventSeq: state.eventSeq + 1,
      };
      persistState({ ...state, ...nextState });
      return nextState;
    });
  },

  markRepairNotFixed: ({ ticketId, technicianName }) => {
    const nowStr = formatTime();
    set((state) => {
      const target = state.tickets.find((t) => t.id === ticketId);
      if (!target || target.status !== 'In Repair') return state;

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

      const nextState = {
        tickets,
        events: [event, ...state.events].slice(0, 120),
        eventSeq: state.eventSeq + 1,
      };
      persistState({ ...state, ...nextState });
      return nextState;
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
      persistState({ ...state, ...nextState });
      return nextState;
    });
  },
}));
