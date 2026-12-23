import React, { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { api } from '../services/api';
import { Search, Globe, FileText, StickyNote, Server as ServerIcon, X, ArrowRight } from 'lucide-react';
import type { GlobalSearchResult } from '../types/models';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 200);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setDebouncedQuery('');
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const { data, isFetching } = useQuery<GlobalSearchResult>({
    queryKey: ['global-search', debouncedQuery],
    queryFn: async () => {
      const response = await api.get('/api/search', { params: { q: debouncedQuery } });
      return response.data;
    },
    enabled: isOpen && debouncedQuery.length > 0,
  });

  if (!isOpen) return null;

  const totalResults =
    (data?.systems.length || 0) +
    (data?.documentations.length || 0) +
    (data?.notes.length || 0) +
    (data?.servers.length || 0);

  const go = (to: string) => {
    onClose();
    navigate({ to: to as any });
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ alignItems: 'flex-start', paddingTop: '10vh' }}>
      <div className="cmd-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cmd-input-row">
          <Search size={18} style={{ color: 'var(--accent-light)' }} />
          <input
            ref={inputRef}
            type="text"
            className="cmd-input"
            placeholder="Cari website, dokumentasi, catatan, atau server..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" className="modal-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="cmd-results">
          {!debouncedQuery ? (
            <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-muted)', fontSize: '13px' }}>
              Ketik kata kunci untuk mencari di seluruh Websites, Documentations, Notes, dan Servers.
            </div>
          ) : isFetching ? (
            <div style={{ textAlign: 'center', padding: '28px 16px', color: 'var(--text-muted)', fontSize: '13px' }}>
              Mencari...
            </div>
          ) : totalResults === 0 ? (
            <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-muted)', fontSize: '13px' }}>
              Tidak ditemukan hasil untuk &ldquo;{debouncedQuery}&rdquo;.
            </div>
          ) : (
            <>
              {data && data.systems.length > 0 && (
                <div>
                  <div className="cmd-section-title">Websites & Systems ({data.systems.length})</div>
                  {data.systems.map((sys) => (
                    <button key={sys.id} className="cmd-item" onClick={() => go(`/dashboard/systems/${sys.id}`)}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <Globe size={15} style={{ color: 'var(--accent-light)', flexShrink: 0 }} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '13.5px' }}>{sys.name}</div>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                            {sys.type} · {sys.status}
                          </div>
                        </div>
                      </div>
                      <ArrowRight size={14} style={{ color: 'var(--text-muted)' }} />
                    </button>
                  ))}
                </div>
              )}

              {data && data.documentations.length > 0 && (
                <div>
                  <div className="cmd-section-title">Documentations ({data.documentations.length})</div>
                  {data.documentations.map((doc) => (
                    <button key={doc.id} className="cmd-item" onClick={() => go(`/dashboard/documentations/${doc.id}`)}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <FileText size={15} style={{ color: 'var(--success)', flexShrink: 0 }} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '13.5px' }}>{doc.title}</div>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                            {doc.server ? `Server · ${doc.server.name} · ` : doc.system && `${doc.system.name} · `}
                            {doc.category}
                          </div>
                        </div>
                      </div>
                      <ArrowRight size={14} style={{ color: 'var(--text-muted)' }} />
                    </button>
                  ))}
                </div>
              )}

              {data && data.notes.length > 0 && (
                <div>
                  <div className="cmd-section-title">Notes ({data.notes.length})</div>
                  {data.notes.map((note) => (
                    <button
                      key={note.id}
                      className="cmd-item"
                      onClick={() => go(note.system_id ? `/dashboard/systems/${note.system_id}` : '/dashboard/notes')}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <StickyNote size={15} style={{ color: 'var(--warning)', flexShrink: 0 }} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '13.5px' }}>{note.title}</div>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                            {note.system?.name || 'General Note'} · {note.label || 'General'}
                          </div>
                        </div>
                      </div>
                      <ArrowRight size={14} style={{ color: 'var(--text-muted)' }} />
                    </button>
                  ))}
                </div>
              )}

              {data && data.servers.length > 0 && (
                <div>
                  <div className="cmd-section-title">Servers ({data.servers.length})</div>
                  {data.servers.map((srv) => (
                    <button key={srv.id} className="cmd-item" onClick={() => go(`/dashboard/servers/${srv.id}`)}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <ServerIcon size={15} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '13.5px' }}>{srv.name}</div>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                            {srv.ip} · {srv.os} · {srv.location}
                          </div>
                        </div>
                      </div>
                      <ArrowRight size={14} style={{ color: 'var(--text-muted)' }} />
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
