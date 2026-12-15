# Roadmap & Daftar Fitur IT Dashboard

Dokumen ini berisi hasil evaluasi kondisi project saat ini serta daftar fitur yang perlu ditambahkan agar **IT Dashboard** benar-benar optimal sesuai tujuan utamanya: **menampilkan katalog/list website & sistem secara informatif, serta kebebasan menambahkan dokumentasi dan catatan (notes) secara detail dan fleksibel.**

---

## ✅ Kondisi Project Saat Ini (Sudah Tersedia)

- [x] **Autentikasi & RBAC**: Login JWT dengan 3 role (`Administrator`, `Developer`, `Viewer`).
- [x] **CRUD Servers**: Menyimpan nama server, IP, OS, dan lokasi.
- [x] **CRUD Systems**: Menyimpan nama sistem, tipe/tech stack, 1 link URL, relasi server, status, dan deskripsi singkat.
- [x] **CRUD Documentations (per sistem)**: Judul, kategori (6 kategori tetap), dan konten teks polos.
- [x] **CRUD Developer Notes (per sistem)**: Judul dan isi catatan berbentuk timeline sederhana.
- [x] **CRUD Feature Requests**: Daftar backlog per sistem + menu lintas sistem *Pending Requests*.
- [x] **Swagger API Docs & Unit Test Backend** + konfigurasi Docker.

---

## 🐛 Perbaikan Awal (Bug & Gap di Kode Saat Ini)

Hal-hal teknis yang ditemukan saat peninjauan kode dan sebaiknya diperbaiki lebih dulu sebelum menambah fitur besar:

- [x] **Fix relasi `Server` di halaman System Detail**: Backend mengirim JSON key `server` (huruf kecil), sedangkan `SystemDetail.tsx` membaca `system.Server` (huruf besar), sehingga detail server tidak muncul di tab *Specifications & Servers*.
- [x] **Fix rendering Markdown**: Konten dokumentasi di `SystemDetail.tsx` saat ini hanya menampilkan teks mentah (`plain text`), belum dirender sebagai Markdown.
- [x] **Perpanjang kolom `description` pada tabel `systems`**: Saat ini masih `varchar(255)` sehingga deskripsi panjang berisiko terpotong (sebaiknya diubah menjadi `text`).
- [x] **Izinkan sistem tanpa server wajib (`server_id` opsional)**: Agar web yang di-host di layanan SaaS/Cloud (Vercel, Netlify, Cloudflare, dll.) tetap bisa dicatat tanpa harus membuat dummy server.
- [x] **Proteksi endpoint `/api/auth/register`**: Dibatasi khusus `Administrator` dan dilengkapi modul User Management `/api/users`.

---

## 🚀 Phase 1 — Core Experience: Katalog Web, Docs & Notes Lebih Detail (Prioritas Utama)

Fokus utama untuk mewujudkan tujuan aplikasi sebagai **portal list web + knowledge base yang nyaman dipakai sehari-hari**.

### 1. Katalog Web / Systems yang Lebih Informatif
- [x] **Dashboard Summary Cards**: Kartu ringkasan di atas halaman utama (Total Web/Sistem, Active, Maintenance, Offline, Total Server, Total Docs & Notes, Pending Requests).
- [x] **Toggle View (Card/Grid View & Table View)**:
  - *Card View* berbentuk seperti portal/launcher aplikasi (ada ikon/logo atau favicon otomatis, badge status, tech stack, tombol buka web langsung, jumlah docs & notes).
  - *Table View* untuk pengelolaan data dalam jumlah banyak.
- [x] **Filter & Sorting Cepat**: Filter list web berdasarkan Status, Server, Kategori/Departemen, atau Tag/Tech Stack.
- [x] **Detail Web Lebih Lengkap**:
  - **Multi-Link per Sistem**: Tidak hanya 1 URL, tapi bisa tambah banyak tautan dengan label (misal: *Production URL*, *Staging/Dev URL*, *Git Repository*, *Swagger/API Docs*, *Figma/Design*, *Monitoring/Grafana*).
  - **Informasi Kepemilikan (PIC / Owner)**: Penanggung jawab / tim pengembang, kategori, dan environment (*Production / Staging / Development / Internal*).
  - **Pin / Favorite Web**: Menandai website yang paling sering diakses agar muncul paling atas.

### 2. Dokumentasi (Docs) yang Lebih Kaya & Fleksibel
- [x] **Rich Markdown Editor + Live Preview**: Editor Markdown lengkap dengan toolbar (Heading, Bold, Code Block, Table, Checklist, Link), mode *Write / Split / Preview*, dan tombol **Copy Code**.
- [ ] **Dukungan Diagram (Mermaid.js)**: Memungkinkan menulis diagram *Business Flow*, *Sequence Diagram*, atau *ERD Database* langsung di dalam Markdown.
- [x] **Kategori Dinamis / Custom Category & Tag**: Tidak lagi terkunci di 6 kategori saja; user bebas membuat kategori baru atau menambahkan *tags* pada setiap dokumen.
- [ ] **Upload Attachment / Gambar**: Upload screenshot, PDF, diagram, atau file konfigurasi dan menyematkannya langsung ke dalam dokumen/notes.
- [x] **Template Dokumentasi**: Pilihan template siap pakai saat klik *Add Document* (misal template *Deployment Guide*, *API Spec*, *SOP Troubleshooting*, *Onboarding Checklist*).
- [x] **Export Dokumentasi**: Ekspor dokumen ke format `.md`.
- [ ] **Table of Contents (Daftar Isi) Otomatis**: Navigasi heading di sisi kanan untuk dokumen yang panjang.

### 3. Notes yang Lebih Bebas & Terstruktur
- [x] **Global Notes & System Notes**:
  - Catatan yang terikat ke sistem tertentu (seperti sekarang).
  - **Standalone / General Notes**: Catatan bebas yang tidak harus terikat ke satu sistem (misal catatan server umum, cheat sheet command Linux/Docker, catatan meeting IT).
- [x] **Format Markdown + Code Block di Notes**: Notes tidak hanya teks polos, bisa memuat checklist tugas (`- [ ]`), kode dengan tombol Copy, dan link.
- [x] **Pin Note & Warna / Label Kategori Note**: Menandai catatan penting (misal label: `Deploy`, `Bugfix`, `Config`, `Incident`, `Meeting`, `Reminder`, `Credential Info`) agar tetap berada di paling atas.
- [ ] **Quick Add Note**: Tombol tambah catatan cepat dari mana saja (header/sidebar) tanpa harus buka halaman detail sistem dulu.

### 4. Global Search & Knowledge Explorer
- [x] **Global Search (`Ctrl + K` / Command Palette)**: Pencarian cepat lintas seluruh **Systems, Documentations, Notes, dan Servers** dari satu kotak pencarian di header (mencari hingga ke judul & isi konten).
- [x] **Halaman "All Documentations" & "All Notes"**: Menu di sidebar untuk menjelajahi semua dokumen dan catatan dari seluruh sistem dalam satu tempat, lengkap dengan filter sistem, kategori, dan tag.

---

## 🛠️ Phase 2 — Detail Infrastruktur, Riwayat & Operasional

Fitur pelengkap agar dokumentasi teknis semakin rapi dan mudah ditelusuri oleh tim.

### 5. Detail Server & Pemetaan Aplikasi
- [ ] **Halaman Server Detail**: Saat klik sebuah server, tampilkan daftar seluruh website/sistem yang berjalan di server tersebut beserta port/path-nya.
- [ ] **Spesifikasi Server Lebih Detail**: Tambah field CPU, RAM, Storage, Environment (*Production / Staging / Development*), Provider/DC, dan catatan khusus server (SSH port, firewall rules, cronjob).
- [ ] **Quick Copy IP / SSH Command**: Tombol sekali klik untuk menyalin IP address atau command koneksi.

### 6. Changelog / Riwayat Perubahan & Versi Dokumen
- [ ] **Modul Changelog per Sistem** *(sesuai rencana di `backend/overview.md`)*: Mencatat riwayat rilis versi aplikasi (misal `v1.0.0`, `v1.1.0`), tanggal rilis, daftar perubahan (*Added / Changed / Fixed*), dan siapa yang deploy.
- [ ] **Riwayat Revisi Dokumen (Revision History)**: Menyimpan versi sebelumnya setiap kali dokumen diedit, lengkap dengan siapa yang mengubah dan kapan (author & last updated by), agar perubahan penting tidak hilang.

### 7. Metadata Penulis & Aktivitas
- [x] **Author & Last Updated By**: Menampilkan nama user pembuat dan pengubah terakhir di setiap Documentation dan Note.
- [ ] **Activity Feed / Recent Updates**: Daftar perubahan terbaru di Dashboard (misal: *"Admin mengupdate Deployment Guide pada Portal Gudang - 10 menit lalu"*).

---

## 🔒 Phase 3 — Manajemen User, Monitoring & Integrasi

Fitur lanjutan jika dashboard dipakai oleh tim yang lebih besar atau di lingkungan produksi.

### 8. User Management & Keamanan
- [x] **Halaman User Management (Khusus Administrator)**: Tambah user baru (`Administrator`, `Developer`, `Intern / PKL`, `Viewer`), edit role & department/batch PKL, nonaktifkan/aktifkan akun, dan reset password.
- [x] **Isolasi Data Role `Intern / PKL` + Sistem Contoh**: Anak magang hanya melihat sistem yang diinput oleh akunnya sendiri + 1 Sistem Contoh (`is_example = true`, Read-Only) lengkap dengan 5 dokumentasi & catatan, serta akses Read-Only ke daftar Servers.
- [x] **Ganti Password Akun Sendiri**: User dapat mengubah password miliknya sendiri langsung dari top bar.
- [ ] **Audit Log**: Mencatat log aktivitas penting (create/update/delete sistem, server, dan dokumen).

### 9. Monitoring Ringan & Utilitas
- [ ] **Website Status / Health Check (Ping URL)**: Tombol *Check Status* (atau pengecekan berkala di backend) untuk mengetahui apakah URL sistem sedang **UP / DOWN**, HTTP status code, dan response time.
- [ ] **SSL & Domain Expiry Tracker**: Mencatat tanggal kadaluarsa domain dan sertifikat SSL dengan peringatan jika mendekati expired.
- [ ] **Backup & Import/Export Knowledge Base**: Ekspor seluruh data atau dokumen ke JSON/Markdown ZIP agar aman sebagai backup.
- [ ] **Light / Dark Mode Toggle & Responsive Mobile View**: Penyempurnaan kenyamanan UI di layar kecil maupun preferensi tema terang/gelap.

---

## 💡 Rekomendasi Urutan Pengerjaan Selanjutnya

Jika ingin langsung lanjut coding secara bertahap tanpa mengubah terlalu banyak sekaligus, urutan paling efektif adalah:

1. **Sprint 1 — Fondasi & Perbaikan**: Fix bug `system.Server`, perpanjang kolom `description`, buat `server_id` opsional, tambahkan **Summary Cards + Card/Table View** di halaman list web, dan pasang **Markdown Renderer + Editor** di Docs & Notes.
2. **Sprint 2 — Kebebasan Docs & Notes**: Tambah **Custom Category / Tags**, **Upload Attachment/Gambar**, **Pin & Label Note**, **Standalone/Global Notes**, serta **Halaman Explorer (All Docs & All Notes)**.
3. **Sprint 3 — Detail Web & Pencarian Cepat**: Tambah **Multi-Link per Web**, **PIC/Environment**, **Global Search (`Ctrl+K`)**, dan **Server Detail (list web per server)**.
4. **Sprint 4 — Riwayat & Administrasi**: Tambah **Changelog per Sistem**, **Author/Revision History**, **User Management**, dan **Health Check URL**.
