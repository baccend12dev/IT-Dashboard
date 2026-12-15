import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import { MarkdownEditor } from '../components/MarkdownEditor';
import {
  StickyNote,
  Plus,
  Search,
  Pin,
  Edit2,
  Trash2,
  X,
  Globe,
  ExternalLink,
} from 'lucide-react';
import {
  type Note,
  type System,
  NOTE_LABELS,
  getNoteLabelBadgeClass,
  parseTags,
} from '../types/models';

export const AllNotes: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isViewer = user?.role === 'Viewer';
  const isIntern = user?.role === 'Intern';

  // Filters
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState('ALL'); // ALL, GENERAL, or systemId
  const [labelFilter, setLabelFilter] = useState('ALL');

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [systemId, setSystemId] = useState(''); // '' means General / Standalone note
  const [title, setTitle] = useState('');
  const [label, setLabel] = useState('General');
  const [tags, setTags] = useState('');
  const [content, setContent] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: notes = [], isLoading } = useQuery<Note[]>({
    queryKey: ['all-notes'],
    queryFn: async () => {
      const response = await api.get('/api/notes');
      return response.data || [];
    },
  });

  const { data: systems = [] } = useQuery<System[]>({
    queryKey: ['systems'],
    queryFn: async () => {
      const response = await api.get('/api/systems/');
      return response.data || [];
    },
  });

  const editableSystems = useMemo(() => {
    return isIntern ? systems.filter((s) => !s.is_example) : systems;
  }, [systems, isIntern]);

  const filteredNotes = useMemo(() => {
    return notes.filter((n) => {
      if (scopeFilter === 'GENERAL' && n.system_id) return false;
      if (scopeFilter !== 'ALL' && scopeFilter !== 'GENERAL' && String(n.system_id) !== scopeFilter) return false;
      if (labelFilter !== 'ALL' && (n.label || 'General') !== labelFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${n.title} ${n.label || ''} ${n.tags || ''} ${n.content} ${n.system?.name || 'general'}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [notes, scopeFilter, labelFilter, search]);

  const saveMutation = useMutation({
    mutationFn: async (payload: {
      id?: number;
      system_id: number | null;
      clear_system?: boolean;
      title: string;
      label: string;
      tags: string;
      content: string;
      is_pinned: boolean;
    }) => {
      if (payload.id) {
        const res = await api.put(`/api/notes/${payload.id}`, {
          system_id: payload.system_id,
          clear_system: payload.clear_system,
          title: payload.title,
          label: payload.label,
          tags: payload.tags,
          content: payload.content,
          is_pinned: payload.is_pinned,
        });
        return res.data;
      }
      const res = await api.post('/api/notes', {
        system_id: payload.system_id,
        title: payload.title,
        label: payload.label,
        tags: payload.tags,
        content: payload.content,
        is_pinned: payload.is_pinned,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-notes'] });
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      queryClient.invalidateQueries({ queryKey: ['systems'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      closeModal();
    },
    onError: (err: any) => {
      setError(err.response?.data?.error || 'Failed to save note');
    },
  });

  const togglePinMutation = useMutation({
    mutationFn: async (note: Note) => {
      const res = await api.put(`/api/notes/${note.id}`, { is_pinned: !note.is_pinned });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-notes'] });
      queryClient.invalidateQueries({ queryKey: ['notes'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/api/notes/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-notes'] });
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      queryClient.invalidateQueries({ queryKey: ['systems'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
    },
  });

  const openCreateModal = () => {
    setEditingNote(null);
    setSystemId('');
    setTitle('');
    setLabel('General');
    setTags('');
    setContent('');
    setIsPinned(false);
    setError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (note: Note) => {
    setEditingNote(note);
    setSystemId(note.system_id ? String(note.system_id) : '');
    setTitle(note.title);
    setLabel(note.label || 'General');
    setTags(note.tags || '');
    setContent(note.content);
    setIsPinned(Boolean(note.is_pinned));
    setError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingNote(null);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError('Title dan Content wajib diisi');
      return;
    }
    const parsedSysId = systemId ? Number(systemId) : null;
    saveMutation.mutate({
      id: editingNote?.id,
      system_id: parsedSysId,
      clear_system: Boolean(editingNote && !parsedSysId),
      title: title.trim(),
      label,
      tags: tags.trim(),
      content,
      is_pinned: isPinned,
    });
  };

  if (isLoading) {
    return (
      <div style={{ textAlign: 'center', padding: '64px' }}>
        <div style={{ width: '45px', height: '45px', border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }} />
        <p style={{ color: 'var(--text-secondary)' }}>Loading notes...</p>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.2 }}>Notes &amp; Cheat Sheets</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '4px' }}>
            Bebas catat apa saja — catatan umum (cheat sheet, server, meeting) maupun catatan terikat pada website tertentu.
          </p>
        </div>
        {!isViewer && (
          <button onClick={openCreateModal} className="btn btn-primary">
            <Plus size={16} />
            <span>Add Note</span>
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="filter-bar">
        <div className="filter-controls">
          <div className="search-input-wrapper" style={{ maxWidth: '300px' }}>
            <Search size={15} className="search-icon" />
            <input
              type="text"
              className="form-input search-input"
              placeholder="Cari judul, isi, atau tag..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select className="form-select" style={{ width: 'auto', minWidth: '190px' }} value={scopeFilter} onChange={(e) => setScopeFilter(e.target.value)}>
            <option value="ALL">All Notes (General + Systems)</option>
            <option value="GENERAL">General / Standalone Only</option>
            {systems.map((s) => (
              <option key={s.id} value={String(s.id)}>
                Web: {s.name}
              </option>
            ))}
          </select>

          <select className="form-select" style={{ width: 'auto', minWidth: '150px' }} value={labelFilter} onChange={(e) => setLabelFilter(e.target.value)}>
            <option value="ALL">All Labels</option>
            {NOTE_LABELS.map((lbl) => (
              <option key={lbl} value={lbl}>
                {lbl}
              </option>
            ))}
          </select>
        </div>
        <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
          {filteredNotes.length} note{filteredNotes.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Notes Grid */}
      {filteredNotes.length > 0 ? (
        <div className="notes-grid">
          {filteredNotes.map((note) => (
            <div key={note.id} className={`note-card ${note.is_pinned ? 'pinned' : ''}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {note.is_pinned && <Pin size={13} style={{ color: 'var(--warning)', flexShrink: 0 }} />}
                    <h3 style={{ fontSize: '15.5px', fontWeight: 600 }}>{note.title}</h3>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '7px', flexWrap: 'wrap' }}>
                    <span className={`badge ${getNoteLabelBadgeClass(note.label)}`}>{note.label || 'General'}</span>
                    {note.system ? (
                      <Link
                        to="/dashboard/systems/$systemId"
                        params={{ systemId: String(note.system.id) }}
                        className="link-pill"
                        style={{ padding: '1px 8px', fontSize: '11px' }}
                      >
                        <Globe size={10} />
                        <span>{note.system.name}</span>
                        <ExternalLink size={9} />
                      </Link>
                    ) : (
                      <span className="tag-pill">General Note</span>
                    )}
                  </div>
                </div>

                {!isViewer && !(isIntern && Boolean(note.system?.is_example)) && (
                  <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                    <button
                      onClick={() => togglePinMutation.mutate(note)}
                      className={`icon-btn ${note.is_pinned ? 'pinned' : ''}`}
                      style={{ padding: '5px' }}
                      title={note.is_pinned ? 'Unpin' : 'Pin'}
                    >
                      <Pin size={12} />
                    </button>
                    <button onClick={() => openEditModal(note)} className="icon-btn" style={{ padding: '5px' }} title="Edit">
                      <Edit2 size={12} />
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`Delete note "${note.title}"?`)) deleteMutation.mutate(note.id);
                      }}
                      className="icon-btn"
                      style={{ padding: '5px', color: 'var(--danger)' }}
                      title="Delete"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                )}
              </div>

              <div className="note-body-box">
                <MarkdownRenderer content={note.content} compact />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginTop: 'auto' }}>
                <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                  {parseTags(note.tags).map((t) => (
                    <span key={t} className="tag-pill">
                      #{t}
                    </span>
                  ))}
                </div>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  {note.author ? `${note.author} · ` : ''}
                  {new Date(note.updated_at || note.created_at).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card" style={{ textAlign: 'center', padding: '56px 24px', color: 'var(--text-muted)' }}>
          <StickyNote size={36} style={{ margin: '0 auto 12px', opacity: 0.35 }} />
          <h3 style={{ color: 'var(--text-secondary)', marginBottom: '6px' }}>Belum ada catatan</h3>
          <p style={{ fontSize: '13px', marginBottom: '16px' }}>Buat catatan umum (cheat sheet, config, meeting) atau catatan khusus website.</p>
          {!isViewer && (
            <button onClick={openCreateModal} className="btn btn-primary btn-sm">
              <Plus size={14} /> Add First Note
            </button>
          )}
        </div>
      )}

      {/* Create / Edit Note Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content xl">
            <div className="modal-header">
              <h3 className="modal-title">{editingNote ? 'Edit Note' : 'Create New Note'}</h3>
              <button className="modal-close" onClick={closeModal}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                {error && (
                  <div className="login-error" style={{ marginBottom: '16px' }}>
                    {error}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Note Title *</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Docker Compose Cheat Sheet / Catatan Rilis"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Attach to Website (Opsional)</label>
                    <select className="form-select" value={systemId} onChange={(e) => setSystemId(e.target.value)}>
                      <option value="">-- General / Standalone Note --</option>
                      {editableSystems.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', gap: '14px' }}>
                  <div className="form-group">
                    <label className="form-label">Label</label>
                    <select className="form-select" value={label} onChange={(e) => setLabel(e.target.value)}>
                      {NOTE_LABELS.map((lbl) => (
                        <option key={lbl} value={lbl}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Tags (pisah koma)</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="linux, ssh, backup, deploy"
                      value={tags}
                      onChange={(e) => setTags(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Content (Markdown Supported) *</label>
                  <MarkdownEditor value={content} onChange={setContent} minHeight={240} />
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-secondary)' }}>
                  <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} style={{ accentColor: 'var(--accent)' }} />
                  <Pin size={13} style={{ color: 'var(--warning)' }} />
                  Pin catatan ini di paling atas
                </label>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saveMutation.isPending}>
                  Save Note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
