import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import {
  Users,
  UserPlus,
  Edit2,
  Trash2,
  KeyRound,
  X,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
  GraduationCap,
} from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import type { User, UserRole } from '../types/models';

export const UsersManagement: React.FC = () => {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Create/Edit Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('Intern');
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);

  const isAdmin = currentUser?.role === 'Administrator';

  const { data: users = [], isLoading } = useQuery<User[]>({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await api.get('/api/users');
      return response.data || [];
    },
    enabled: isAdmin,
  });

  const createMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const response = await api.post('/api/users', payload);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      closeModal();
    },
    onError: (err: any) => {
      setError(err.response?.data?.error || err.response?.data?.details || 'Gagal membuat user');
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: Record<string, unknown> }) => {
      const response = await api.put(`/api/users/${id}`, payload);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      closeModal();
    },
    onError: (err: any) => {
      setError(err.response?.data?.error || 'Gagal memperbarui user');
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async (target: User) => {
      const response = await api.put(`/api/users/${target.id}`, { is_active: !target.is_active });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.error || 'Gagal mengubah status akun');
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async ({ id, new_password }: { id: number; new_password: string }) => {
      const response = await api.put(`/api/users/${id}/password`, { new_password });
      return response.data;
    },
    onSuccess: () => {
      setResetTarget(null);
      setNewPassword('');
      setResetError(null);
      alert('Password berhasil direset');
    },
    onError: (err: any) => {
      setResetError(err.response?.data?.error || 'Gagal mereset password');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/api/users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.error || 'Gagal menghapus user');
    },
  });

  const openCreateModal = () => {
    setEditingUser(null);
    setUsername('');
    setFullName('');
    setDepartment('');
    setPassword('');
    setRole('Intern');
    setIsActive(true);
    setError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (u: User) => {
    setEditingUser(u);
    setUsername(u.username);
    setFullName(u.full_name || '');
    setDepartment(u.department || '');
    setPassword('');
    setRole(u.role);
    setIsActive(u.is_active);
    setError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingUser(null);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (editingUser) {
      updateMutation.mutate({
        id: editingUser.id,
        payload: {
          full_name: fullName.trim(),
          department: department.trim(),
          role,
          is_active: isActive,
        },
      });
    } else {
      if (!username.trim() || !password.trim()) {
        setError('Username dan password wajib diisi');
        return;
      }
      if (password.length < 6) {
        setError('Password minimal 6 karakter');
        return;
      }
      createMutation.mutate({
        username: username.trim(),
        full_name: fullName.trim(),
        department: department.trim(),
        password,
        role,
        is_active: isActive,
      });
    }
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (newPassword.length < 6) {
      setResetError('Password baru minimal 6 karakter');
      return;
    }
    resetPasswordMutation.mutate({ id: resetTarget.id, new_password: newPassword });
  };

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (statusFilter === 'ACTIVE' && !u.is_active) return false;
      if (statusFilter === 'INACTIVE' && u.is_active) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${u.username} ${u.full_name || ''} ${u.department || ''} ${u.role}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, roleFilter, statusFilter, search]);

  const stats = useMemo(() => {
    return {
      total: users.length,
      active: users.filter((u) => u.is_active).length,
      interns: users.filter((u) => u.role === 'Intern').length,
      inactive: users.filter((u) => !u.is_active).length,
    };
  }, [users]);

  const renderRoleBadge = (r: UserRole) => {
    switch (r) {
      case 'Administrator':
        return (
          <span className="badge badge-info">
            <span className="badge-dot" /> Administrator
          </span>
        );
      case 'Developer':
        return (
          <span className="badge badge-success">
            <span className="badge-dot" /> Developer
          </span>
        );
      case 'Intern':
        return (
          <span className="badge badge-warning">
            <span className="badge-dot" /> Intern / PKL
          </span>
        );
      default:
        return (
          <span className="badge badge-neutral">
            <span className="badge-dot" /> Viewer
          </span>
        );
    }
  };

  const columns = useMemo<ColumnDef<User>[]>(
    () => [
      {
        accessorKey: 'username',
        header: 'User & Identity',
        cell: ({ row }) => {
          const u = row.original;
          const isSelf = u.id === currentUser?.id;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ fontWeight: 600, fontSize: '14px' }}>{u.full_name || u.username}</span>
                {isSelf && <span className="tag-pill">You</span>}
              </div>
              <span className="font-mono" style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                @{u.username}
              </span>
            </div>
          );
        },
      },
      {
        accessorKey: 'department',
        header: 'Department / Batch PKL',
        cell: (info) => (
          <span style={{ fontSize: '13px', color: info.getValue() ? 'var(--text-primary)' : 'var(--text-muted)' }}>
            {(info.getValue() as string) || '-'}
          </span>
        ),
      },
      {
        accessorKey: 'role',
        header: 'Role',
        cell: (info) => renderRoleBadge(info.getValue() as UserRole),
      },
      {
        accessorKey: 'is_active',
        header: 'Status',
        cell: (info) => {
          const active = Boolean(info.getValue());
          return active ? (
            <span className="badge badge-success">
              <span className="badge-dot" /> Active
            </span>
          ) : (
            <span className="badge badge-danger">
              <span className="badge-dot" /> Inactive
            </span>
          );
        },
      },
      {
        accessorKey: 'systems_count',
        header: 'Systems Input',
        cell: (info) => <span className="font-mono tabular-nums">{(info.getValue() as number) ?? 0}</span>,
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => {
          const u = row.original;
          const isSelf = u.id === currentUser?.id;
          return (
            <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => openEditModal(u)} className="icon-btn" title="Edit User">
                <Edit2 size={13} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetTarget(u);
                  setNewPassword('');
                  setResetError(null);
                }}
                className="icon-btn"
                title="Reset Password"
              >
                <KeyRound size={13} />
              </button>
              {!isSelf && (
                <>
                  <button
                    type="button"
                    onClick={() => toggleActiveMutation.mutate(u)}
                    className="icon-btn"
                    style={{ color: u.is_active ? 'var(--warning)' : 'var(--success)' }}
                    title={u.is_active ? 'Nonaktifkan Akun' : 'Aktifkan Kembali'}
                  >
                    {u.is_active ? <UserX size={13} /> : <UserCheck size={13} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        confirm(
                          `Hapus akun "${u.username}"? Dokumentasi & sistem yang pernah mereka buat akan tetap tersimpan.`
                        )
                      ) {
                        deleteMutation.mutate(u.id);
                      }
                    }}
                    className="icon-btn"
                    style={{ color: 'var(--danger)' }}
                    title="Delete User"
                  >
                    <Trash2 size={13} />
                  </button>
                </>
              )}
            </div>
          );
        },
      },
    ],
    [currentUser?.id]
  );

  if (!isAdmin) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '56px 24px' }}>
        <ShieldCheck size={36} style={{ color: 'var(--danger)', margin: '0 auto 12px' }} />
        <h3>Akses Dibatasi</h3>
        <p style={{ color: 'var(--text-secondary)', marginTop: '6px' }}>
          Halaman User Management hanya dapat diakses oleh Administrator.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div style={{ textAlign: 'center', padding: '64px' }}>
        <div style={{ width: '40px', height: '40px', border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 14px' }} />
        <p style={{ color: 'var(--text-secondary)' }}>Loading users...</p>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '14px', marginBottom: '20px' }}>
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.2 }}>User Management</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '4px' }}>
            Kelola akun tim IT, developer, dan anak magang / PKL beserta hak akses isolasi datanya.
          </p>
        </div>

        <button onClick={openCreateModal} className="btn btn-primary">
          <UserPlus size={16} />
          <span>Add User</span>
        </button>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div>
            <div className="stat-label">Total Users</div>
            <div className="stat-value">{stats.total}</div>
            <div className="stat-sub">Semua akun terdaftar</div>
          </div>
          <div className="stat-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <Users size={18} />
          </div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Active Accounts</div>
            <div className="stat-value">{stats.active}</div>
            <div className="stat-sub">Dapat login ke portal</div>
          </div>
          <div className="stat-icon" style={{ background: 'var(--success-bg)', color: 'var(--success)' }}>
            <UserCheck size={18} />
          </div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Intern / PKL</div>
            <div className="stat-value">{stats.interns}</div>
            <div className="stat-sub">Scope terisolasi + contoh</div>
          </div>
          <div className="stat-icon" style={{ background: 'var(--warning-bg)', color: 'var(--warning)' }}>
            <GraduationCap size={18} />
          </div>
        </div>
        <div className="stat-card">
          <div>
            <div className="stat-label">Inactive</div>
            <div className="stat-value">{stats.inactive}</div>
            <div className="stat-sub">Akses dinonaktifkan</div>
          </div>
          <div className="stat-icon" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>
            <UserX size={18} />
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="filter-bar">
        <div className="filter-controls">
          <div className="search-input-wrapper" style={{ maxWidth: '280px' }}>
            <Search size={14} className="search-icon" />
            <input
              type="text"
              className="form-input search-input"
              placeholder="Cari nama, username, batch PKL..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="segmented-group">
            {['ALL', 'Administrator', 'Developer', 'Intern', 'Viewer'].map((r) => (
              <button
                key={r}
                type="button"
                className={`segmented-btn ${roleFilter === r ? 'active' : ''}`}
                onClick={() => setRoleFilter(r)}
              >
                {r === 'ALL' ? 'All Roles' : r === 'Intern' ? 'Intern / PKL' : r}
              </button>
            ))}
          </div>

          <select
            className="form-select"
            style={{ width: 'auto', padding: '6px 10px', fontSize: '12.5px' }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>
        </div>
        <span className="tabular-nums" style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
          Showing {filteredUsers.length} of {users.length} users
        </span>
      </div>

      <DataTable columns={columns} data={filteredUsers} hideSearch />

      {/* Create / Edit User Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">{editingUser ? `Edit User — @${editingUser.username}` : 'Create New User'}</h3>
              <button className="modal-close" onClick={closeModal}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                {error && <div className="login-error">{error}</div>}

                {!editingUser && (
                  <div className="form-group">
                    <label className="form-label">Username *</label>
                    <input
                      type="text"
                      className="form-input font-mono"
                      placeholder="e.g. pkl_budi atau tim_pkl_01"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Full Name</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Budi Santoso"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Department / Batch PKL</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. PKL Batch 1 2026"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                    />
                  </div>
                </div>

                {!editingUser && (
                  <div className="form-group">
                    <label className="form-label">Password (min 6 karakter) *</label>
                    <input
                      type="password"
                      className="form-input"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">Role *</label>
                  <select className="form-select" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                    <option value="Intern">Intern / PKL — Hanya lihat &amp; input sistem milik sendiri + Sistem Contoh</option>
                    <option value="Developer">Developer — Lihat &amp; kelola semua sistem, server, docs, notes</option>
                    <option value="Viewer">Viewer — Hanya baca semua data</option>
                    <option value="Administrator">Administrator — Akses penuh termasuk User Management</option>
                  </select>
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-secondary)' }}>
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} style={{ accentColor: 'var(--accent)' }} />
                  Akun Aktif (diizinkan login)
                </label>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={createMutation.isPending || updateMutation.isPending}>
                  {editingUser ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">Reset Password — @{resetTarget.username}</h3>
              <button className="modal-close" onClick={() => setResetTarget(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleResetPassword}>
              <div className="modal-body">
                {resetError && <div className="login-error">{resetError}</div>}
                <div className="form-group">
                  <label className="form-label">Password Baru (min 6 karakter) *</label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="Masukkan password baru"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setResetTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={resetPasswordMutation.isPending}>
                  Reset Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
