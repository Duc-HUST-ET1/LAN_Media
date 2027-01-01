import { lazy, Suspense, useEffect, useState } from 'react';
import { useAuth } from './hooks/useAuth';
import { useWebSocket } from './hooks/useWebSocket';
import { useCall } from './hooks/useCall';
import type { TabId } from './pages/DemoWorkspace';
import LoginPage from './pages/LoginPage/LoginPage';
import RegisterPage from './pages/RegisterPage/RegisterPage';
import CallDialog from './components/call/CallDialog';
import Icon from './components/common/Icon';
import Logo from './components/common/Logo';
import './styles/fonts.css';
import './styles/reset.css';
import './styles/variables.css';
import './styles/global.css';
import './styles/workspace.css';
import './styles/call.css';
import { applyAppearance, readAppearance } from './utils/appearance';

applyAppearance(readAppearance());

const DemoWorkspace = lazy(() => import('./pages/DemoWorkspace'));

const tabPaths: Record<TabId, string> = { message: '/chat', users: '/contacts', files: '/files', calls: '/calls', settings: '/settings', profile: '/profile' };
const tabLabels: Record<TabId, string> = { message: 'Tin nhắn', users: 'Danh bạ', files: 'Tệp chia sẻ', calls: 'Cuộc gọi', settings: 'Cài đặt', profile: 'Hồ sơ cá nhân' };
export default function App() {
  const [path, setPath] = useState(window.location.pathname);
  const [logoutError, setLogoutError] = useState('');
  const auth = useAuth();
  const realtime = useWebSocket(auth.user?.id ?? null);
  const call = useCall();
  const activeTab = (Object.entries(tabPaths).find(([, value]) => value === path)?.[0] ?? 'message') as TabId;
  function navigate(next: string, replace = false) {
    if (next !== window.location.pathname) window.history[replace ? 'replaceState' : 'pushState']({}, '', next);
    setPath(next);
  }
  useEffect(() => {
    const change = () => setPath(window.location.pathname);
    window.addEventListener('popstate', change);
    return () => window.removeEventListener('popstate', change);
  }, []);
  useEffect(() => {
    if (auth.loading) return;
    if (!auth.user && path !== '/login' && path !== '/register') navigate('/login', true);
    if (auth.user && (path === '/login' || path === '/register' || !Object.values(tabPaths).includes(path))) navigate('/chat', true);
  }, [auth.loading, auth.user, path]);
  useEffect(() => { document.title = `${auth.user ? tabLabels[activeTab] : path === '/register' ? 'Tạo tài khoản' : 'Đăng nhập'} · LAN Media`; }, [activeTab, auth.user, path]);
  const opening = <div className="session-loading" role="status"><Logo size={56} /><p>Đang mở LAN Media…</p></div>;
  if (auth.loading) return opening;
  if (auth.user) return <>
    {logoutError && <div className="toast" role="alert"><span>{logoutError}</span><button className="icon-button" onClick={() => setLogoutError('')} aria-label="Đóng thông báo"><Icon name="x" size={18} /></button></div>}
    <Suspense fallback={opening}><DemoWorkspace user={auth.user} call={call} initialTab={activeTab} websocketStatus={realtime.status} onNavigate={tab => navigate(tabPaths[tab])} onLogout={() => { void auth.logout().then(() => navigate('/login')).catch(reason => setLogoutError(reason instanceof Error ? reason.message : 'Không thể đăng xuất. Hãy thử lại.')); }} /></Suspense>
    <CallDialog call={call} self={auth.user} contacts={[]} />
  </>;
  return path === '/register'
    ? <RegisterPage onRegister={async input => { await auth.register(input); navigate('/chat'); }} onNavigate={navigate} />
    : <LoginPage onLogin={async (identifier, password) => { await auth.login(identifier, password); navigate('/chat'); }} onNavigate={navigate} />;
}
