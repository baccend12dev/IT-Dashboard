import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, Link } from '@tanstack/react-router';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { MarkdownRenderer } from '../components/MarkdownRenderer';
import { MarkdownEditor } from '../components/MarkdownEditor';
import {
  ChevronRight,
  ChevronLeft,
  Plus,
  Edit2,
  Trash2,
  X,
  Server as ServerIcon,
  StickyNote,
  Award,
  FileText,
  ExternalLink,
  Copy,
  Check,
  Pin,
  Download,
  Tag,
  Search,
  Link2,
  Globe,
  Info,
} from 'lucide-react';
import {
  type Documentation,
  type FeatureRequest,
  type Note,
  type System,
  NOTE_LABELS,
  SUGGESTED_DOC_CATEGORIES,
  downloadMarkdownFile,
  getNoteLabelBadgeClass,
  parseExtraLinks,
  parseTags,
} from '../types/models';

export const SystemDetail: React.FC = () => {
  const { systemId } = useParams({ strict: false });
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isViewer = user?.role === 'Viewer';
  const isIntern = user?.role === 'Intern';

  // Active tab state inside main 8-col pane (defaults to Docs just like Stitch!)
  const [activeTab, setActiveTab] = useState<'docs' | 'notes' | 'features'>('docs');

  // Sub-resource Modal states
  const [activeModal, setActiveModal] = useState<'none' | 'note' | 'feature' | 'doc'>('none');
  const [editingItem, setEditingItem] = useState<any>(null);

  // Shared form inputs
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Technical Flow');
  const [label, setLabel] = useState('General');
  const [tags, setTags] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [status, setStatus] = useState('Pending');
  const [error, setError] = useState<string | null>(null);

  // Filters inside tabs
  const [docSearch, setDocSearch] = useState('');
  const [docCategoryFilter, setDocCategoryFilter] = useState('ALL');
  const [noteSearch, setNoteSearch] = useState('');
  const [noteLabelFilter, setNoteLabelFilter] = useState('ALL');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Selected document for preview
  const [selectedDoc, setSelectedDoc] = useState<Documentation | null>(null);

  // Queries
  const { data: system, isLoading: isLoadingSystem } = useQuery<System>({
    queryKey: ['system', systemId],
    queryFn: async () => {
      const response = await api.get(`/api/systems/${systemId}`);
      return response.data;
    },
  });

  const { data: notes } = useQuery<Note[]>({
    queryKey: ['notes', systemId],
    queryFn: async () => {
      const response = await api.get(`/api/systems/${systemId}/notes`);
      return response.data;
    },
    enabled: !!systemId,
  });
  const noteList = notes || [];

  const { data: features } = useQuery<FeatureRequest[]>({
    queryKey: ['features', systemId],
    queryFn: async () => {
      const response = await api.get(`/api/systems/${systemId}/feature-requests`);
      return response.data;
    },
    enabled: !!systemId,
  });
  const featureList = features || [];

  const { data: docs } = useQuery<Documentation[]>({
    queryKey: ['docs', systemId],
    queryFn: async () => {
      const response = await api.get(`/api/systems/${systemId}/documentations`);
      return response.data;
    },
    enabled: !!systemId,
  });
  const docList = docs || [];

  const docCategories = useMemo(() => Array.from(new Set(docList.map((d) => d.category).filter(Boolean))), [docList]);

  const filteredDocs = useMemo(() => {
    return docList.filter((d) => {
      if (docCategoryFilter !== 'ALL' && d.category !== docCategoryFilter) return false;
      if (docSearch.trim()) {
        const q = docSearch.toLowerCase();
        const hay = `${d.title} ${d.category} ${d.tags || ''} ${d.content}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [docList, docCategoryFilter, docSearch]);

  const filteredNotes = useMemo(() => {
    return noteList.filter((n) => {
      if (noteLabelFilter !== 'ALL' && (n.label || 'General') !== noteLabelFilter) return false;
      if (noteSearch.trim()) {
        const q = noteSearch.toLowerCase();
        const hay = `${n.title} ${n.label || ''} ${n.tags || ''} ${n.content}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [noteList, noteLabelFilter, noteSearch]);

  useEffect(() => {
    if (filteredDocs.length > 0) {
      if (!selectedDoc) {
        setSelectedDoc(filteredDocs[0]);
      } else {
        const refreshed = docList.find((d) => d.id === selectedDoc.id);
        if (refreshed && refreshed !== selectedDoc) {
          setSelectedDoc(refreshed);
        }
      }
    }
  }, [docList, filteredDocs, selectedDoc]);

  // Mutations
  const noteMutation = useMutation({
    mutationFn: async (payload: { id?: number; title: string; label: string; tags: string; content: string; is_pinned: boolean }) => {
      if (payload.id) {
        const response = await api.put(`/api/notes/${payload.id}`, payload);
        return response.data;
      }
      const response = await api.post(`/api/systems/${systemId}/notes`, payload);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes', systemId] });
      queryClient.invalidateQueries({ queryKey: ['all-notes'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      closeModal();
    },
    onError: (err: any) => setError(err.response?.data?.error || 'Failed to save note'),
  });

  const toggleNotePinMutation = useMutation({
    mutationFn: async (note: Note) => {
      const response = await api.put(`/api/notes/${note.id}`, { is_pinned: !note.is_pinned });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes', systemId] });
      queryClient.invalidateQueries({ queryKey: ['all-notes'] });
    },
  });

  const featureMutation = useMutation({
    mutationFn: async (payload: { id?: number; title: string; description: string; status?: string }) => {
      if (payload.id) {
        const response = await api.put(`/api/feature-requests/${payload.id}`, {
          title: payload.title,
          description: payload.description,
          status: payload.status,
        });
        return response.data;
      }
      const response = await api.post(`/api/systems/${systemId}/feature-requests`, {
        title: payload.title,
        description: payload.description,
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['features', systemId] });
      queryClient.invalidateQueries({ queryKey: ['pending-features'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      closeModal();
    },
    onError: (err: any) => setError(err.response?.data?.error || 'Failed to save feature request'),
  });

  const docMutation = useMutation({
    mutationFn: async (payload: { id?: number; title: string; category: string; tags: string; content: string; is_pinned: boolean }) => {
      if (payload.id) {
        const response = await api.put(`/api/documentations/${payload.id}`, payload);
        return response.data;
      }
      const response = await api.post(`/api/systems/${systemId}/documentations`, payload);
      return response.data;
    },
    onSuccess: (data: Documentation) => {
      queryClient.invalidateQueries({ queryKey: ['docs', systemId] });
      queryClient.invalidateQueries({ queryKey: ['all-docs'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setSelectedDoc(data);
      closeModal();
    },
    onError: (err: any) => setError(err.response?.data?.error || 'Failed to save documentation'),
  });

  const toggleDocPinMutation = useMutation({
    mutationFn: async (doc: Documentation) => {
      const response = await api.put(`/api/documentations/${doc.id}`, { is_pinned: !doc.is_pinned });
      return response.data;
    },
    onSuccess: (updated: Documentation) => {
      queryClient.invalidateQueries({ queryKey: ['docs', systemId] });
      queryClient.invalidateQueries({ queryKey: ['all-docs'] });
      if (selectedDoc?.id === updated.id) setSelectedDoc(updated);
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: async (payload: { type: 'note' | 'feature' | 'doc'; id: number }) => {
      let endpoint = '';
      if (payload.type === 'note') endpoint = `/api/notes/${payload.id}`;
      else if (payload.type === 'feature') endpoint = `/api/feature-requests/${payload.id}`;
      else if (payload.type === 'doc') endpoint = `/api/documentations/${payload.id}`;
      await api.delete(endpoint);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      if (variables.type === 'note') {
        queryClient.invalidateQueries({ queryKey: ['notes', systemId] });
        queryClient.invalidateQueries({ queryKey: ['all-notes'] });
      } else if (variables.type === 'feature') {
        queryClient.invalidateQueries({ queryKey: ['features', systemId] });
        queryClient.invalidateQueries({ queryKey: ['pending-features'] });
      } else if (variables.type === 'doc') {
        queryClient.invalidateQueries({ queryKey: ['docs', systemId] });
        queryClient.invalidateQueries({ queryKey: ['all-docs'] });
        if (selectedDoc && selectedDoc.id === variables.id) setSelectedDoc(null);
      }
    },
    onError: (err: any) => alert(err.response?.data?.error || 'Failed to delete record'),
  });

  const openNoteModal = (note?: Note) => {
    if (note) {
      setEditingItem(note);
      setTitle(note.title);
      setLabel(note.label || 'General');
      setTags(note.tags || '');
      setContent(note.content);
      setIsPinned(Boolean(note.is_pinned));
    } else {
      setEditingItem(null);
      setTitle('');
      setLabel('General');
      setTags('');
      setContent('');
      setIsPinned(false);
    }
    setError(null);
    setActiveModal('note');
  };

  const openFeatureModal = (feature?: FeatureRequest) => {
    if (feature) {
      setEditingItem(feature);
      setTitle(feature.title);
      setContent(feature.description);
      setStatus(feature.status);
    } else {
      setEditingItem(null);
      setTitle('');
      setContent('');
      setStatus('Pending');
    }
    setError(null);
    setActiveModal('feature');
  };

  const openDocModal = (doc?: Documentation) => {
    if (doc) {
      setEditingItem(doc);
      setTitle(doc.title);
      setCategory(doc.category);
      setTags(doc.tags || '');
      setContent(doc.content);
      setIsPinned(Boolean(doc.is_pinned));
    } else {
      setEditingItem(null);
      setTitle('');
      setCategory('Technical Flow');
      setTags('');
      setContent('');
      setIsPinned(false);
    }
    setError(null);
    setActiveModal('doc');
  };

  const closeModal = () => {
    setActiveModal('none');
    setEditingItem(null);
    setError(null);
  };

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError('Title and Content are required');
      return;
    }
    noteMutation.mutate({ id: editingItem?.id, title: title.trim(), label, tags: tags.trim(), content, is_pinned: isPinned });
  };

  const handleFeatureSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError('Title and Description are required');
      return;
    }
    featureMutation.mutate({ id: editingItem?.id, title: title.trim(), description: content, status });
  };

  const handleDocSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !category.trim() || !content.trim()) {
      setError('Title, Category, and Content are required');
      return;
    }
    docMutation.mutate({
      id: editingItem?.id,
      title: title.trim(),
      category: category.trim(),
      tags: tags.trim(),
      content,
      is_pinned: isPinned,
    });
  };

  const handleDeleteItem = (type: 'note' | 'feature' | 'doc', id: number, itemTitle: string) => {
    if (confirm(`Are you sure you want to delete this ${type} "${itemTitle}"?`)) {
      deleteItemMutation.mutate({ type, id });
    }
  };

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  if (isLoadingSystem) {
    return (
      <div style={{ textAlign: 'center', padding: '64px' }}>
        <div style={{ width: '40px', height: '40px', border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 14px' }} />
        <p style={{ color: 'var(--text-secondary)' }}>Loading system runbook...</p>
      </div>
    );
  }

  if (!system) {
    return (
      <div className="card" style={{ textAlign: 'center', padding: '48px' }}>
        <h3>System not found</h3>
        <p style={{ color: 'var(--text-muted)', margin: '10px 0 20px' }}>The requested system does not exist or has been deleted.</p>
        <Link to="/dashboard" className="btn btn-secondary">
          <ChevronLeft size={16} /> Back to Directory
        </Link>
      </div>
    );
  }

  const extraLinks = parseExtraLinks(system.extra_links);
  const isReadOnlyExample = isIntern && Boolean(system.is_example);
  const canMutate = !isViewer && !isReadOnlyExample;
  const statusClass =
    system.status === 'Active' || system.status === 'Online'
      ? 'badge-success'
      : system.status === 'Maintenance'
      ? 'badge-warning'
      : 'badge-danger';

  return (
    <div>
      {isReadOnlyExample && (
        <div
          style={{
            marginBottom: '16px',
            padding: '12px 16px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--accent-soft)',
            border: '1px solid rgba(0, 55, 176, 0.22)',
            color: 'var(--accent-on-soft)',
            fontSize: '13.5px',
          }}
        >
          <strong>Mode Referensi (Read-Only):</strong> Ini adalah sistem contoh lengkap dengan dokumentasi &amp; catatan. Gunakan format ini sebagai panduan saat menginput sistem milikmu sendiri di halaman{' '}
          <Link to="/dashboard" style={{ textDecoration: 'underline', fontWeight: 600 }}>
            System Directory
          </Link>
          .
        </div>
      )}

      {/* Stitch System Context Header & Metadata Strip */}
      <div className="detail-context-strip">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
          <div>
            <nav aria-label="Breadcrumb" style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
              <Link to="/dashboard" style={{ color: 'var(--text-secondary)' }}>
                Systems
              </Link>
              <ChevronRight size={14} />
              <span style={{ color: 'var(--text-primary)' }}>{system.name}</span>
            </nav>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '26px', fontWeight: 700, letterSpacing: '-0.02em' }}>{system.name}</h1>
              <span className={`badge ${statusClass}`}>
                <span className="badge-dot" />
                {system.status}
              </span>
              {system.is_example && <span className="badge badge-info">Template / Contoh</span>}
              {system.category && <span className="badge badge-info">{system.category}</span>}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <a href={system.links} target="_blank" rel="noreferrer" className="btn btn-cobalt-outline btn-sm">
              <Globe size={14} />
              <span>Open Website</span>
              <ExternalLink size={12} />
            </a>
            {canMutate && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('docs');
                    openDocModal();
                  }}
                  className="btn btn-primary btn-sm"
                >
                  <Plus size={14} /> Add Doc
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('notes');
                    openNoteModal();
                  }}
                  className="btn btn-secondary btn-sm"
                >
                  <Plus size={14} /> Add Note
                </button>
              </>
            )}
          </div>
        </div>

        {/* Stitch 5-Column Quick Metadata Strip */}
        <div className="metadata-strip-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span className="detail-label">Host / Server</span>
            <span className="font-mono" style={{ fontSize: '12.5px', color: 'var(--text-primary)' }}>
              {system.server ? `${system.server.name} (${system.server.ip})` : 'Cloud / External'}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span className="detail-label">Environment</span>
            <span style={{ fontSize: '13px', color: 'var(--text-primary)' }}>
              {system.environment || 'Production'}
              {system.server?.location ? ` (${system.server.location})` : ''}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span className="detail-label">Tech Stack</span>
            <span className="font-mono" style={{ fontSize: '12.5px', color: 'var(--text-primary)' }}>
              {system.type}
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span className="detail-label">Owner / PIC</span>
            <span style={{ fontSize: '13px', color: 'var(--text-primary)' }}>{system.owner || 'Unassigned'}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <span className="detail-label">Last Updated</span>
            <span className="font-mono tabular-nums" style={{ fontSize: '12.5px', color: 'var(--text-primary)' }}>
              {new Date(system.updated_at || system.created_at).toLocaleString('id-ID')}
            </span>
          </div>
        </div>
      </div>

      {/* Stitch 12-Column Split Workspace: 8-Col Runbook & Notes + 4-Col Sticky Quick Info */}
      <div className="detail-split">
        {/* LEFT / MAIN PANE */}
        <section className="panel-card">
          {/* Tabs Bar */}
          <div className="tabs-header">
            <button className={`tab-btn ${activeTab === 'docs' ? 'active' : ''}`} onClick={() => setActiveTab('docs')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <FileText size={15} />
                Runbooks &amp; Docs ({docList.length})
              </span>
            </button>
            <button className={`tab-btn ${activeTab === 'notes' ? 'active' : ''}`} onClick={() => setActiveTab('notes')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <StickyNote size={15} />
                Notes ({noteList.length})
              </span>
            </button>
            <button className={`tab-btn ${activeTab === 'features' ? 'active' : ''}`} onClick={() => setActiveTab('features')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Award size={15} />
                Feature Backlog ({featureList.length})
              </span>
            </button>
          </div>

          {/* DOCS TAB */}
          {activeTab === 'docs' && (
            <div>
              {/* Compact Doc Selector & Search Bar */}
              <div
                style={{
                  padding: '12px 20px',
                  background: 'var(--bg-canvas)',
                  borderBottom: '1px solid var(--border-subtle)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px', flex: 1 }}>
                  <div className="search-input-wrapper" style={{ maxWidth: '220px' }}>
                    <Search size={13} className="search-icon" />
                    <input
                      type="text"
                      className="form-input search-input"
                      style={{ padding: '5px 10px 5px 30px', fontSize: '12.5px' }}
                      placeholder="Filter docs..."
                      value={docSearch}
                      onChange={(e) => setDocSearch(e.target.value)}
                    />
                  </div>
                  {docCategories.length > 1 && (
                    <select
                      className="form-select"
                      style={{ width: 'auto', padding: '5px 10px', fontSize: '12.5px' }}
                      value={docCategoryFilter}
                      onChange={(e) => setDocCategoryFilter(e.target.value)}
                    >
                      <option value="ALL">All Categories</option>
                      {docCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                {canMutate && (
                  <button onClick={() => openDocModal()} className="btn btn-cobalt-outline btn-sm">
                    <Plus size={13} /> New Document
                  </button>
                )}
              </div>

              {/* Document Pills Strip (Quick switch between system docs) */}
              {filteredDocs.length > 0 && (
                <div
                  style={{
                    padding: '10px 20px',
                    background: 'var(--bg-primary)',
                    borderBottom: '1px solid var(--border)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '6px',
                  }}
                >
                  {filteredDocs.map((doc) => {
                    const isSelected = selectedDoc?.id === doc.id;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => setSelectedDoc(doc)}
                        className={`pill-btn ${isSelected ? 'active' : ''}`}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                      >
                        {doc.is_pinned && <Pin size={10} />}
                        <span>{doc.title}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Selected Document Reader */}
              <div style={{ padding: '24px' }}>
                {selectedDoc ? (
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        flexWrap: 'wrap',
                        gap: '12px',
                        borderBottom: '1px solid var(--border-subtle)',
                        paddingBottom: '16px',
                        marginBottom: '20px',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          {selectedDoc.is_pinned && <Pin size={15} style={{ color: 'var(--warning)' }} />}
                          <h2 style={{ fontSize: '21px', fontWeight: 700 }}>{selectedDoc.title}</h2>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
                          <span className="badge badge-info">{selectedDoc.category}</span>
                          {parseTags(selectedDoc.tags).map((t) => (
                            <span key={t} className="tag-pill">
                              <Tag size={10} /> {t}
                            </span>
                          ))}
                        </div>
                        <div className="tabular-nums" style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '8px' }}>
                          {selectedDoc.author && (
                            <span>
                              Author: <strong style={{ color: 'var(--text-secondary)' }}>{selectedDoc.author}</strong> ·{' '}
                            </span>
                          )}
                          Updated: {new Date(selectedDoc.updated_at || selectedDoc.created_at).toLocaleString('id-ID')}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          onClick={() => downloadMarkdownFile(selectedDoc.title, selectedDoc.content)}
                          className="btn btn-secondary btn-sm"
                          title="Export as .md"
                        >
                          <Download size={12} /> .md
                        </button>
                        {canMutate && (
                          <>
                            <button
                              type="button"
                              onClick={() => toggleDocPinMutation.mutate(selectedDoc)}
                              className={`icon-btn ${selectedDoc.is_pinned ? 'pinned' : ''}`}
                              title={selectedDoc.is_pinned ? 'Unpin' : 'Pin document'}
                            >
                              <Pin size={13} />
                            </button>
                            <button onClick={() => openDocModal(selectedDoc)} className="btn btn-secondary btn-sm">
                              <Edit2 size={12} /> Edit
                            </button>
                            <button onClick={() => handleDeleteItem('doc', selectedDoc.id, selectedDoc.title)} className="btn btn-danger btn-sm">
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
                  <div style={{ textAlign: 'center', padding: '56px 16px', color: 'var(--text-muted)' }}>
                    <FileText size={32} style={{ margin: '0 auto 10px', opacity: 0.4 }} />
                    <p style={{ marginBottom: '14px' }}>Belum ada dokumentasi untuk sistem ini.</p>
                    {canMutate && (
                      <button onClick={() => openDocModal()} className="btn btn-primary btn-sm">
                        <Plus size={14} /> Add First Documentation
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* NOTES TAB */}
          {activeTab === 'notes' && (
            <div style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '18px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flex: 1 }}>
                  <div className="search-input-wrapper" style={{ maxWidth: '240px' }}>
                    <Search size={14} className="search-icon" />
                    <input
                      type="text"
                      className="form-input search-input"
                      style={{ padding: '6px 10px 6px 32px', fontSize: '13px' }}
                      placeholder="Cari catatan..."
                      value={noteSearch}
                      onChange={(e) => setNoteSearch(e.target.value)}
                    />
                  </div>
                  <select
                    className="form-select"
                    style={{ width: 'auto', padding: '6px 10px', fontSize: '13px' }}
                    value={noteLabelFilter}
                    onChange={(e) => setNoteLabelFilter(e.target.value)}
                  >
                    <option value="ALL">All Labels</option>
                    {NOTE_LABELS.map((lbl) => (
                      <option key={lbl} value={lbl}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
                {canMutate && (
                  <button onClick={() => openNoteModal()} className="btn btn-primary btn-sm">
                    <Plus size={14} /> Add Note
                  </button>
                )}
              </div>

              {filteredNotes.length > 0 ? (
                <div className="timeline">
                  {filteredNotes.map((note) => (
                    <div className="timeline-item" key={note.id}>
                      <div className="timeline-dot" style={{ background: note.is_pinned ? 'var(--warning)' : 'var(--accent)' }} />
                      <div
                        className="timeline-content"
                        style={note.is_pinned ? { borderColor: '#d97706', boxShadow: 'inset 3px 0 0 #d97706' } : undefined}
                      >
                        <div className="timeline-header" style={{ flexWrap: 'wrap', gap: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            {note.is_pinned && <Pin size={13} style={{ color: 'var(--warning)' }} />}
                            <h4 style={{ fontSize: '14.5px', fontWeight: 600 }}>{note.title}</h4>
                            <span className={`badge ${getNoteLabelBadgeClass(note.label)}`}>{note.label || 'General'}</span>
                            {parseTags(note.tags).map((t) => (
                              <span key={t} className="tag-pill">
                                #{t}
                              </span>
                            ))}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="timeline-meta">
                              {note.author ? `${note.author} · ` : ''}
                              {new Date(note.created_at).toLocaleString('id-ID')}
                            </span>
                            {canMutate && (
                              <div style={{ display: 'flex', gap: '4px' }}>
                                <button
                                  onClick={() => toggleNotePinMutation.mutate(note)}
                                  className={`icon-btn ${note.is_pinned ? 'pinned' : ''}`}
                                  style={{ width: '26px', height: '26px' }}
                                >
                                  <Pin size={11} />
                                </button>
                                <button onClick={() => openNoteModal(note)} className="icon-btn" style={{ width: '26px', height: '26px' }}>
                                  <Edit2 size={11} />
                                </button>
                                <button
                                  onClick={() => handleDeleteItem('note', note.id, note.title)}
                                  className="icon-btn"
                                  style={{ width: '26px', height: '26px', color: 'var(--danger)' }}
                                >
                                  <Trash2 size={11} />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="timeline-body" style={{ marginTop: '8px' }}>
                          <MarkdownRenderer content={note.content} compact />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--text-muted)' }}>
                  Belum ada catatan operasional untuk sistem ini.
                </div>
              )}
            </div>
          )}

          {/* FEATURES TAB */}
          {activeTab === 'features' && (
            <div style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '15.5px' }}>Feature Requests &amp; Backlog</h3>
                {canMutate && (
                  <button onClick={() => openFeatureModal()} className="btn btn-primary btn-sm">
                    <Plus size={14} /> Request Feature
                  </button>
                )}
              </div>

              {featureList.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {featureList.map((feat) => {
                    let statusColor = 'badge-info';
                    if (feat.status === 'Completed' || feat.status === 'Approved') statusColor = 'badge-success';
                    if (feat.status === 'In Progress') statusColor = 'badge-warning';
                    if (feat.status === 'Rejected') statusColor = 'badge-danger';

                    return (
                      <div
                        key={feat.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'start',
                          padding: '14px 16px',
                          background: 'var(--bg-canvas)',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--border)',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <h4 style={{ fontSize: '14.5px', fontWeight: 600 }}>{feat.title}</h4>
                            <span className={`badge ${statusColor}`}>
                              <span className="badge-dot" />
                              {feat.status}
                            </span>
                          </div>
                          <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: '6px', whiteSpace: 'pre-wrap' }}>{feat.description}</p>
                          <span className="tabular-nums" style={{ fontSize: '11.5px', color: 'var(--text-muted)', display: 'block', marginTop: '8px' }}>
                            Created: {new Date(feat.created_at).toLocaleDateString('id-ID')}
                          </span>
                        </div>
                        {canMutate && (
                          <div style={{ display: 'flex', gap: '4px' }}>
                            <button onClick={() => openFeatureModal(feat)} className="icon-btn">
                              <Edit2 size={12} />
                            </button>
                            <button
                              onClick={() => handleDeleteItem('feature', feat.id, feat.title)}
                              className="icon-btn"
                              style={{ color: 'var(--danger)' }}
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--text-muted)' }}>No feature requests mapped.</div>
              )}
            </div>
          )}
        </section>

        {/* RIGHT / STICKY QUICK INFO & ENDPOINTS PANEL (Stitch 4-Col Aside) */}
        <aside className="detail-aside-sticky">
          {/* Endpoints & Links Panel */}
          <div className="panel-card">
            <div className="panel-card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <Link2 size={15} style={{ color: 'var(--accent)' }} />
                <h3 style={{ fontSize: '14.5px', fontWeight: 700 }}>Endpoints &amp; Links</h3>
              </div>
              <span className="badge badge-info tabular-nums">{1 + extraLinks.length} links</span>
            </div>
            <div className="panel-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <div className="detail-label" style={{ marginBottom: '4px' }}>
                  Primary URL
                </div>
                <div className="endpoint-box">
                  <a href={system.links} target="_blank" rel="noreferrer" className="endpoint-url">
                    {system.links}
                  </a>
                  <button
                    type="button"
                    className="copy-chip-btn"
                    onClick={() => handleCopy('primary-url', system.links)}
                  >
                    {copiedKey === 'primary-url' ? <Check size={11} style={{ color: 'var(--success)' }} /> : <Copy size={11} />}
                    <span>{copiedKey === 'primary-url' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              {extraLinks.map((lnk, idx) => (
                <div key={idx}>
                  <div className="detail-label" style={{ marginBottom: '4px' }}>
                    {lnk.label}
                  </div>
                  <div className="endpoint-box">
                    <a href={lnk.url} target="_blank" rel="noreferrer" className="endpoint-url">
                      {lnk.url}
                    </a>
                    <button
                      type="button"
                      className="copy-chip-btn"
                      onClick={() => handleCopy(`extra-${idx}`, lnk.url)}
                    >
                      {copiedKey === `extra-${idx}` ? <Check size={11} style={{ color: 'var(--success)' }} /> : <Copy size={11} />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Host Node Panel */}
          <div className="panel-card">
            <div className="panel-card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <ServerIcon size={15} style={{ color: 'var(--success)' }} />
                <h3 style={{ fontSize: '14.5px', fontWeight: 700 }}>Host Server Spec</h3>
              </div>
            </div>
            <div className="panel-card-body">
              {system.server ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <div className="detail-label">Server Name</div>
                    <div className="detail-value">{system.server.name}</div>
                  </div>
                  <div>
                    <div className="detail-label" style={{ marginBottom: '4px' }}>
                      IP Address
                    </div>
                    <div className="endpoint-box">
                      <span className="endpoint-url">{system.server.ip}</span>
                      <button
                        type="button"
                        className="copy-chip-btn"
                        onClick={() => handleCopy('server-ip', system.server!.ip)}
                      >
                        {copiedKey === 'server-ip' ? <Check size={11} style={{ color: 'var(--success)' }} /> : <Copy size={11} />}
                        <span>{copiedKey === 'server-ip' ? 'Copied' : 'Copy IP'}</span>
                      </button>
                    </div>
                  </div>
                  <div>
                    <div className="detail-label">Operating System</div>
                    <div className="detail-value">{system.server.os}</div>
                  </div>
                  <div>
                    <div className="detail-label">Datacenter / Location</div>
                    <div className="detail-value">{system.server.location}</div>
                  </div>
                </div>
              ) : (
                <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                  Cloud / SaaS / External hosting (tidak terikat ke node server internal).
                </p>
              )}
            </div>
          </div>

          {/* Description Summary Panel */}
          <div className="panel-card">
            <div className="panel-card-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                <Info size={15} style={{ color: 'var(--accent)' }} />
                <h3 style={{ fontSize: '14.5px', fontWeight: 700 }}>About System</h3>
              </div>
            </div>
            <div className="panel-card-body">
              <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                {system.description || 'Belum ada deskripsi untuk sistem ini.'}
              </p>
            </div>
          </div>
        </aside>
      </div>

      {/* NOTE MODAL */}
      {activeModal === 'note' && (
        <div className="modal-overlay">
          <div className="modal-content xl">
            <div className="modal-header">
              <h3 className="modal-title">{editingItem ? 'Edit Note' : 'Add Note'}</h3>
              <button className="modal-close" onClick={closeModal}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleNoteSubmit}>
              <div className="modal-body">
                {error && <div className="login-error">{error}</div>}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 170px 200px', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Note Title *</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Nginx reverse proxy config"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>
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
                    <label className="form-label">Tags (comma separated)</label>
                    <input type="text" className="form-input" placeholder="nginx, ssl, deploy" value={tags} onChange={(e) => setTags(e.target.value)} />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Content (Markdown Supported) *</label>
                  <MarkdownEditor value={content} onChange={setContent} minHeight={220} />
                </div>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-secondary)' }}>
                  <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} style={{ accentColor: 'var(--accent)' }} />
                  <Pin size={13} style={{ color: 'var(--warning)' }} /> Pin note to top
                </label>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={noteMutation.isPending}>
                  Save Note
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FEATURE MODAL */}
      {activeModal === 'feature' && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">{editingItem ? 'Edit Feature Request' : 'Request New Feature'}</h3>
              <button className="modal-close" onClick={closeModal}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleFeatureSubmit}>
              <div className="modal-body">
                {error && <div className="login-error">{error}</div>}
                <div className="form-group">
                  <label className="form-label">Feature Title *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Excel reports exporter"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                {editingItem && (
                  <div className="form-group">
                    <label className="form-label">Status</label>
                    <select className="form-select" value={status} onChange={(e) => setStatus(e.target.value)}>
                      <option value="Pending">Pending</option>
                      <option value="Approved">Approved</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Description *</label>
                  <textarea
                    className="form-textarea"
                    placeholder="Describe requirements and expected behavior..."
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={featureMutation.isPending}>
                  Save Feature
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DOC MODAL */}
      {activeModal === 'doc' && (
        <div className="modal-overlay">
          <div className="modal-content xl">
            <div className="modal-header">
              <h3 className="modal-title">{editingItem ? 'Edit Document' : 'Add System Document'}</h3>
              <button className="modal-close" onClick={closeModal}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleDocSubmit}>
              <div className="modal-body">
                {error && <div className="login-error">{error}</div>}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px 200px', gap: '12px' }}>
                  <div className="form-group">
                    <label className="form-label">Document Title *</label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="e.g. Deployment & Restart Runbook"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Category (Custom OK) *</label>
                    <input
                      type="text"
                      list="doc-category-suggestions"
                      className="form-input"
                      placeholder="Select or type custom..."
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    />
                    <datalist id="doc-category-suggestions">
                      {SUGGESTED_DOC_CATEGORIES.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Tags (comma separated)</label>
                    <input type="text" className="form-input" placeholder="docker, api, v2" value={tags} onChange={(e) => setTags(e.target.value)} />
                  </div>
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
                  <Pin size={13} style={{ color: 'var(--warning)' }} /> Pin document to top
                </label>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={docMutation.isPending}>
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
