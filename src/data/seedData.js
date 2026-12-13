export const TECHNICIANS = [
  { name: 'Nihaan', supervisor: 'Elango', skill: 'Mechanical' },
  { name: 'Vignesh', supervisor: 'Elango', skill: 'Pneumatics' },
  { name: 'Ashok', supervisor: 'Elango', skill: 'Electrical' },
  { name: 'Mukesh', supervisor: 'Elango', skill: 'Hydraulics' },
  { name: 'Sivan', supervisor: 'Selva', skill: 'Mechanical' },
  { name: 'Lokesh', supervisor: 'Selva', skill: 'Pneumatics' },
  { name: 'Dinesh', supervisor: 'Selva', skill: 'Electrical' },
  { name: 'Aravind', supervisor: 'Selva', skill: 'Hydraulics' },
];

export const PROBLEMS = [
  {
    problem: 'Bearing overheating',
    faultyPart: 'bearing housing',
    skill: 'Mechanical',
  },
  {
    problem: 'Pressure drop',
    faultyPart: 'pressure valve',
    skill: 'Pneumatics',
  },
  {
    problem: 'Hydraulic leak',
    faultyPart: 'hydraulic hose',
    skill: 'Hydraulics',
  },
  {
    problem: 'Motor overload',
    faultyPart: 'motor fuse',
    skill: 'Electrical',
  },
  {
    problem: 'Belt slipping',
    faultyPart: 'drive belt',
    skill: 'Mechanical',
  },
  {
    problem: 'Coolant failure',
    faultyPart: 'coolant pump',
    skill: 'Hydraulics',
  },
];

export const REPAIR_STEPS = {
  'bearing housing': [
    'Power down and lock out main breaker',
    'Remove the side safety guard panel',
    'Undo the four mounting flange bolts',
    'Replace bearing 6205 inside the housing',
    'Refit guard panel and run a test cycle',
  ],
  'pressure valve': [
    'Close the upstream air supply isolation valve',
    'Bleed residual line pressure via drain cock',
    'Unthread and remove the faulty pressure valve',
    'Install calibrated replacement valve with PTFE seal',
    'Restore air supply and verify steady pressure',
  ],
  'hydraulic hose': [
    'Shut down hydraulic power pack and relieve pressure',
    'Place a drip tray beneath the manifold port',
    'Disconnect damaged hydraulic hose end fittings',
    'Fit new braided high-pressure hose and torque nuts',
    'Top up hydraulic fluid and check for leaks',
  ],
  'motor fuse': [
    'Switch off main disconnect and lock out cabinet',
    'Verify zero voltage at motor starter terminals',
    'Open fuse carrier and extract blown motor fuse',
    'Insert rated replacement fuse and close carrier',
    'Re-energize circuit and monitor motor current',
  ],
  'drive belt': [
    'Isolate machine drive and wait for full stop',
    'Open belt enclosure cover and release tensioner',
    'Slip worn drive belt off the pulley sheaves',
    'Fit new drive belt and set correct tension',
    'Reinstall cover and run an alignment check',
  ],
  'coolant pump': [
    'Turn off coolant circuit and electrical supply',
    'Clamp intake and return coolant lines',
    'Unbolt pump flange and disconnect wiring plug',
    'Mount replacement coolant pump with new gasket',
    'Unclamp lines, prime pump, and verify flow',
  ],
};

const MACHINE_DEFINITIONS = [
  { id: 'M1', name: 'CNC Lathe', supervisor: 'Elango', parts: ['Bearing 6205', 'Drive Belt', 'Coolant Pump'], stocks: [5, 8, 6] },
  { id: 'M2', name: 'Hydraulic Press', supervisor: 'Elango', parts: ['Hydraulic Hose', 'Pressure Valve', 'Seal Kit'], stocks: [6, 9, 5] },
  { id: 'M3', name: 'Conveyor Line A', supervisor: 'Elango', parts: ['Bearing Housing', 'Drive Belt', 'Motor Fuse'], stocks: [5, 7, 9] },
  { id: 'M4', name: 'Boiler Unit', supervisor: 'Elango', parts: ['Pressure Valve', 'Safety Thermostat', 'Coolant Pump'], stocks: [6, 8, 7] },
  { id: 'M5', name: 'Air Compressor', supervisor: 'Elango', parts: ['Pressure Valve', 'Intake Filter', 'Drive Belt'], stocks: [5, 6, 50] },
  { id: 'M6', name: 'Packaging Robot', supervisor: 'Elango', parts: ['Servo Motor Fuse', 'Bearing 6205', 'Pneumatic Gripper'], stocks: [8, 5, 7] },
  { id: 'M7', name: 'Milling Machine', supervisor: 'Elango', parts: ['Spindle Bearing', 'Coolant Pump', 'Motor Fuse'], stocks: [6, 9, 5] },
  { id: 'M8', name: 'Welding Robot', supervisor: 'Elango', parts: ['Motor Fuse', 'Gas Pressure Valve', 'Cooling Hose'], stocks: [5, 8, 9] },
  { id: 'M9', name: 'Cooling Pump', supervisor: 'Elango', parts: ['Coolant Pump', 'Impeller Seal', 'Motor Fuse'], stocks: [6, 5, 8] },
  { id: 'M10', name: 'Injection Molder', supervisor: 'Elango', parts: ['Hydraulic Hose', 'Heater Fuse', 'Pressure Valve'], stocks: [5, 7, 6] },
  { id: 'M11', name: 'Laser Cutter', supervisor: 'Selva', parts: ['Coolant Pump', 'Optic Mirror', 'Motor Fuse'], stocks: [6, 8, 9] },
  { id: 'M12', name: 'Drill Press', supervisor: 'Selva', parts: ['Drive Belt', 'Bearing 6205', 'Chuck Key Guard'], stocks: [5, 7, 8] },
  { id: 'M13', name: 'Grinding Machine', supervisor: 'Selva', parts: ['Bearing Housing', 'Coolant Pump', 'Drive Belt'], stocks: [6, 5, 9] },
  { id: 'M14', name: 'Packing Line B', supervisor: 'Selva', parts: ['Pressure Valve', 'Drive Belt', 'Motor Fuse'], stocks: [5, 8, 6] },
  { id: 'M15', name: 'Mixer Unit', supervisor: 'Selva', parts: ['Drive Belt', 'Shaft Seal', 'Motor Fuse'], stocks: [6, 9, 7] },
  { id: 'M16', name: 'Chiller Unit', supervisor: 'Selva', parts: ['Coolant Pump', 'Pressure Valve', 'Relay Fuse'], stocks: [5, 7, 8] },
  { id: 'M17', name: 'Press Brake', supervisor: 'Selva', parts: ['Hydraulic Hose', 'Pressure Valve', 'Limit Switch'], stocks: [6, 5, 9] },
  { id: 'M18', name: 'Extruder', supervisor: 'Selva', parts: ['Bearing 6205', 'Motor Fuse', 'Hydraulic Hose'], stocks: [5, 8, 6] },
  { id: 'M19', name: 'Paint Booth Fan', supervisor: 'Selva', parts: ['Drive Belt', 'Exhaust Filter', 'Motor Fuse'], stocks: [6, 7, 9] },
  { id: 'M20', name: 'Forklift Charger', supervisor: 'Selva', parts: ['Motor Fuse', 'Rectifier Module', 'Cooling Fan'], stocks: [5, 8, 7] },
];

export function formatTime(date = new Date()) {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function createInitialState() {
  const nowStr = formatTime();

  const machines = MACHINE_DEFINITIONS.map((def, idx) => {
    const isInitialElangoAlert = def.id === 'M3';
    const isInitialSelvaAlert = def.id === 'M14';
    const isAlert = isInitialElangoAlert || isInitialSelvaAlert;

    return {
      id: def.id,
      name: def.name,
      supervisor: def.supervisor,
      temp: isInitialElangoAlert ? 91.4 : isInitialSelvaAlert ? 89.6 : Number((56 + ((idx * 3.7) % 19)).toFixed(1)),
      energy: Number((18 + ((idx * 4.3) % 36)).toFixed(1)),
      time: nowStr,
      status: isAlert ? 'Alert' : 'Good',
      accessMode: 'Denied',
      parts: def.parts.map((partName, pIdx) => ({
        id: `${def.id}-P${pIdx + 1}`,
        name: partName,
        stock: def.stocks[pIdx],
        reorderLevel: 6,
        maxLevel: 50,
        orderStatus: null, // null | 'Ordered' | 'Delivered' | 'Skipped'
        orderedQty: 0,
        previousStock: null,
        orderStartedAt: null,
        orderDeliverAt: null,
        orderSkipAt: null,
      })),
    };
  });

  const tickets = [
    {
      id: 'T-1001',
      machineId: 'M3',
      machineName: 'Conveyor Line A',
      problem: 'Bearing overheating',
      faultyPart: 'bearing housing',
      skill: 'Mechanical',
      supervisor: 'Elango',
      status: 'Alert',
      assignedTo: null,
      assignedTime: null,
      createdAt: nowStr,
    },
    {
      id: 'T-1002',
      machineId: 'M14',
      machineName: 'Packing Line B',
      problem: 'Pressure drop',
      faultyPart: 'pressure valve',
      skill: 'Pneumatics',
      supervisor: 'Selva',
      status: 'Alert',
      assignedTo: null,
      assignedTime: null,
      createdAt: nowStr,
    },
  ];

  const events = [
    {
      id: 'EV-2',
      who: 'System',
      role: 'System',
      action: 'Alert raised: Pressure drop (pressure valve)',
      machineId: 'M14',
      time: nowStr,
    },
    {
      id: 'EV-1',
      who: 'System',
      role: 'System',
      action: 'Alert raised: Bearing overheating (bearing housing)',
      machineId: 'M3',
      time: nowStr,
    },
  ];

  return {
    machines,
    tickets,
    orders: [],
    events,
    nextAlertAt: {
      Elango: null,
      Selva: null,
    },
    lastAlertMeta: {
      Elango: { machineId: 'M3', problem: 'Bearing overheating' },
      Selva: { machineId: 'M14', problem: 'Pressure drop' },
    },
    ticketSeq: 1003,
    orderSeq: 2001,
    eventSeq: 3,
  };
}
