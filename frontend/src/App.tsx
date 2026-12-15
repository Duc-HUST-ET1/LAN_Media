import { lazy, Suspense, useEffect, useState } from 'react';
import { useAuth } from './hooks/useAuth';
import { useWebSocket } from './hooks/useWebSocket';
import { useCall } from './hooks/useCall';
import type { TabId } from './pages/DemoWorkspace';
import LoginPage from './pages/LoginPage/LoginPage';
import RegisterPage from './pages/RegisterPage/RegisterPage';
import CallDialog from './components/call/CallDialog';
import Icon from './components/common/Icon';
import './styles/reset.css';
import './styles/variables.css';
import './styles/global.css';
import './styles/demo.css';
import './styles/call-theme.css';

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
  if (auth.loading) return <div className="session-loading" role="status"><span className="app-logo"><Icon name="message" size={26} /></span><strong>LAN Media</strong><span className="loading-spinner" /><p>Đang mở không gian làm việc…</p></div>;
  if (auth.user) return <>
    {logoutError && <div className="toast" role="alert">{logoutError}<button onClick={() => setLogoutError('')} aria-label="Đóng thông báo">×</button></div>}
    <Suspense fallback={<div className="session-loading" role="status"><span className="loading-spinner" /><p>Đang mở không gian làm việc…</p></div>}><DemoWorkspace user={auth.user} call={call} initialTab={activeTab} websocketStatus={realtime.status} onNavigate={tab => navigate(tabPaths[tab])} onLogout={() => { void auth.logout().then(() => navigate('/login')).catch(reason => setLogoutError(reason instanceof Error ? reason.message : 'Không thể đăng xuất. Hãy thử lại.')); }} /></Suspense>
    <CallDialog call={call} contacts={[]} />
  </>;
  return <div className="auth-app">
    <header className="auth-topbar"><a className="auth-brand" href="/login" onClick={e => { e.preventDefault(); navigate('/login'); }}><span className="app-logo"><Icon name="message" size={22} /></span>LAN<span>Media</span></a><span className="auth-topbar-caption"><Icon name="wifi" size={16} /> Kết nối trong mạng nội bộ</span></header>
    <main>{path === '/register'
      ? <RegisterPage onRegister={async input => { await auth.register(input); navigate('/chat'); }} onNavigate={navigate} />
      : <LoginPage onLogin={async (identifier, password) => { await auth.login(identifier, password); navigate('/chat'); }} onNavigate={navigate} />}</main>
    <footer className="auth-footer">LAN Media <span>Trò chuyện. Chia sẻ. Kết nối.</span></footer>
  </div>;
}
