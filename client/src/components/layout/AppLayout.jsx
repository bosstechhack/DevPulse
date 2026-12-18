import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import Logo from './Logo.jsx';

const navClass = ({ isActive }) => (isActive ? 'nav-link nav-link-active' : 'nav-link');

// Shell for signed-in pages: brand, main navigation, the user and a sign-out button.
export default function AppLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <Link to="/" className="topbar-brand" aria-label="DevPulse home">
            <Logo />
          </Link>
          <nav className="topbar-nav" aria-label="Main">
            <NavLink to="/" end className={navClass}>
              Dashboard
            </NavLink>
            <NavLink to="/projects" className={navClass}>
              Projects
            </NavLink>
          </nav>
          <div className="topbar-user">
            <span className="topbar-name" title={user.email}>
              {user.name}
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={logout}>
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="container page">
        <Outlet />
      </main>
    </div>
  );
}
