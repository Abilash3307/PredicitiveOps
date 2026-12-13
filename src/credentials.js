export const ROLES = ['Technician', 'Supervisor', 'Operator', 'Manager', 'Admin'];

export const ROLE_META = {
  Technician: {
    usernames: ['Nihaan', 'Vignesh', 'Ashok', 'Mukesh', 'Sivan', 'Lokesh', 'Dinesh', 'Aravind'],
    note: '8 accounts. You see only the repairs assigned to you.',
    route: '/technician',
  },
  Supervisor: {
    usernames: ['Elango', 'Selva'],
    note: '2 accounts. Each supervisor dispatches 4 technicians.',
    route: '/supervisor',
  },
  Operator: {
    usernames: ['Nevill'],
    note: '1 account. View-only machine readings.',
    route: '/operator',
  },
  Manager: {
    usernames: ['Akash'],
    note: '1 account. Password plus a security code.',
    route: '/manager',
  },
  Admin: {
    usernames: ['Abilash'],
    note: '1 account. Opens the Supervisor and Manager pages.',
    route: '/admin',
  },
};

const PASSWORDS = {
  Technician: {
    Nihaan: 'Nihaan@123987',
    Vignesh: 'Vignesh@123987',
    Ashok: 'Ashok@123987',
    Mukesh: 'Mukesh@123987',
    Sivan: 'Sivan@123987',
    Lokesh: 'Lokesh@123987',
    Dinesh: 'Dinesh@123987',
    Aravind: 'Aravind@123987',
  },
  Supervisor: {
    Elango: 'Elango@1234560',
    Selva: 'Selva@1234560',
  },
  Operator: {
    Nevill: 'ArmanNevil@123',
  },
  Manager: {
    Akash: '123987',
  },
  Admin: {
    Abilash: 'Abi@2007',
  },
};

const MANAGER_SECURITY_KEY = '123123';

export function validateCredentials({ role, username, password, securityKey }) {
  const rolePasswords = PASSWORDS[role];
  if (!rolePasswords || !username || !Object.prototype.hasOwnProperty.call(rolePasswords, username)) {
    return { valid: false, error: 'Invalid username or password.' };
  }

  if (rolePasswords[username] !== password) {
    return { valid: false, error: 'Invalid username or password.' };
  }

  if (role === 'Manager' && securityKey !== MANAGER_SECURITY_KEY) {
    return { valid: false, error: 'Invalid security key.' };
  }

  return { valid: true, error: '' };
}
