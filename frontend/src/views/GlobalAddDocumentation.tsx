import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { MarkdownEditor } from '../components/MarkdownEditor';
import { FileText, Save, Pin } from 'lucide-react';
import { SUGGESTED_DOC_CATEGORIES, type System } from '../types/models';

export const GlobalAddDocumentation: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isViewer = user?.role === 'Viewer';
  const isIntern = user?.role === 'Intern';

  const [selectedSystemId, setSelectedSystemId] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Technical Flow');
  const [tags, setTags] = useState('');
  const [content, setContent] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: systems = [], isLoading: isLoadingSystems } = useQuery<System[]>({
    queryKey: ['systems'],
    queryFn: async () => {
      const response = await api.get('/api/systems/');
      return response.data || [];
    },
  });
  const editableSystems = isIntern ? systems.filter((s) => !s.is_example) : systems;

  const createDocMutation = useMutation({
    mutationFn: async (payload: { systemId: number; title: string; category: string; tags: string; content: string; is_pinned: boolean }) => {
      const response = await api.post(`/api/systems/${payload.systemId}/documentations`, {
        title: payload.title,
        category: payload.category,
        tags: payload.tags,
        content: payload.content,
        is_pinned: payload.is_pinned,
      });
      return response.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['docs', String(variables.systemId)] });
      queryClient.invalidateQueries({ queryKey: ['all-docs'] });
      queryClient.invalidateQueries({ queryKey: ['systems'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      navigate({ to: `/dashboard/systems/${variables.systemId}` as any });
    },
    onError: (err: any) => {
      setError(err.response?.data?.error || 'Failed to save documentation writeup');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isViewer) {
      setError('Viewer accounts are restricted from creating documentation');
      return;
    }
    if (!selectedSystemId) {
      setError('Please select a Website / System');
      return;
    }
    if (!title.trim() || !category.trim() || !content.trim()) {
      setError('Title, Category, and Content are required');
      return;
    }

    createDocMutation.mutate({
      systemId: Number(selectedSystemId),
      title: title.trim(),
      category: category.trim(),
      tags: tags.trim(),
      content,
      is_pinned: isPinned,
    });
  };

  if (isLoadingSystems) {
    return (
      <div style={{ textAlign: 'center', padding: '64px' }}>
        <div style={{ width: '45px', height: '45px', border: '3px solid var(--border)', borderTopColor: 'var(--accent)', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }} />
        <p style={{ color: 'var(--text-secondary)' }}>Loading systems database...</p>
      </div>
    );
  }

  return (
    <div className="card" style={{ maxWidth: '960px', margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid var(--border)', paddingBottom: '16px', marginBottom: '24px' }}>
        <div style={{ width: '36px', height: '36px', background: 'var(--accent-soft)', color: 'var(--accent)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <FileText size={18} />
        </div>
        <div>
          <h3 style={{ fontSize: '18px' }}>Create System Documentation</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginTop: '2px' }}>
            Tulis dokumentasi lengkap dengan Markdown, code block, tabel, dan template siap pakai.
          </p>
        </div>
      </div>

      {isViewer && (
        <div className="login-error" style={{ marginBottom: '20px' }}>
          <span>Warning: You are logged in as a Viewer. You cannot publish documentation.</span>
        </div>
      )}

      {error && (
        <div className="login-error" style={{ marginBottom: '20px' }}>
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <div className="form-group">
            <label className="form-label">Select Website / System *</label>
            <select
              className="form-select"
              value={selectedSystemId}
              onChange={(e) => setSelectedSystemId(e.target.value)}
              disabled={isViewer || editableSystems.length === 0}
            >
              <option value="" disabled>
                -- Pick a system --
              </option>
              {editableSystems.map((sys) => (
                <option key={sys.id} value={sys.id}>
                  {sys.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Category (Bisa Custom) *</label>
            <input
              type="text"
              list="global-doc-categories"
              className="form-input"
              placeholder="Pilih atau ketik bebas..."
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={isViewer}
            />
            <datalist id="global-doc-categories">
              {SUGGESTED_DOC_CATEGORIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 240px', gap: '16px' }}>
          <div className="form-group">
            <label className="form-label">Document Title *</label>
            <input
              type="text"
              className="form-input"
              placeholder="e.g. Panduan Deployment & Konfigurasi Reverse Proxy"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isViewer}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Tags (pisah koma)</label>
            <input
              type="text"
              className="form-input"
              placeholder="docker, nginx, api"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              disabled={isViewer}
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Markdown Content *</label>
          <MarkdownEditor
            value={content}
            onChange={setContent}
            minHeight={320}
            disabled={isViewer}
            showTemplates
            onSelectTemplate={(tpl) => {
              if (!title.trim()) setTitle(tpl.name);
              setCategory(tpl.category);
              setContent(tpl.content);
            }}
          />
        </div>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-secondary)' }}>
          <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} disabled={isViewer} style={{ accentColor: 'var(--accent)' }} />
          <Pin size={13} style={{ color: 'var(--warning)' }} />
          Pin dokumen ini di bagian atas
        </label>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', borderTop: '1px solid var(--border)', paddingTop: '20px', marginTop: '20px' }}>
          <button type="button" className="btn btn-secondary" onClick={() => navigate({ to: '/dashboard/documentations' })}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={isViewer || createDocMutation.isPending || editableSystems.length === 0}>
            <Save size={16} />
            <span>{createDocMutation.isPending ? 'Publishing...' : 'Publish Document'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
