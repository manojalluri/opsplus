import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Logo } from './Logo.jsx';

export function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className="sidebar">
        <Logo />
        <nav aria-label="Main">
          <NavLink to="/" end>
            Overview
          </NavLink>
          <NavLink to="/incidents">Incidents</NavLink>
          <NavLink to="/services">Services</NavLink>
        </nav>
        <div className="account">
          <div>
            <strong>{user.name}</strong>
            <span>{user.role === 'admin' ? 'Admin' : 'Engineer'}</span>
          </div>
          <button type="button" onClick={logout}>
            Sign out
          </button>
        </div>
      </aside>
      <main id="main">
        <Outlet />
      </main>
    </div>
  );
}
