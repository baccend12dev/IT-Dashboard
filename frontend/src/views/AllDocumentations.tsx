import React, { useMemo, useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import { MarkdownEditor } from '../components/MarkdownEditor';
import {
  FileText,
  Plus,
  Search,
  Pin,
  Edit2,
  Trash2,
  Download,
  Tag,
  X,
  ExternalLink,
} from 'lucide-react';
import {
  type Documentation,
  type System,
  SUGGESTED_DOC_CATEGORIES,
  downloadMarkdownFile,
  parseTags,
} from '../types/models';

export const AllDocumentations: React.FC = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isViewer = user?.role === 'Viewer';
  const isIntern = user?.role === 'Intern';

  // Filters
  const [search, setSearch] = useState('');
  const [systemFilter, setSystemFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [selectedDoc, setSelectedDoc] = useState<Documentation | null>(null);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<Documentation | null>(null);
  const [systemId, setSystemId] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Technical Flow');
  const [tags, setTags] = useState('');
  const [content, setContent] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: docs = [], isLoading } = useQuery<Documentation[]>({
    queryKey: ['all-docs'],
    queryFn: async () => {
      const response = await api.get('/api/documentations');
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

  const categories = useMemo(() => {
    return Array.from(new Set(docs.map((d) => d.category).filter(Boolean))).sort();
  }, [docs]);

  const filteredDocs = useMemo(() => {
    return docs.filter((d) => {
      if (systemFilter !== 'ALL' && String(d.system_id) !== systemFilter) return false;
      if (categoryFilter !== 'ALL' && d.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${d.title} ${d.category} ${d.tags || ''} ${d.content} ${d.system?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [docs, systemFilter, categoryFilter, search]);

  useEffect(() => {
    if (filteredDocs.length > 0) {
      if (!selectedDoc || !filteredDocs.some((d) => d.id === selectedDoc.id)) {
        setSelectedDoc(filteredDocs[0]);
      } else {
        const refreshed = docs.find((d) => d.id === selectedDoc.id);
        if (refreshed && refreshed !== selectedDoc) setSelectedDoc(refreshed);
      }
    } else {
      setSelectedDoc(null);
    }
  }, [docs, filteredDocs, selectedDoc]);

  const saveMutation = useMutation({
    mutationFn: async (payload: { id?: number; system_id: number; title: string; category: string; tags: string; content: string; is_pinned: boolean }) => {
      if (payload.id) {
        const res = await api.put(`/api/documentations/${payload.id}`, {
          title: payload.title,
          category: payload.category,
          tags: payload.tags,
          content: payload.content,
          is_pinned: payload.is_pinned,
        });
        return res.data;
      }
      const res = await api.post(`/api/systems/${payload.system_id}/documentations`, {
        title: payload.title,
        category: payload.category,
        tags: payload.tags,
        content: payload.content,
        is_pinned: payload.is_pinned,
      });
      return res.data;
    },
    onSuccess: (saved: Documentation) => {
      queryClient.invalidateQueries({ queryKey: ['all-docs'] });
      queryClient.invalidateQueries({ queryKey: ['docs', String(saved.system_id)] });
      queryClient.invalidateQueries({ queryKey: ['systems'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setSelectedDoc(saved);
      closeModal();
    },
    onError: (err: any) => {
      setError(err.response?.data?.error || 'Failed to save documentation');
    },
  });

  const togglePinMutation = useMutation({
    mutationFn: async (doc: Documentation) => {
      const res = await api.put(`/api/documentations/${doc.id}`, { is_pinned: !doc.is_pinned });
      return res.data;
    },
    onSuccess: (updated: Documentation) => {
      queryClient.invalidateQueries({ queryKey: ['all-docs'] });
      queryClient.invalidateQueries({ queryKey: ['docs', String(updated.system_id)] });
      setSelectedDoc(updated);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (doc: Documentation) => {
      await api.delete(`/api/documentations/${doc.id}`);
      return doc;
    },
    onSuccess: (deleted) => {
      queryClient.invalidateQueries({ queryKey: ['all-docs'] });
      queryClient.invalidateQueries({ queryKey: ['docs', String(deleted.system_id)] });
      queryClient.invalidateQueries({ queryKey: ['systems'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      if (selectedDoc?.id === deleted.id) setSelectedDoc(null);
    },
  });

  const openCreateModal = () => {
    setEditingDoc(null);
    setSystemId(editableSystems.length > 0 ? String(editableSystems[0].id) : '');
    setTitle('');
    setCategory('Technical Flow');
    setTags('');
    setContent('');
    setIsPinned(false);
    setError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (doc: Documentation) => {
    setEditingDoc(doc);
    setSystemId(String(doc.system_id));
    setTitle(doc.title);
    setCategory(doc.category);
    setTags(doc.tags || '');
    setContent(doc.content);
    setIsPinned(Boolean(doc.is_pinned));
    setError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingDoc(null);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoc && !systemId) {
      setError('Pilih website / sistem terlebih dahulu');
      return;
    }
    if (!title.trim() || !category.trim() || !content.trim()) {
      setError('Title, Category, dan Content wajib diisi');
      return;
    }
    saveMutation.mutate({
      id: editingDoc?.id,
      system_id: Number(systemId),
      title: title.trim(),
      category: category.trim(),
      tags: tags.trim(),
      content,
      is_pinned: isPinned,
    });
  };

  if (isLoading) {
    return (
      <div style={{ textAlign: 'center', padding: '64px' }}>
        <div style={{ width: '45px', height: '45px', border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }} />
        <p style={{ color: 'var(--text-secondary)' }}>Loading knowledge base...</p>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.2 }}>Runbooks &amp; Documentations</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginTop: '4px' }}>
            Jelajahi seluruh dokumentasi teknis &amp; bisnis lintas website dalam satu tempat.
          </p>
        </div>
        {!isViewer && (
          <button onClick={openCreateModal} className="btn btn-primary" disabled={editableSystems.length === 0}>
            <Plus size={16} />
            <span>New Documentation</span>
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
              placeholder="Cari judul, isi, atau tag dokumen..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select className="form-select" style={{ width: 'auto', minWidth: '180px' }} value={systemFilter} onChange={(e) => setSystemFilter(e.target.value)}>
            <option value="ALL">All Websites / Systems</option>
            {systems.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.name}
              </option>
            ))}
          </select>

          <select className="form-select" style={{ width: 'auto', minWidth: '170px' }} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="ALL">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <span style={{ fontSize: '12.5px', color: 'var(--text-muted)' }}>
          {filteredDocs.length} document{filteredDocs.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Split Explorer */}
      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: '20px', alignItems: 'start' }}>
        {/* Left List */}
        <div className="card" style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '72vh', overflowY: 'auto' }}>
          {filteredDocs.length > 0 ? (
            filteredDocs.map((doc) => (
              <button
                key={doc.id}
                onClick={() => setSelectedDoc(doc)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'start',
                  width: '100%',
                  padding: '11px 12px',
                  background: selectedDoc?.id === doc.id ? 'var(--accent-soft)' : 'transparent',
                  border: '1px solid',
                  borderColor: selectedDoc?.id === doc.id ? 'rgba(0, 55, 176, 0.25)' : 'transparent',
                  borderRadius: 'var(--radius-md)',
                  color: selectedDoc?.id === doc.id ? 'var(--accent-on-soft)' : 'var(--text-secondary)',
                  textAlign: 'left',
                  cursor: 'pointer',
                  transition: 'var(--transition-smooth)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', width: '100%' }}>
                  {doc.is_pinned && <Pin size={11} style={{ color: 'var(--warning)', flexShrink: 0 }} />}
                  <span style={{ fontWeight: 600, fontSize: '13.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', flex: 1 }}>
                    {doc.title}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '5px', flexWrap: 'wrap' }}>
                  {doc.system && (
                    <span className="badge badge-info" style={{ fontSize: '10.5px', padding: '1px 6px' }}>
                      {doc.system.name}
                    </span>
                  )}
                  <span style={{ fontSize: '10.5px', background: 'var(--bg-tertiary)', padding: '1px 6px', borderRadius: '4px', color: 'var(--text-muted)' }}>
                    {doc.category}
                  </span>
                </div>
              </button>
            ))
          ) : (
            <div style={{ textAlign: 'center', padding: '32px 12px', color: 'var(--text-muted)', fontSize: '13px' }}>
              Belum ada dokumentasi yang cocok.
            </div>
          )}
        </div>

        {/* Right Preview */}
        <div className="card">
          {selectedDoc ? (
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  flexWrap: 'wrap',
                  gap: '12px',
                  borderBottom: '1px solid var(--border)',
                  paddingBottom: '16px',
                  marginBottom: '20px',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {selectedDoc.is_pinned && <Pin size={15} style={{ color: 'var(--warning)' }} />}
                    <h2 style={{ fontSize: '22px' }}>{selectedDoc.title}</h2>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
                    {selectedDoc.system && (
                      <Link
                        to="/dashboard/systems/$systemId"
                        params={{ systemId: String(selectedDoc.system.id) }}
                        className="link-pill"
                        style={{ padding: '2px 9px', fontSize: '11.5px' }}
                      >
                        <span>{selectedDoc.system.name}</span>
                        <ExternalLink size={10} />
                      </Link>
                    )}
                    <span className="badge badge-info">{selectedDoc.category}</span>
                    {parseTags(selectedDoc.tags).map((t) => (
                      <span key={t} className="tag-pill">
                        <Tag size={10} /> {t}
                      </span>
                    ))}
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '8px' }}>
                    {selectedDoc.author && <span>Author: <strong>{selectedDoc.author}</strong> · </span>}
                    Updated: {new Date(selectedDoc.updated_at || selectedDoc.created_at).toLocaleString('id-ID')}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => downloadMarkdownFile(selectedDoc.title, selectedDoc.content)}
                    className="btn btn-secondary btn-sm"
                  >
                    <Download size={12} /> .md
                  </button>
                  {!isViewer && !(isIntern && Boolean(selectedDoc.system?.is_example)) && (
                    <>
                      <button
                        type="button"
                        onClick={() => togglePinMutation.mutate(selectedDoc)}
                        className={`icon-btn ${selectedDoc.is_pinned ? 'pinned' : ''}`}
                      >
                        <Pin size={13} />
                      </button>
                      <button type="button" onClick={() => openEditModal(selectedDoc)} className="btn btn-secondary btn-sm">
                        <Edit2 size={12} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete documentation "${selectedDoc.title}"?`)) deleteMutation.mutate(selectedDoc);
                        }}
                        className="btn btn-danger btn-sm"
                      >
                        <Trash2 size={12} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="markdown-preview">
                <MarkdownRenderer content={selectedDoc.content} />
              </div>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '72px 20px', color: 'var(--text-muted)' }}>
              <FileText size={36} style={{ margin: '0 auto 12px', opacity: 0.35 }} />
              <p>Pilih dokumentasi dari daftar di kiri untuk membaca atau buat dokumen baru.</p>
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content xl">
            <div className="modal-header">
              <h3 className="modal-title">{editingDoc ? 'Edit Documentation' : 'Create New Documentation'}</h3>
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
                <div style={{ display: 'grid', gridTemplateColumns: editingDoc ? '1fr 220px 200px' : '220px 1fr 200px', gap: '14px' }}>
                  {!editingDoc && (
                    <div className="form-group">
                      <label className="form-label">Website / System *</label>
                      <select className="form-select" value={systemId} onChange={(e) => setSystemId(e.target.value)}>
                        <option value="" disabled>
                          -- Pilih Sistem --
                        </option>
                        {editableSystems.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="form-group">
                    <label className="form-label">Document Title *</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Panduan Deployment & Nginx"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Category (Bisa Custom) *</label>
                    <input
                      type="text"
                      list="all-doc-categories"
                      className="form-input"
                      placeholder="Pilih atau ketik bebas..."
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    />
                    <datalist id="all-doc-categories">
                      {SUGGESTED_DOC_CATEGORIES.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Tags (pisah koma)</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="docker, api, nginx, onboarding"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Markdown Content *</label>
                  <MarkdownEditor
                    value={content}
                    onChange={setContent}
                    minHeight={280}
                    showTemplates
                    onSelectTemplate={(tpl) => {
                      if (!title.trim()) setTitle(tpl.name);
                      setCategory(tpl.category);
                      setContent(tpl.content);
                    }}
                  />
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-secondary)' }}>
                  <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} style={{ accentColor: 'var(--accent)' }} />
                  <Pin size={13} style={{ color: 'var(--warning)' }} />
                  Pin dokumen ini
                </label>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saveMutation.isPending}>
                  Save Document
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
