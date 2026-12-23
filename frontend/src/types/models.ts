export type UserRole = 'Administrator' | 'Developer' | 'Intern' | 'Viewer';

export interface User {
  id: number;
  username: string;
  full_name?: string;
  department?: string;
  role: UserRole;
  is_active: boolean;
  systems_count?: number;
  created_at: string;
  updated_at?: string;
}

export interface ExtraLink {
  label: string;
  url: string;
}

export interface Server {
  id: number;
  name: string;
  ip: string;
  os: string;
  location: string;
  created_at?: string;
  updated_at?: string;
}

export interface System {
  id: number;
  name: string;
  type: string;
  links: string;
  extra_links?: string;
  server_id?: number | null;
  server?: Server | null;
  created_by_id?: number | null;
  created_by?: User | null;
  is_example?: boolean;
  status: string;
  category?: string;
  environment?: string;
  owner?: string;
  is_pinned?: boolean;
  description: string;
  docs_count?: number;
  notes_count?: number;
  features_count?: number;
  created_at: string;
  updated_at?: string;
}

export interface Documentation {
  id: number;
  system_id: number | null;
  server_id: number | null;
  server?: Server;
  system?: System;
  created_by_id?: number | null;
  title: string;
  category: string;
  tags?: string;
  content: string;
  author?: string;
  updated_by?: string;
  is_pinned?: boolean;
  created_at: string;
  updated_at?: string;
}

export interface Note {
  id: number;
  system_id?: number | null;
  system?: System | null;
  created_by_id?: number | null;
  title: string;
  label: string;
  tags?: string;
  content: string;
  author?: string;
  is_pinned?: boolean;
  created_at: string;
  updated_at?: string;
}

export interface FeatureRequest {
  id: number;
  system_id: number;
  system?: System;
  title: string;
  description: string;
  status: string;
  created_at: string;
  updated_at?: string;
}

export interface DashboardStats {
  total_systems: number;
  active_systems: number;
  maintenance_systems: number;
  offline_systems: number;
  total_servers: number;
  total_documentations: number;
  total_notes: number;
  pending_requests: number;
  recent_docs: Documentation[];
  recent_notes: Note[];
}

export interface GlobalSearchResult {
  systems: System[];
  documentations: Documentation[];
  notes: Note[];
  servers: Server[];
}

export const SUGGESTED_DOC_CATEGORIES = [
  'Business Flow',
  'Technical Flow',
  'API Documentation',
  'Database Documentation',
  'Deployment Guide',
  'User Manual',
  'Architecture',
  'Troubleshooting / SOP',
  'Security & Access',
  'Onboarding',
];

export const SUGGESTED_SYSTEM_CATEGORIES = [
  'Internal Web',
  'Public Web',
  'Backend API',
  'Admin Portal',
  'Dashboard / BI',
  'DevOps / Tool',
  'Mobile Backend',
];

export const NOTE_LABELS = [
  'General',
  'Deploy',
  'Config',
  'Bugfix',
  'Incident',
  'Meeting',
  'Reminder',
  'Credential Info',
];

export const DOC_TEMPLATES: { name: string; category: string; content: string }[] = [
  {
    name: 'Deployment Guide',
    category: 'Deployment Guide',
    content: `## Prasyarat
- Node.js / Go / Docker terpasang di server
- Akses SSH ke host server

## Environment Variables
\`\`\`ini
PORT=8080
DATABASE_URL=postgres://user:pass@localhost:5432/dbname
\`\`\`

## Langkah Deployment
1. Pull source code terbaru:
\`\`\`bash
git pull origin main
\`\`\`
2. Build & restart service:
\`\`\`bash
docker compose up -d --build
\`\`\`

## Verifikasi
- [ ] Service berjalan tanpa error di log
- [ ] Endpoint health check merespons HTTP 200
`,
  },
  {
    name: 'API Documentation',
    category: 'API Documentation',
    content: `## Overview
Base URL: \`https://api.example.com/v1\`

Autentikasi: Header \`Authorization: Bearer <token>\`

## Endpoints

| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| \`GET\` | \`/items\` | Mengambil seluruh data |
| \`POST\` | \`/items\` | Membuat data baru |

## Contoh Request & Response
\`\`\`json
{
  "name": "Example",
  "status": "active"
}
\`\`\`
`,
  },
  {
    name: 'SOP Troubleshooting',
    category: 'Troubleshooting / SOP',
    content: `## Gejala / Masalah
Jelaskan gejala yang biasa muncul (misal: error 502 Bad Gateway, timeout, dll).

## Penyebab Umum
1. Service backend berhenti atau kehabisan memori.
2. Koneksi database penuh.

## Langkah Penanganan
\`\`\`bash
# Cek status service & log terbaru
systemctl status app-service
journalctl -u app-service -n 100 --no-pager
\`\`\`

## Eskalasi
Hubungi PIC terkait jika masalah belum selesai dalam 15 menit.
`,
  },
  {
    name: 'System Onboarding',
    category: 'Onboarding',
    content: `## Ringkasan Sistem
Jelaskan fungsi utama aplikasi dan pengguna utamanya.

## Arsitektur & Repo
- **Frontend**: ...
- **Backend**: ...
- **Database**: ...

## Setup Lokal
\`\`\`bash
git clone <repo-url>
cp .env.example .env
npm install && npm run dev
\`\`\`

## Checklist Developer Baru
- [ ] Akses repository Git
- [ ] Akses staging & VPN
- [ ] Berhasil menjalankan project di lokal
`,
  },
];

export function parseExtraLinks(raw?: string): ExtraLink[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item) => item && typeof item.url === 'string' && item.url.trim() !== '');
    }
  } catch {
    return [];
  }
  return [];
}

export function parseTags(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
}

export function getNoteLabelBadgeClass(label?: string): string {
  switch (label) {
    case 'Deploy':
      return 'badge-success';
    case 'Incident':
    case 'Bugfix':
      return 'badge-danger';
    case 'Warning':
    case 'Reminder':
    case 'Credential Info':
      return 'badge-warning';
    case 'Config':
    case 'Meeting':
    default:
      return 'badge-info';
  }
}

export function downloadMarkdownFile(title: string, content: string) {
  const safeName = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'document';
  const blob = new Blob([`# ${title}\n\n${content}`], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
