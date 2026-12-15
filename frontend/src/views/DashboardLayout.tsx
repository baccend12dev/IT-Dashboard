import React, { useEffect, useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from '@tanstack/react-router';
import { useAuth } from '../context/AuthContext';
import { GlobalSearchModal } from '../components/GlobalSearchModal';
import {
  Terminal,
  LogOut,
  Search,
  Globe,
  BookOpen,
  StickyNote,
  Server as ServerIcon,
  Clock,
} from 'lucide-react';

export const DashboardLayout: React.FC = () => {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      navigate({ to: '/login' });
    }
  }, [isLoading, isAuthenticated, navigate]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleLogout = () => {
    logout();
    navigate({ to: '/login' });
  };

  if (isLoading) {
    return (
      <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-primary)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: '36px', height: '36px', border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 12px' }} />
          <p style={{ color: 'var(--text-secondary)', fontSize: '13.5px' }}>Loading workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const isDirectoryActive =
    location.pathname === '/dashboard' ||
    location.pathname === '/dashboard/' ||
    location.pathname.includes('/systems/');
  const isDocsActive = location.pathname.includes('/documentations');
  const isNotesActive = location.pathname.includes('/notes');
  const isServersActive = location.pathname.includes('/servers');
  const isRequestsActive = location.pathname.includes('/pending-requests');

  return (
    <div className="app-shell">
      {/* Stitch Sticky Top Application Bar */}
      <header className="topbar">
        <div className="topbar-inner">
          {/* Left: Brand & Primary Nav */}
          <div className="topbar-left">
            <Link to="/dashboard" className="brand-link">
              <span className="brand-mark">
                <Terminal size={17} />
              </span>
              <span className="brand-name">Internal App &amp; Runbook Vault</span>
            </Link>

            <nav aria-label="Primary navigation" className="topnav">
              <Link to="/dashboard" className={`topnav-item ${isDirectoryActive ? 'active' : ''}`}>
                <Globe size={15} />
                <span>System Directory</span>
              </Link>
              <Link to="/dashboard/documentations" className={`topnav-item ${isDocsActive ? 'active' : ''}`}>
                <BookOpen size={15} />
                <span>Runbooks &amp; Docs</span>
              </Link>
              <Link to="/dashboard/notes" className={`topnav-item ${isNotesActive ? 'active' : ''}`}>
                <StickyNote size={15} />
                <span>Notes</span>
              </Link>
              <Link to="/dashboard/servers" className={`topnav-item ${isServersActive ? 'active' : ''}`}>
                <ServerIcon size={15} />
                <span>Servers</span>
              </Link>
              <Link to="/dashboard/pending-requests" className={`topnav-item ${isRequestsActive ? 'active' : ''}`}>
                <Clock size={15} />
                <span>Requests</span>
              </Link>
            </nav>
          </div>

          {/* Right: Global Search & User Actions */}
          <div className="topbar-right">
            <button type="button" className="search-trigger" onClick={() => setIsSearchOpen(true)}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <Search size={14} />
                <span>Search app, URL, docs, notes...</span>
              </span>
              <span className="kbd">Ctrl K</span>
            </button>

            <div className="user-chip" title={`Logged in as ${user.username} (${user.role})`}>
              <span className="user-avatar-sm">{user.username.substring(0, 2).toUpperCase()}</span>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{user.username}</span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>· {user.role}</span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="icon-btn"
              title="Logout"
              style={{ color: 'var(--danger)' }}
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Fluid Engineering Workspace */}
      <main className="workspace-main">
        <Outlet />
      </main>

      <GlobalSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </div>
  );
};
