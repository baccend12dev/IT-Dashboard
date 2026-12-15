import React, { useRef, useState } from 'react';
import { MarkdownRenderer } from './MarkdownRenderer';
import {
  Bold,
  Italic,
  Heading2,
  Code,
  FileCode,
  List,
  CheckSquare,
  Link as LinkIcon,
  Table,
  Eye,
  Edit3,
  Columns,
  Sparkles,
} from 'lucide-react';
import { DOC_TEMPLATES } from '../types/models';

interface MarkdownEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  minHeight?: number;
  disabled?: boolean;
  showTemplates?: boolean;
  onSelectTemplate?: (template: { name: string; category: string; content: string }) => void;
}

export const MarkdownEditor: React.FC<MarkdownEditorProps> = ({
  value,
  onChange,
  placeholder = 'Tulis dengan format Markdown (heading, list, checklist, code block, tabel)...',
  minHeight = 240,
  disabled = false,
  showTemplates = false,
  onSelectTemplate,
}) => {
  const [mode, setMode] = useState<'write' | 'split' | 'preview'>('write');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const insertSnippet = (before: string, after = '', defaultText = '') => {
    if (disabled) return;
    const el = textareaRef.current;
    if (!el) {
      onChange(value + before + defaultText + after);
      return;
    }

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.substring(start, end) || defaultText;
    const nextValue = value.substring(0, start) + before + selected + after + value.substring(end);
    onChange(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + before.length + selected.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  return (
    <div className="md-editor">
      <div className="md-editor-toolbar">
        <div className="md-toolbar-group">
          <button type="button" title="Heading" disabled={disabled} onClick={() => insertSnippet('\n## ', '', 'Judul Bagian')}>
            <Heading2 size={14} />
          </button>
          <button type="button" title="Bold" disabled={disabled} onClick={() => insertSnippet('**', '**', 'teks tebal')}>
            <Bold size={14} />
          </button>
          <button type="button" title="Italic" disabled={disabled} onClick={() => insertSnippet('*', '*', 'teks miring')}>
            <Italic size={14} />
          </button>
          <button type="button" title="Inline Code" disabled={disabled} onClick={() => insertSnippet('`', '`', 'code')}>
            <Code size={14} />
          </button>
          <button type="button" title="Code Block" disabled={disabled} onClick={() => insertSnippet('\n```bash\n', '\n```\n', 'echo "hello"')}>
            <FileCode size={14} />
          </button>
          <button type="button" title="Bullet List" disabled={disabled} onClick={() => insertSnippet('\n- ', '', 'Item list')}>
            <List size={14} />
          </button>
          <button type="button" title="Checklist" disabled={disabled} onClick={() => insertSnippet('\n- [ ] ', '', 'Tugas')}>
            <CheckSquare size={14} />
          </button>
          <button type="button" title="Link" disabled={disabled} onClick={() => insertSnippet('[', '](https://)', 'label link')}>
            <LinkIcon size={14} />
          </button>
          <button
            type="button"
            title="Table"
            disabled={disabled}
            onClick={() => insertSnippet('\n| Kolom 1 | Kolom 2 |\n| :--- | :--- |\n| Isi 1 | Isi 2 |\n', '')}
          >
            <Table size={14} />
          </button>
        </div>

        <div className="md-toolbar-right">
          {showTemplates && !disabled && (
            <div className="md-template-picker">
              <Sparkles size={13} style={{ color: 'var(--accent-light)' }} />
              <select
                className="md-template-select"
                defaultValue=""
                onChange={(e) => {
                  const tpl = DOC_TEMPLATES.find((t) => t.name === e.target.value);
                  if (tpl) {
                    if (onSelectTemplate) {
                      onSelectTemplate(tpl);
                    } else {
                      onChange(tpl.content);
                    }
                  }
                  e.target.value = '';
                }}
              >
                <option value="" disabled>
                  Template...
                </option>
                {DOC_TEMPLATES.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="md-mode-tabs">
            <button type="button" className={mode === 'write' ? 'active' : ''} onClick={() => setMode('write')}>
              <Edit3 size={12} /> Write
            </button>
            <button type="button" className={mode === 'split' ? 'active' : ''} onClick={() => setMode('split')}>
              <Columns size={12} /> Split
            </button>
            <button type="button" className={mode === 'preview' ? 'active' : ''} onClick={() => setMode('preview')}>
              <Eye size={12} /> Preview
            </button>
          </div>
        </div>
      </div>

      <div className={`md-editor-body ${mode === 'split' ? 'split' : ''}`} style={{ minHeight: `${minHeight}px` }}>
        {(mode === 'write' || mode === 'split') && (
          <textarea
            ref={textareaRef}
            className="md-editor-textarea"
            style={{ minHeight: `${minHeight}px` }}
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
          />
        )}
        {(mode === 'preview' || mode === 'split') && (
          <div className="md-editor-preview" style={{ minHeight: `${minHeight}px` }}>
            <MarkdownRenderer content={value || '*Preview akan tampil di sini...*'} />
          </div>
        )}
      </div>
    </div>
  );
};
