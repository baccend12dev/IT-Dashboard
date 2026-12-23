package config

import (
	"backend/models"
	"backend/utils"
)

// SeedInitialData seeds the default Administrator user (if empty) and one complete Example/Template System
// with rich documentation and notes for Intern/PKL onboarding. Safe to call on every startup (idempotent).
func SeedInitialData() {
	if DB == nil {
		return
	}

	// 1. Seed default Administrator user if DB has no users
	var adminUser models.User
	var userCount int64
	DB.Model(&models.User{}).Count(&userCount)
	if userCount == 0 {
		hashedPassword, err := utils.HashPassword("admin123")
		if err == nil {
			adminUser = models.User{
				Username:   "admin",
				FullName:   "System Administrator",
				Department: "IT Internal",
				Password:   hashedPassword,
				Role:       "Administrator",
				IsActive:   true,
			}
			DB.Create(&adminUser)
		}
	} else {
		DB.Where("role = ?", "Administrator").First(&adminUser)
	}

	// 2. Seed 1 Complete Example/Template System if none exists yet
	var exampleCount int64
	DB.Model(&models.System{}).Where("is_example = ?", true).Count(&exampleCount)
	if exampleCount > 0 {
		return
	}

	var creatorID *uint
	if adminUser.ID > 0 {
		id := adminUser.ID
		creatorID = &id
	}

	exampleSystem := models.System{
		Name:        "[Contoh] Portal Inventaris & Peminjaman Barang",
		Type:        "Go + Gin, React + Vite, PostgreSQL",
		Links:       "https://inventaris-demo.internal.local",
		ExtraLinks:  `[{"label":"Git Repository","url":"https://github.com/company-it/portal-inventaris-contoh"},{"label":"API Docs (Swagger)","url":"https://inventaris-demo.internal.local/swagger/index.html"},{"label":"Desain UI (Figma)","url":"https://figma.com/file/contoh-inventaris"}]`,
		CreatedByID: creatorID,
		IsExample:   true,
		Status:      "Active",
		Category:    "Contoh / Template",
		Environment: "Staging",
		Owner:       "Tim Pembimbing IT (Contoh PKL)",
		IsPinned:    false,
		Description: "Ini adalah sistem contoh (Read-Only) yang disiapkan sebagai panduan bagi anak magang / PKL. Pelajari struktur dokumentasi (Business Flow, Technical Flow, API, Database, Deployment) serta catatan operasional di dalam sistem ini sebelum mendokumentasikan proyek yang kamu buat.",
	}

	if err := DB.Create(&exampleSystem).Error; err != nil {
		return
	}

	docs := []models.Documentation{
		{
			SystemId:    &exampleSystem.ID,
			CreatedByID: creatorID,
			Title:       "1. Alur Bisnis & Pengguna (Business Flow)",
			Category:    "Business Flow",
			Tags:        "contoh,business-flow,onboarding",
			Author:      "admin",
			UpdatedBy:   "admin",
			IsPinned:    true,
			Content: `## Tujuan Aplikasi
Portal Inventaris & Peminjaman Barang digunakan untuk mendata aset kantor (laptop, proyektor, kabel, alat lab) serta mencatat riwayat peminjaman dan pengembalian oleh karyawan.

## Aktor & Hak Akses
| Role | Hak Akses Utama |
| :--- | :--- |
| **Admin Aset** | Tambah/edit/hapus master barang, menyetujui peminjaman, verifikasi pengembalian |
| **Karyawan** | Melihat ketersediaan barang, mengajukan peminjaman, melihat riwayat peminjaman pribadi |

## Alur Peminjaman Barang
1. Karyawan login dan mencari barang yang berstatus **Tersedia**.
2. Karyawan mengisi form peminjaman (tanggal pinjam, rencana kembali, keperluan).
3. Status pengajuan masuk sebagai ` + "`Pending`" + ` dan muncul di dashboard Admin Aset.
4. Admin Aset melakukan **Approve** → stok tersedia berkurang otomatis dan status menjadi ` + "`Dipinjam`" + `.
5. Saat barang dikembalikan, Admin menekan **Konfirmasi Kembali** → stok bertambah dan transaksi selesai (` + "`Returned`" + `).
`,
		},
		{
			SystemId:    &exampleSystem.ID,
			CreatedByID: creatorID,
			Title:       "2. Arsitektur & Alur Teknis (Technical Flow)",
			Category:    "Technical Flow",
			Tags:        "contoh,arsitektur,jwt,react,golang",
			Author:      "admin",
			UpdatedBy:   "admin",
			IsPinned:    false,
			Content: `## Arsitektur Sistem
Aplikasi menggunakan arsitektur **Client-Server (SPA + REST API)**:
- **Frontend**: React + TypeScript + Vite (port ` + "`5173`" + ` di lokal, dilayani Nginx di produksi).
- **Backend**: Golang + Gin Framework + GORM (port ` + "`8080`" + `).
- **Database**: PostgreSQL 16.

## Struktur Direktori Ringkas
` + "```text" + `
project-root/
├── backend/
│   ├── config/        # Koneksi database & seeder
│   ├── controllers/   # Handler HTTP REST API
│   ├── middleware/    # Validasi JWT & Role Access
│   ├── models/        # Struct tabel database & request DTO
│   └── routes/        # Registrasi endpoint API
└── frontend/
    └── src/
        ├── components/ # Komponen reusable
        ├── services/   # Axios instance + interceptor token
        └── views/      # Halaman utama aplikasi
` + "```" + `

## Alur Autentikasi
1. Client mengirim ` + "`POST /api/auth/login`" + ` berisi ` + "`username`" + ` & ` + "`password`" + `.
2. Backend memverifikasi hash ` + "`bcrypt`" + ` dan mengembalikan **JWT Token** (masa berlaku 24 jam).
3. Setiap request berikutnya wajib menyertakan header ` + "`Authorization: Bearer <token>`" + `.
`,
		},
		{
			SystemId:    &exampleSystem.ID,
			CreatedByID: creatorID,
			Title:       "3. Spesifikasi API (API Documentation)",
			Category:    "API Documentation",
			Tags:        "contoh,api,rest,json",
			Author:      "admin",
			UpdatedBy:   "admin",
			IsPinned:    false,
			Content: `## Base URL & Header
- **Base URL**: ` + "`https://inventaris-demo.internal.local/api`" + `
- **Header Wajib**: ` + "`Authorization: Bearer <jwt_token>`" + `, ` + "`Content-Type: application/json`" + `

## Daftar Endpoint Utama
| Method | Endpoint | Role | Deskripsi |
| :--- | :--- | :--- | :--- |
| ` + "`GET`" + ` | ` + "`/items`" + ` | Semua | Mengambil daftar seluruh barang beserta sisa stok |
| ` + "`POST`" + ` | ` + "`/items`" + ` | Admin | Menambahkan master barang baru |
| ` + "`POST`" + ` | ` + "`/loans`" + ` | Karyawan | Mengajukan peminjaman barang |
| ` + "`PUT`" + ` | ` + "`/loans/:id/approve`" + ` | Admin | Menyetujui peminjaman & mengurangi stok |

## Contoh Request (` + "`POST /api/loans`" + `)
` + "```json" + `
{
  "item_id": 12,
  "qty": 1,
  "return_date": "2026-12-20",
  "purpose": "Presentasi klien di ruang meeting B"
}
` + "```" + `

## Contoh Response (` + "`201 Created`" + `)
` + "```json" + `
{
  "id": 104,
  "item_id": 12,
  "status": "Pending",
  "created_at": "2026-12-15T09:00:00Z"
}
` + "```" + `
`,
		},
		{
			SystemId:    &exampleSystem.ID,
			CreatedByID: creatorID,
			Title:       "4. Struktur Database (Database Documentation)",
			Category:    "Database Documentation",
			Tags:        "contoh,database,postgres,erd",
			Author:      "admin",
			UpdatedBy:   "admin",
			IsPinned:    false,
			Content: `## Daftar Tabel Utama

### 1. Tabel ` + "`items`" + `
| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| ` + "`id`" + ` | ` + "`BIGSERIAL PK`" + ` | ID unik barang |
| ` + "`code`" + ` | ` + "`VARCHAR(50) UNIQUE`" + ` | Kode aset (contoh: ` + "`INV-LPT-001`" + `) |
| ` + "`name`" + ` | ` + "`VARCHAR(255)`" + ` | Nama barang |
| ` + "`stock`" + ` | ` + "`INTEGER`" + ` | Jumlah unit tersedia |

### 2. Tabel ` + "`loans`" + `
| Kolom | Tipe | Keterangan |
| :--- | :--- | :--- |
| ` + "`id`" + ` | ` + "`BIGSERIAL PK`" + ` | ID transaksi peminjaman |
| ` + "`item_id`" + ` | ` + "`BIGINT FK -> items.id`" + ` | Relasi ke master barang |
| ` + "`borrower_id`" + ` | ` + "`BIGINT FK -> users.id`" + ` | Karyawan peminjam |
| ` + "`status`" + ` | ` + "`VARCHAR(30)`" + ` | ` + "`Pending`" + `, ` + "`Approved`" + `, ` + "`Returned`" + `, ` + "`Rejected`" + ` |

> **Tips untuk Anak Magang/PKL**: Selalu sertakan keterangan relasi Foreign Key dan jenis database/versi yang dipakai agar tim IT mudah melakukan maintenance setelah periode magang selesai.
`,
		},
		{
			SystemId:    &exampleSystem.ID,
			CreatedByID: creatorID,
			Title:       "5. Panduan Instalasi & Deployment (Deployment Guide)",
			Category:    "Deployment Guide",
			Tags:        "contoh,deploy,env,docker",
			Author:      "admin",
			UpdatedBy:   "admin",
			IsPinned:    false,
			Content: `## Prasyarat Lingkungan
- Go **1.22+** (sesuaikan dengan versi di menu **Servers**)
- Node.js **20 LTS** & npm
- PostgreSQL **16+**

## Konfigurasi Environment (` + "`.env`" + `)
` + "```ini" + `
PORT=8080
DATABASE_URL=host=localhost user=postgres password=secret dbname=inventaris port=5432 sslmode=disable
JWT_SECRET=ganti_dengan_secret_acak_minimal_32_karakter
ALLOWED_ORIGIN=http://localhost:5173
` + "```" + `

## Menjalankan di Lokal
` + "```bash" + `
# 1. Jalankan Backend
cd backend
go mod tidy
go run main.go

# 2. Jalankan Frontend (terminal baru)
cd frontend
npm install
npm run dev
` + "```" + `

## Verifikasi Sebelum Serah Terima (Handover)
- [ ] Seluruh fitur CRUD berjalan tanpa error di console browser
- [ ] File ` + "`.env.example`" + ` tersedia (jangan commit password asli ke Git!)
- [ ] Dokumentasi Business Flow, API, Database, dan Cara Run sudah lengkap di IT Dashboard
`,
		},
	}

	for _, d := range docs {
		DB.Create(&d)
	}

	notes := []models.Note{
		{
			SystemId:    &exampleSystem.ID,
			CreatedByID: creatorID,
			Title:       "Contoh Konfigurasi Nginx Reverse Proxy",
			Label:       "Config",
			Tags:        "nginx,proxy,contoh",
			Author:      "admin",
			IsPinned:    true,
			Content: `Gunakan konfigurasi berikut jika aplikasi React + Go di-deploy di balik Nginx:

` + "```nginx" + `
server {
    listen 80;
    server_name inventaris-demo.internal.local;

    location / {
        root /var/www/inventaris/dist;
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
` + "```",
		},
		{
			SystemId:    &exampleSystem.ID,
			CreatedByID: creatorID,
			Title:       "Checklist Handover Proyek Magang / PKL",
			Label:       "Deploy",
			Tags:        "checklist,pkl,handover",
			Author:      "admin",
			IsPinned:    false,
			Content: `Pastikan poin-poin ini sudah dicatat sebelum presentasi akhir PKL:
- [x] Input data sistem (URL, link repository Git, tech stack, deskripsi)
- [x] Lengkapi minimal 3 dokumen: Alur Bisnis, Database, dan Cara Jalankan / Deploy
- [ ] Tambahkan catatan bug / limitasi yang masih diketahui di tab **Notes**
- [ ] Daftarkan rencana pengembangan lanjutan di tab **Feature Backlog**`,
		},
	}

	for _, n := range notes {
		DB.Create(&n)
	}

	DB.Create(&models.FeatureRequest{
		SystemId:    exampleSystem.ID,
		CreatedByID: creatorID,
		Title:       "Export Laporan Peminjaman Bulanan ke Excel/PDF",
		Description: "Menambahkan tombol export rekap transaksi peminjaman per bulan agar Admin Aset dapat membuat laporan rutin.",
		Status:      "Pending",
	})
}
