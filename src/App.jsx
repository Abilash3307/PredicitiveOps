import { useEffect, useState } from 'react';
import { ROLE_META } from './credentials';
import { useOpsStore } from './store/useOpsStore';
import { triggerWorkflow } from './api/workflowWebhook';
import { TopBar } from './components/TopBar';
import { LoginPage } from './pages/LoginPage';
import { OperatorPage } from './pages/OperatorPage';
import { SupervisorPage } from './pages/SupervisorPage';
import { TechnicianPage } from './pages/TechnicianPage';
import { ManagerPage } from './pages/ManagerPage';
import { AdminPage } from './pages/AdminPage';

const SESSION_KEY = 'predictiveops_session';
const OPERATOR_SESSION_KEY = 'predictiveops_operator_started';

function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      parsed.role &&
      parsed.username &&
      ROLE_META[parsed.role]?.usernames.includes(parsed.username)
    ) {
      return { role: parsed.role, username: parsed.username };
    }
    return null;
  } catch {
    return null;
  }
}

function navigateTo(path, replace = false) {
  if (window.location.pathname === path) return;
  if (replace) {
    window.history.replaceState(null, '', path);
  } else {
    window.history.pushState(null, '', path);
  }
}

export function App() {
  const startSimulation = useOpsStore((s) => s.startSimulation);
  const recordEvent = useOpsStore((s) => s.recordEvent);
  const syncStatus = useOpsStore((s) => s.syncStatus);

  const [session, setSession] = useState(() => loadSession());
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const [webhookNotice, setWebhookNotice] = useState('');

  useEffect(() => session ? startSimulation() : undefined, [session, startSimulation]);

  useEffect(() => {
    function handlePopState() {
      setPathname(window.location.pathname);
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Route guard: sync browser URL to allowed role route
  const expectedRoute = session ? ROLE_META[session.role]?.route || '/login' : '/login';

  useEffect(() => {
    if (pathname !== expectedRoute) {
      navigateTo(expectedRoute, true);
    }
  }, [pathname, expectedRoute]);

  useEffect(() => {
    if (!webhookNotice) return undefined;
    const timer = setTimeout(() => {
      setWebhookNotice('');
    }, 5000);
    return () => clearTimeout(timer);
  }, [webhookNotice]);

  function handleLoginSuccess({ role, username, webhookOk }) {
    const nextSession = { role, username };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    sessionStorage.removeItem(OPERATOR_SESSION_KEY);
    setSession(nextSession);

    recordEvent({
      who: username,
      role,
      action: 'Signed in',
      machineId: '-',
    });

    if (!webhookOk) {
      setWebhookNotice('Login recorded locally. Webhook not reachable.');
    } else {
      setWebhookNotice('');
    }

    const targetRoute = ROLE_META[role].route;
    navigateTo(targetRoute, false);
    setPathname(targetRoute);
  }

  function handleSignOut() {
    if (session) {
      const { tickets, machines } = useOpsStore.getState();
      recordEvent({
        who: session.username,
        role: session.role,
        action: 'Signed out',
        machineId: '-',
      });
      triggerWorkflow({
        role: session.role,
        username: session.username,
        action: 'sign_out',
        tickets,
        machines,
      });
    }
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(OPERATOR_SESSION_KEY);
    setSession(null);
    setWebhookNotice('');
    navigateTo('/login', false);
    setPathname('/login');
  }

  if (!session) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="app-shell">
      <TopBar session={session} onSignOut={handleSignOut} webhookNotice={webhookNotice} />
      {syncStatus !== 'ready' && (
        <div className="page-container" role="status">
          {syncStatus === 'offline' ? 'Shared simulation unavailable. Retrying…' : 'Connecting to the shared simulation…'}
        </div>
      )}

      {session.role === 'Operator' && <OperatorPage session={session} />}
      {session.role === 'Supervisor' && <SupervisorPage session={session} />}
      {session.role === 'Technician' && <TechnicianPage session={session} />}
      {session.role === 'Manager' && <ManagerPage session={session} />}
      {session.role === 'Admin' && <AdminPage session={session} />}
    </div>
  );
}

export default App;
