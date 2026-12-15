import React, { useEffect, useRef, useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { api } from '../services/api';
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
  Users,
  KeyRound,
  ChevronDown,
  X,
} from 'lucide-react';

export const DashboardLayout: React.FC = () => {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement | null>(null);

  // Change own password modal
  const [isPwdOpen, setIsPwdOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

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
      if (e.key === 'Escape') {
        setIsUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Close user menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    if (isUserMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isUserMenuOpen]);

  const changePasswordMutation = useMutation({
    mutationFn: async (payload: { current_password: string; new_password: string }) => {
      const response = await api.put('/api/auth/change-password', payload);
      return response.data;
    },
    onSuccess: () => {
      setPwdSuccess('Password berhasil diubah.');
      setPwdError(null);
      setCurrentPassword('');
      setNewPassword('');
      setTimeout(() => {
        setIsPwdOpen(false);
        setPwdSuccess(null);
      }, 1200);
    },
    onError: (err: any) => {
      setPwdError(err.response?.data?.error || 'Gagal mengubah password');
    },
  });

  const handleLogout = () => {
    setIsUserMenuOpen(false);
    logout();
    navigate({ to: '/login' });
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    if (!currentPassword || newPassword.length < 6) {
      setPwdError('Password saat ini wajib diisi dan password baru minimal 6 karakter');
      return;
    }
    changePasswordMutation.mutate({ current_password: currentPassword, new_password: newPassword });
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

  const isAdmin = user.role === 'Administrator';
  const isDirectoryActive =
    location.pathname === '/dashboard' ||
    location.pathname === '/dashboard/' ||
    location.pathname.includes('/systems/');
  const isDocsActive = location.pathname.includes('/documentations');
  const isNotesActive = location.pathname.includes('/notes');
  const isServersActive = location.pathname.includes('/servers');
  const isRequestsActive = location.pathname.includes('/pending-requests');
  const isUsersActive = location.pathname.includes('/users');

  const roleBadgeClass =
    user.role === 'Administrator'
      ? 'badge-info'
      : user.role === 'Developer'
      ? 'badge-success'
      : user.role === 'Intern'
      ? 'badge-warning'
      : 'badge-neutral';

  return (
    <div className="app-shell">
      {/* Stitch Sticky Top Application Bar */}
      <header className="topbar">
        <div className="topbar-inner">
          {/* Left: Compact Brand & Clean Nav */}
          <div className="topbar-left">
            <Link to="/dashboard" className="brand-link" title="Internal App & Runbook Vault">
              <span className="brand-mark">
                <Terminal size={16} />
              </span>
              <span className="brand-name">Runbook Vault</span>
            </Link>

            <nav aria-label="Primary navigation" className="topnav">
              <Link to="/dashboard" className={`topnav-item ${isDirectoryActive ? 'active' : ''}`}>
                <Globe size={14} />
                <span>Systems</span>
              </Link>
              <Link to="/dashboard/documentations" className={`topnav-item ${isDocsActive ? 'active' : ''}`}>
                <BookOpen size={14} />
                <span>Docs</span>
              </Link>
              <Link to="/dashboard/notes" className={`topnav-item ${isNotesActive ? 'active' : ''}`}>
                <StickyNote size={14} />
                <span>Notes</span>
              </Link>
              <Link to="/dashboard/servers" className={`topnav-item ${isServersActive ? 'active' : ''}`}>
                <ServerIcon size={14} />
                <span>Servers</span>
              </Link>
              <Link to="/dashboard/pending-requests" className={`topnav-item ${isRequestsActive ? 'active' : ''}`}>
                <Clock size={14} />
                <span>Requests</span>
              </Link>
              {isAdmin && (
                <Link to="/dashboard/users" className={`topnav-item ${isUsersActive ? 'active' : ''}`}>
                  <Users size={14} />
                  <span>Users</span>
                </Link>
              )}
            </nav>
          </div>

          {/* Right: Compact Search + Avatar Dropdown Menu */}
          <div className="topbar-right">
            <button type="button" className="search-trigger" onClick={() => setIsSearchOpen(true)}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Search size={13} />
                <span>Search...</span>
              </span>
              <span className="kbd">Ctrl K</span>
            </button>

            <div className="user-menu-wrapper" ref={userMenuRef}>
              <button
                type="button"
                className={`user-avatar-btn ${isUserMenuOpen ? 'open' : ''}`}
                onClick={() => setIsUserMenuOpen((prev) => !prev)}
                aria-expanded={isUserMenuOpen}
                aria-haspopup="menu"
                title={`${user.full_name || user.username} (${user.role})`}
              >
                <span className="user-avatar-sm">{user.username.substring(0, 2).toUpperCase()}</span>
                <ChevronDown size={14} />
              </button>

              {isUserMenuOpen && (
                <div className="user-dropdown" role="menu">
                  <div className="user-dropdown-header">
                    <div className="user-dropdown-name">{user.full_name || user.username}</div>
                    <div className="user-dropdown-handle">@{user.username}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
                      <span className={`badge ${roleBadgeClass}`}>
                        <span className="badge-dot" />
                        {user.role === 'Intern' ? 'Intern / PKL' : user.role}
                      </span>
                      {user.department && <span className="tag-pill">{user.department}</span>}
                    </div>
                  </div>

                  <div className="user-dropdown-section">
                    {isAdmin && (
                      <Link
                        to="/dashboard/users"
                        className="user-dropdown-item"
                        onClick={() => setIsUserMenuOpen(false)}
                      >
                        <Users size={15} />
                        <span>User Management</span>
                      </Link>
                    )}

                    <button
                      type="button"
                      className="user-dropdown-item"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        setCurrentPassword('');
                        setNewPassword('');
                        setPwdError(null);
                        setPwdSuccess(null);
                        setIsPwdOpen(true);
                      }}
                    >
                      <KeyRound size={15} />
                      <span>Ganti Password</span>
                    </button>
                  </div>

                  <div className="user-dropdown-divider" />

                  <div className="user-dropdown-section">
                    <button type="button" className="user-dropdown-item danger" onClick={handleLogout}>
                      <LogOut size={15} />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Fluid Engineering Workspace */}
      <main className="workspace-main">
        <Outlet />
      </main>

      <GlobalSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />

      {/* Change Password Modal */}
      {isPwdOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">Ganti Password</h3>
              <button className="modal-close" onClick={() => setIsPwdOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleChangePassword}>
              <div className="modal-body">
                {pwdError && <div className="login-error">{pwdError}</div>}
                {pwdSuccess && (
                  <div
                    style={{
                      background: 'var(--success-bg)',
                      color: 'var(--success-text)',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '13px',
                      marginBottom: '14px',
                    }}
                  >
                    {pwdSuccess}
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Password Saat Ini *</label>
                  <input
                    type="password"
                    className="form-input"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Password Baru (min 6 karakter) *</label>
                  <input
                    type="password"
                    className="form-input"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setIsPwdOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={changePasswordMutation.isPending}>
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
