import { and, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/netlify-db';
import { opsSimulation } from '../../db/schema.ts';
import { createInitialState } from '../../src/data/seedData.js';
import { runSimulationAction } from '../../src/store/simulation.js';

const db = drizzle();
const simulationId = 1;
const actionFields = {
  recordEvent: ['who', 'role', 'action', 'machineId'],
  assignTicket: ['ticketId', 'technicianName', 'supervisorName'],
  acceptTicket: ['ticketId', 'technicianName'],
  completeRepair: ['ticketId', 'technicianName'],
  markRepairNotFixed: ['ticketId', 'technicianName'],
  toggleMachineAccess: ['machineId', 'managerName'],
};

function respond(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

async function readSimulation() {
  const [current] = await db.select().from(opsSimulation).where(eq(opsSimulation.id, simulationId));
  if (current) return current;
  await db.insert(opsSimulation).values({ id: simulationId, snapshot: createInitialState() }).onConflictDoNothing();
  const [seeded] = await db.select().from(opsSimulation).where(eq(opsSimulation.id, simulationId));
  return seeded;
}

export default async function handler(request) {
  if (!['GET', 'POST'].includes(request.method)) return respond({ error: 'Method not allowed' }, 405);
  let action;
  let args;
  if (request.method === 'POST') {
    if (!request.headers.get('content-type')?.startsWith('application/json')) {
      return respond({ error: 'Expected JSON' }, 415);
    }
    const body = await request.json().catch(() => null);
    action = body?.action;
    args = body?.args;
    if (typeof action !== 'string' || !Object.hasOwn(actionFields, action) || !args ||
      actionFields[action].some((field) => !(action === 'recordEvent' && field === 'machineId' && args[field] === undefined) &&
        (typeof args[field] !== 'string' || !args[field].length || args[field].length > 160))) {
      return respond({ error: 'Invalid simulation action' }, 400);
    }
  }

  try {
    for (let attempt = 0; attempt < 8; attempt++) {
      const current = await readSimulation();
      const advanced = runSimulationAction(current.snapshot, 'advanceOrders');
      const snapshot = action ? runSimulationAction(advanced, action, args) : advanced;
      const applied = Boolean(action && snapshot !== advanced);
      if (snapshot === current.snapshot) return respond({ snapshot, revision: current.revision, applied });

      const [saved] = await db.update(opsSimulation)
        .set({ snapshot, revision: sql`${opsSimulation.revision} + 1` })
        .where(and(eq(opsSimulation.id, simulationId), eq(opsSimulation.revision, current.revision)))
        .returning({ revision: opsSimulation.revision });
      if (saved) return respond({ snapshot, revision: saved.revision, applied });
    }
    return respond({ error: 'Simulation is busy. Try again.' }, 503);
  } catch {
    return respond({ error: 'Shared simulation unavailable' }, 503);
  }
}
