import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { DataTable } from '../components/DataTable';
import {
  Plus,
  Edit2,
  Trash2,
  X,
  ExternalLink,
  LayoutGrid,
  Table as TableIcon,
  Globe,
  Server as ServerIcon,
  FileText,
  StickyNote,
  Clock,
  Pin,
  Search,
  User,
  Link2,
  Copy,
  Check,
} from 'lucide-react';
import type { ColumnDef } from '@tanstack/react-table';
import {
  type DashboardStats,
  type ExtraLink,
  type Server,
  type System,
  SUGGESTED_SYSTEM_CATEGORIES,
  parseExtraLinks,
} from '../types/models';

export const SystemsOverview: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isViewer = user?.role === 'Viewer';
  const isAdmin = user?.role === 'Administrator';
  const isIntern = user?.role === 'Intern';

  // View & Filter state (Stitch defaults to high-density Table view, with Cards toggle!)
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [envFilter, setEnvFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [serverFilter, setServerFilter] = useState('ALL');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSystem, setEditingSystem] = useState<System | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [type, setType] = useState('');
  const [links, setLinks] = useState('');
  const [extraLinks, setExtraLinks] = useState<ExtraLink[]>([]);
  const [serverId, setServerId] = useState<string>('');
  const [status, setStatus] = useState('Active');
  const [category, setCategory] = useState('');
  const [environment, setEnvironment] = useState('Production');
  const [owner, setOwner] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [isExample, setIsExample] = useState(false);
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Queries
  const { data: systems = [], isLoading: isLoadingSystems } = useQuery<System[]>({
    queryKey: ['systems'],
    queryFn: async () => {
      const response = await api.get('/api/systems/');
      return response.data || [];
    },
  });

  const { data: servers = [], isLoading: isLoadingServers } = useQuery<Server[]>({
    queryKey: ['servers'],
    queryFn: async () => {
      const response = await api.get('/api/servers/');
      return response.data || [];
    },
  });

  const { data: stats } = useQuery<DashboardStats>({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const response = await api.get('/api/dashboard/stats');
      return response.data;
    },
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const response = await api.post('/api/systems/', payload);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['systems'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      closeModal();
    },
    onError: (err: any) => {
      setError(err.response?.data?.error || err.response?.data?.details || 'Failed to create system');
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: Record<string, unknown> }) => {
      const response = await api.put(`/api/systems/${id}`, payload);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['systems'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      closeModal();
    },
    onError: (err: any) => {
      setError(err.response?.data?.error || err.response?.data?.details || 'Failed to update system');
    },
  });

  const togglePinMutation = useMutation({
    mutationFn: async (sys: System) => {
      const response = await api.put(`/api/systems/${sys.id}`, {
        is_pinned: !sys.is_pinned,
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['systems'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/api/systems/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['systems'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.error || 'Failed to delete system');
    },
  });

  const openCreateModal = () => {
    setEditingSystem(null);
    setName('');
    setType('');
    setLinks('');
    setExtraLinks([]);
    setServerId('');
    setStatus('Active');
    setCategory('');
    setEnvironment('Production');
    setOwner('');
    setIsPinned(false);
    setIsExample(false);
    setDescription('');
    setError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (system: System) => {
    setEditingSystem(system);
    setName(system.name);
    setType(system.type);
    setLinks(system.links);
    setExtraLinks(parseExtraLinks(system.extra_links));
    setServerId(system.server_id ? String(system.server_id) : '');
    setStatus(system.status);
    setCategory(system.category || '');
    setEnvironment(system.environment || 'Production');
    setOwner(system.owner || '');
    setIsPinned(Boolean(system.is_pinned));
    setIsExample(Boolean(system.is_example));
    setDescription(system.description || '');
    setError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingSystem(null);
    setError(null);
  };

  const addExtraLinkRow = () => setExtraLinks([...extraLinks, { label: '', url: '' }]);
  const updateExtraLinkRow = (idx: number, field: 'label' | 'url', val: string) => {
    const next = [...extraLinks];
    next[idx] = { ...next[idx], [field]: val };
    setExtraLinks(next);
  };
  const removeExtraLinkRow = (idx: number) => setExtraLinks(extraLinks.filter((_, i) => i !== idx));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !type.trim() || !links.trim() || !status.trim()) {
      setError('System Name, Tech Stack, Primary URL, and Status are required');
      return;
    }

    const cleanedExtraLinks = extraLinks
      .map((l) => ({ label: l.label.trim() || 'Link', url: l.url.trim() }))
      .filter((l) => l.url !== '');

    const payload: Record<string, unknown> = {
      name: name.trim(),
      type: type.trim(),
      links: links.trim(),
      extra_links: cleanedExtraLinks.length > 0 ? JSON.stringify(cleanedExtraLinks) : '',
      status,
      category: category.trim(),
      environment,
      owner: owner.trim(),
      is_pinned: isPinned,
      ...(isAdmin ? { is_example: isExample } : {}),
      description: description.trim(),
    };

    if (serverId) {
      payload.server_id = Number(serverId);
    } else if (editingSystem) {
      payload.clear_server = true;
    }

    if (editingSystem) {
      updateMutation.mutate({ id: editingSystem.id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleDelete = (id: number, sysName: string) => {
    if (confirm(`Delete "${sysName}"? All linked documentation, notes, and feature requests will be deleted.`)) {
      deleteMutation.mutate(id);
    }
  };

  const handleCopyUrl = (id: number, url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const uniqueCategories = useMemo(() => {
    return Array.from(new Set(systems.map((s) => s.category).filter(Boolean) as string[])).sort();
  }, [systems]);

  const filteredSystems = useMemo(() => {
    return systems.filter((sys) => {
      if (pinnedOnly && !sys.is_pinned) return false;
      if (statusFilter !== 'ALL' && sys.status !== statusFilter) return false;
      if (envFilter !== 'ALL' && (sys.environment || 'Production') !== envFilter) return false;
      if (categoryFilter !== 'ALL' && (sys.category || '') !== categoryFilter) return false;
      if (serverFilter === 'NONE' && sys.server_id) return false;
      if (serverFilter !== 'ALL' && serverFilter !== 'NONE' && String(sys.server_id) !== serverFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = [sys.name, sys.type, sys.description, sys.links, sys.category, sys.owner, sys.environment, sys.server?.name, sys.server?.ip]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [systems, pinnedOnly, statusFilter, envFilter, categoryFilter, serverFilter, searchQuery]);

  const renderStatusBadge = (val: string) => {
    let badgeClass = 'badge-neutral';
    if (val === 'Active' || val === 'Online') badgeClass = 'badge-success';
    else if (val === 'Maintenance') badgeClass = 'badge-warning';
    else if (val === 'Offline' || val === 'Deprecated') badgeClass = 'badge-danger';
    return (
      <span className={`badge ${badgeClass}`}>
        <span className="badge-dot" />
        {val}
      </span>
    );
  };

  const splitTechChips = (stack: string) =>
    stack
      .split(/[,+·/]/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 3);

  // Stitch High-Density Table Columns
  const columns = useMemo<ColumnDef<System>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'System & Description',
        cell: ({ row }) => {
          const sys = row.original;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', minWidth: '210px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                {sys.is_pinned && <Pin size={12} style={{ color: 'var(--warning)', flexShrink: 0 }} />}
                <Link
                  to="/dashboard/systems/$systemId"
                  params={{ systemId: String(sys.id) }}
                  style={{ fontWeight: 600, fontSize: '14.5px', color: 'var(--text-primary)' }}
                >
                  {sys.name}
                </Link>
                {sys.is_example && (
                  <span className="badge badge-info" style={{ fontSize: '10.5px' }}>
                    Template / Contoh
                  </span>
                )}
                {sys.environment && <span className="tag-pill">{sys.environment}</span>}
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.45, maxWidth: '340px' }}>
                {sys.description || 'No description provided.'}
              </p>
              {!isIntern && sys.created_by && (
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  Input oleh: <strong>{sys.created_by.full_name || sys.created_by.username}</strong> ({sys.created_by.role})
                </span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'links',
        header: 'Primary URL / Host',
        cell: ({ row }) => {
          const sys = row.original;
          const srv = sys.server || servers.find((s) => s.id === sys.server_id);
          return (
            <div className="endpoint-box" style={{ minWidth: '220px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                <a href={sys.links} target="_blank" rel="noreferrer" className="endpoint-url" style={{ color: 'var(--text-primary)' }}>
                  {sys.links}
                </a>
                <span className="endpoint-sub">{srv ? `${srv.name} (${srv.ip})` : 'Cloud / External'}</span>
              </div>
              <div style={{ display: 'flex', gap: '2px', flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={() => handleCopyUrl(sys.id, sys.links)}
                  className="icon-btn"
                  style={{ width: '26px', height: '26px', border: 'none', background: 'transparent' }}
                  title="Copy URL"
                >
                  {copiedId === sys.id ? <Check size={13} style={{ color: 'var(--success)' }} /> : <Copy size={13} />}
                </button>
                <a
                  href={sys.links}
                  target="_blank"
                  rel="noreferrer"
                  className="icon-btn"
                  style={{ width: '26px', height: '26px', border: 'none', background: 'transparent' }}
                  title="Open Website"
                >
                  <ExternalLink size={13} />
                </a>
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: (info) => renderStatusBadge(info.getValue() as string),
      },
      {
        accessorKey: 'type',
        header: 'Category & Stack',
        cell: ({ row }) => {
          const sys = row.original;
          return (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', maxWidth: '210px' }}>
              {sys.category && <span className="badge badge-info">{sys.category}</span>}
              {splitTechChips(sys.type).map((chip, i) => (
                <span key={i} className="mono-chip">
                  {chip}
                </span>
              ))}
            </div>
          );
        },
      },
      {
        id: 'owner_docs',
        header: 'PIC / Docs',
        cell: ({ row }) => {
          const sys = row.original;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '12.5px' }}>
              <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{sys.owner || 'Unassigned'}</span>
              <div style={{ display: 'flex', gap: '10px', color: 'var(--text-secondary)', fontSize: '12px' }} className="tabular-nums">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                  <FileText size={11} style={{ color: 'var(--accent)' }} /> {sys.docs_count ?? 0}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                  <StickyNote size={11} style={{ color: 'var(--warning)' }} /> {sys.notes_count ?? 0}
                </span>
              </div>
            </div>
          );
        },
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => {
          const system = row.original;
          const canMutateRow = !isViewer && !(isIntern && Boolean(system.is_example));
          return (
            <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', alignItems: 'center' }}>
              <Link
                to="/dashboard/systems/$systemId"
                params={{ systemId: String(system.id) }}
                className="btn btn-cobalt-outline btn-sm"
              >
                {isIntern && system.is_example ? 'Lihat Contoh' : 'View Docs & Notes'}
              </Link>
              {canMutateRow && (
                <>
                  <button
                    type="button"
                    onClick={() => togglePinMutation.mutate(system)}
                    className={`icon-btn ${system.is_pinned ? 'pinned' : ''}`}
                    title={system.is_pinned ? 'Unpin' : 'Pin to top'}
                  >
                    <Pin size={13} />
                  </button>
                  <button type="button" onClick={() => openEditModal(system)} className="icon-btn" title="Edit">
                    <Edit2 size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(system.id, system.name)}
                    className="icon-btn"
                    style={{ color: 'var(--danger)' }}
                    title="Delete"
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
    [servers, isViewer, isIntern, copiedId]
  );

  if (isLoadingSystems || isLoadingServers) {
    return (
      <div style={{ textAlign: 'center', padding: '64px' }}>
        <div style={{ width: '40px', height: '40px', border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 14px' }} />
        <p style={{ color: 'var(--text-secondary)' }}>Loading system directory...</p>
      </div>
    );
  }

  return (
    <div>
      {/* Stitch Page Header & Primary Controls */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px', marginBottom: '20px' }}>
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.2 }}>System Directory</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '4px' }}>
            Central registry of internal web services, host endpoints, operational runbooks, and notes.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          {/* Segmented Status Filter */}
          <div className="segmented-group" role="group" aria-label="Filter by status">
            {[
              { value: 'ALL', label: 'All Status' },
              { value: 'Active', label: 'Active' },
              { value: 'Maintenance', label: 'Maintenance' },
              { value: 'Offline', label: 'Offline' },
            ].map((st) => (
              <button
                key={st.value}
                type="button"
                className={`segmented-btn ${statusFilter === st.value ? 'active' : ''}`}
                onClick={() => setStatusFilter(st.value)}
              >
                {st.label}
              </button>
            ))}
          </div>

          <select
            className="form-select"
            style={{ width: 'auto', minWidth: '145px', padding: '6px 10px', fontSize: '12.5px', fontWeight: 600 }}
            value={envFilter}
            onChange={(e) => setEnvFilter(e.target.value)}
          >
            <option value="ALL">All Environments</option>
            <option value="Production">Production</option>
            <option value="Staging">Staging</option>
            <option value="Development">Development</option>
            <option value="Internal">Internal</option>
          </select>

          {!isViewer && (
            <button onClick={openCreateModal} className="btn btn-primary">
              <Plus size={16} />
              <span>Add System</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact Summary Stats */}
      {isIntern && (
        <div
          style={{
            marginBottom: '16px',
            padding: '14px 18px',
            borderRadius: 'var(--radius-lg)',
            background: 'var(--accent-soft)',
            border: '1px solid rgba(0, 55, 176, 0.22)',
            color: 'var(--accent-on-soft)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ fontSize: '13.5px', lineHeight: 1.5 }}>
            <strong>Halo {user?.full_name || user?.username} (Intern / PKL)!</strong> Di halaman ini kamu hanya melihat sistem yang kamu input sendiri dan sistem berlabel{' '}
            <strong>Template / Contoh</strong> (Read-Only) sebagai panduan penulisan dokumentasi. Kamu juga dapat membuka menu <strong>Servers</strong> untuk melihat spesifikasi server yang tersedia.
          </div>
          <button onClick={openCreateModal} className="btn btn-primary btn-sm">
            <Plus size={14} /> Input Sistem Baru
          </button>
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card">
          <div>
            <div className="stat-label">Web &amp; Systems</div>
            <div className="stat-value">{stats?.total_systems ?? systems.length}</div>
            <div className="stat-sub">
              <span style={{ color: 'var(--success)', fontWeight: 600 }}>{stats?.active_systems ?? 0} Active</span>
              {(stats?.maintenance_systems ?? 0) > 0 && ` · ${stats?.maintenance_systems} Maint.`}
            </div>
          </div>
          <div className="stat-icon" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
            <Globe size={18} />
          </div>
        </div>

        <Link to="/dashboard/documentations" className="stat-card" style={{ color: 'inherit' }}>
          <div>
            <div className="stat-label">Runbooks &amp; Docs</div>
            <div className="stat-value">{stats?.total_documentations ?? 0}</div>
            <div className="stat-sub">Browse all docs →</div>
          </div>
          <div className="stat-icon" style={{ background: 'var(--success-bg)', color: 'var(--success)' }}>
            <FileText size={18} />
          </div>
        </Link>

        <Link to="/dashboard/notes" className="stat-card" style={{ color: 'inherit' }}>
          <div>
            <div className="stat-label">Notes &amp; Logs</div>
            <div className="stat-value">{stats?.total_notes ?? 0}</div>
            <div className="stat-sub">System &amp; general notes →</div>
          </div>
          <div className="stat-icon" style={{ background: 'var(--warning-bg)', color: 'var(--warning)' }}>
            <StickyNote size={18} />
          </div>
        </Link>

        <Link to="/dashboard/servers" className="stat-card" style={{ color: 'inherit' }}>
          <div>
            <div className="stat-label">Host Servers</div>
            <div className="stat-value">{stats?.total_servers ?? servers.length}</div>
            <div className="stat-sub">Manage nodes →</div>
          </div>
          <div className="stat-icon" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-secondary)' }}>
            <ServerIcon size={18} />
          </div>
        </Link>

        <Link to="/dashboard/pending-requests" className="stat-card" style={{ color: 'inherit' }}>
          <div>
            <div className="stat-label">Pending Requests</div>
            <div className="stat-value">{stats?.pending_requests ?? 0}</div>
            <div className="stat-sub">Feature backlog →</div>
          </div>
          <div className="stat-icon" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>
            <Clock size={18} />
          </div>
        </Link>
      </div>

      {!!stats?.recent_docs?.length && (
        <section className="card" style={{ marginBottom: '20px' }}>
          <h2>Dokumen terbaru</h2>
          <ul>
            {stats.recent_docs.map(doc => (
              <li key={doc.id}>
                <Link to="/dashboard/documentations/$docId" params={{ docId: String(doc.id) }}>{doc.title}</Link>
                {' · '}{doc.server ? `Server · ${doc.server.name}` : doc.system?.name}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Stitch Category Pill Strip, Search & View Toggle */}
      <div className="pill-strip">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', flex: 1 }}>
          <div className="search-input-wrapper" style={{ maxWidth: '260px' }}>
            <Search size={14} className="search-icon" />
            <input
              type="text"
              className="form-input search-input"
              style={{ padding: '6px 10px 6px 32px', fontSize: '13px' }}
              placeholder="Filter by name, URL, IP, stack..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <select
            className="form-select"
            style={{ width: 'auto', minWidth: '150px', padding: '6px 10px', fontSize: '12.5px' }}
            value={serverFilter}
            onChange={(e) => setServerFilter(e.target.value)}
          >
            <option value="ALL">All Servers</option>
            <option value="NONE">Cloud / No Server</option>
            {servers.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.name}
              </option>
            ))}
          </select>

          <button type="button" className={`pill-btn ${categoryFilter === 'ALL' ? 'active' : ''}`} onClick={() => setCategoryFilter('ALL')}>
            All Categories
          </button>
          {uniqueCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`pill-btn ${categoryFilter === cat ? 'active' : ''}`}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat}
            </button>
          ))}

          <button
            type="button"
            className={`pill-btn ${pinnedOnly ? 'active' : ''}`}
            onClick={() => setPinnedOnly(!pinnedOnly)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
          >
            <Pin size={11} /> Pinned
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span className="tabular-nums" style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
            Showing {filteredSystems.length} of {systems.length} systems
          </span>

          <div className="view-toggle">
            <button type="button" className={viewMode === 'table' ? 'active' : ''} onClick={() => setViewMode('table')}>
              <TableIcon size={13} /> Table
            </button>
            <button type="button" className={viewMode === 'grid' ? 'active' : ''} onClick={() => setViewMode('grid')}>
              <LayoutGrid size={13} /> Cards
            </button>
          </div>
        </div>
      </div>

      {/* Main Systems Directory */}
      {viewMode === 'table' ? (
        <DataTable columns={columns} data={filteredSystems} hideSearch />
      ) : filteredSystems.length > 0 ? (
        <div className="systems-grid">
          {filteredSystems.map((sys) => {
            const extra = parseExtraLinks(sys.extra_links);
            const hostServer = sys.server || servers.find((s) => s.id === sys.server_id);
            return (
              <div key={sys.id} className={`system-card ${sys.is_pinned ? 'pinned' : ''}`}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <Link
                        to="/dashboard/systems/$systemId"
                        params={{ systemId: String(sys.id) }}
                        style={{ fontSize: '15.5px', fontWeight: 700, color: 'var(--text-primary)' }}
                      >
                        {sys.name}
                      </Link>
                      {renderStatusBadge(sys.status)}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginTop: '6px', flexWrap: 'wrap' }}>
                      {sys.category && <span className="badge badge-info">{sys.category}</span>}
                      {sys.environment && <span className="tag-pill">{sys.environment}</span>}
                      {splitTechChips(sys.type).map((c, i) => (
                        <span key={i} className="mono-chip">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                  {!isViewer && !(isIntern && Boolean(sys.is_example)) && (
                    <button
                      type="button"
                      onClick={() => togglePinMutation.mutate(sys)}
                      className={`icon-btn ${sys.is_pinned ? 'pinned' : ''}`}
                      title={sys.is_pinned ? 'Unpin' : 'Pin website'}
                    >
                      <Pin size={13} />
                    </button>
                  )}
                </div>

                <p className="system-card-desc">{sys.description || 'No description provided.'}</p>

                <div className="endpoint-box">
                  <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                    <a href={sys.links} target="_blank" rel="noreferrer" className="endpoint-url">
                      {sys.links}
                    </a>
                    <span className="endpoint-sub">{hostServer ? `${hostServer.name} (${hostServer.ip})` : 'Cloud / External'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(sys.id, sys.links)}
                    className="icon-btn"
                    style={{ width: '26px', height: '26px', border: 'none', background: 'transparent' }}
                    title="Copy URL"
                  >
                    {copiedId === sys.id ? <Check size={13} style={{ color: 'var(--success)' }} /> : <Copy size={13} />}
                  </button>
                </div>

                {extra.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                    {extra.slice(0, 3).map((lnk, i) => (
                      <a key={i} href={lnk.url} target="_blank" rel="noreferrer" className="link-pill">
                        <Link2 size={11} />
                        <span>{lnk.label}</span>
                      </a>
                    ))}
                    {extra.length > 3 && <span className="tag-pill">+{extra.length - 3}</span>}
                  </div>
                )}

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    borderTop: '1px solid var(--border-subtle)',
                    paddingTop: '12px',
                    marginTop: 'auto',
                  }}
                >
                  <div style={{ display: 'flex', gap: '12px', fontSize: '12px', color: 'var(--text-secondary)' }} className="tabular-nums">
                    {sys.owner && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <User size={12} /> {sys.owner}
                      </span>
                    )}
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <FileText size={12} style={{ color: 'var(--accent)' }} /> {sys.docs_count ?? 0}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <StickyNote size={12} style={{ color: 'var(--warning)' }} /> {sys.notes_count ?? 0}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '5px' }}>
                      <Link
                        to="/dashboard/systems/$systemId"
                        params={{ systemId: String(sys.id) }}
                        className="btn btn-cobalt-outline btn-sm"
                      >
                        {isIntern && sys.is_example ? 'Lihat Contoh' : 'View Docs'}
                      </Link>
                      {!isViewer && !(isIntern && Boolean(sys.is_example)) && (
                        <>
                          <button onClick={() => openEditModal(sys)} className="icon-btn" title="Edit">
                            <Edit2 size={13} />
                          </button>
                          <button
                            onClick={() => handleDelete(sys.id, sys.name)}
                            className="icon-btn"
                            style={{ color: 'var(--danger)' }}
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card" style={{ textAlign: 'center', padding: '56px 24px', color: 'var(--text-muted)' }}>
          <Globe size={34} style={{ margin: '0 auto 12px', opacity: 0.4 }} />
          <h3 style={{ marginBottom: '6px', color: 'var(--text-primary)' }}>No systems match your filters</h3>
          <p style={{ fontSize: '13.5px', marginBottom: '16px' }}>
            {systems.length === 0 ? 'Register your first internal website or service.' : 'Try adjusting search or status filters.'}
          </p>
          {!isViewer && systems.length === 0 && (
            <button onClick={openCreateModal} className="btn btn-primary btn-sm">
              <Plus size={14} /> Add System
            </button>
          )}
        </div>
      )}

      {/* Create / Edit System Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content large">
            <div className="modal-header">
              <h3 className="modal-title">{editingSystem ? 'Edit System' : 'Add New System'}</h3>
              <button className="modal-close" onClick={closeModal}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                {error && (
                  <div className="login-error">
                    <span>{error}</span>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">System / Website Name *</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Core Billing Ledger, Portal HRIS"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Tech Stack *</label>
                    <input
                      type="text"
                      className="form-input font-mono"
                      placeholder="e.g. Go, PostgreSQL 16, React"
                      value={type}
                      onChange={(e) => setType(e.target.value)}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Category / Team</label>
                    <input
                      type="text"
                      list="system-category-suggestions"
                      className="form-input"
                      placeholder="e.g. Platform, Internal Web"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    />
                    <datalist id="system-category-suggestions">
                      {SUGGESTED_SYSTEM_CATEGORIES.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Environment</label>
                    <select className="form-select" value={environment} onChange={(e) => setEnvironment(e.target.value)}>
                      <option value="Production">Production</option>
                      <option value="Staging">Staging</option>
                      <option value="Development">Development</option>
                      <option value="Internal">Internal</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Operational Status *</label>
                    <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
                      <option value="Active">Active</option>
                      <option value="Maintenance">Maintenance</option>
                      <option value="Deprecated">Deprecated</option>
                      <option value="Offline">Offline</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Primary URL / Endpoint *</label>
                    <input
                      type="text"
                      className="form-input font-mono"
                      placeholder="https://app.company.internal"
                      value={links}
                      onChange={(e) => setLinks(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Owner / PIC</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Raka Pratama / Platform Team"
                      value={owner}
                      onChange={(e) => setOwner(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Host Server (Optional)</label>
                  <select className="form-select" value={serverId} onChange={(e) => setServerId(e.target.value)}>
                    <option value="">-- Cloud / External (No Server) --</option>
                    {servers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.ip})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Extra Links */}
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label className="form-label" style={{ marginBottom: 0 }}>
                      Extra Links (Git Repo, Staging, Swagger, Grafana, Figma)
                    </label>
                    <button type="button" onClick={addExtraLinkRow} className="btn btn-secondary btn-sm">
                      <Plus size={12} /> Add Link
                    </button>
                  </div>
                  {extraLinks.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {extraLinks.map((lnk, idx) => (
                        <div key={idx} style={{ display: 'grid', gridTemplateColumns: '160px 1fr 34px', gap: '8px', alignItems: 'center' }}>
                          <input
                            type="text"
                            className="form-input"
                            placeholder="Label (e.g. GitHub)"
                            value={lnk.label}
                            onChange={(e) => updateExtraLinkRow(idx, 'label', e.target.value)}
                          />
                          <input
                            type="text"
                            className="form-input font-mono"
                            placeholder="https://..."
                            value={lnk.url}
                            onChange={(e) => updateExtraLinkRow(idx, 'url', e.target.value)}
                          />
                          <button type="button" onClick={() => removeExtraLinkRow(idx)} className="icon-btn" style={{ color: 'var(--danger)', height: '36px' }}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label">Short Description</label>
                  <textarea
                    className="form-textarea"
                    placeholder="Concise summary of what this website/service does and its primary responsibility..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-secondary)' }}>
                    <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} style={{ accentColor: 'var(--accent)' }} />
                    <Pin size={13} style={{ color: 'var(--warning)' }} />
                    Pin system to top of directory
                  </label>
                  {isAdmin && (
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: 'var(--accent-on-soft)' }}>
                      <input type="checkbox" checked={isExample} onChange={(e) => setIsExample(e.target.checked)} style={{ accentColor: 'var(--accent)' }} />
                      Jadikan Sistem Contoh / Template (terlihat Read-Only oleh semua akun Intern / PKL)
                    </label>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={createMutation.isPending || updateMutation.isPending}>
                  {editingSystem ? 'Save Changes' : 'Register System'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
