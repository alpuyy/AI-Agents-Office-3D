# AI-Agents-Office-3D — Tycoon

Kantor 3D berisi tim agen AI yang kamu kelola seperti game tycoon, dibangun dengan Three.js, Tailwind CSS, dan server Node.js ringan.

## Fitur

- **Kantor berperabot**: lantai kayu, jendela, papan proyek (kanban) yang ikut berubah, ruang rapat, dapur, lounge, rak buku, printer, server rack, tanaman. Cahaya mengikuti jam kerja.
- **Karakter humanoid** dengan rambut, aksesori, dan animasi jalan, duduk, mengetik, menulis di papan, minum kopi, membaca, dan main arkade.
- **Ekonomi tycoon**: uang, reputasi, semangat tim, produktivitas, gaji harian, siklus hari.
- **Toko**: beli meja kerja, tanaman, rak buku, stasiun kopi, dispenser, sofa, mesin arkade. Pilih barang, lalu klik lantai untuk menaruh (klik kanan / Esc untuk batal). Penempatan yang menutup jalan akan ditolak.
- **Rekrut karyawan** (butuh meja kosong) dan **upgrade** komputer serta pelatihan tim.
- **Proyek**: beri tugas, tim bergerak sesuai perannya (Aura PM, Nova Researcher, Devon Developer, Kael Reviewer), klien membayar saat selesai.
- **Pathfinding A\*** di grid sehingga agen berjalan memutari perabot.
- **Simpan otomatis** ke localStorage. Tampilan responsif untuk HP.

## Menjalankan

```bash
npm install
npm start
```

Buka http://localhost:3000

## Struktur

```text
.
├── index.html        # Game tycoon 3D (Three.js, HUD, toko, agen)
├── server.js         # Server HTTP + WebSocket (library ws) + proxy Ollama
├── package.json
├── export_bundle.sh  # Skrip pengemasan .tar.gz
└── README.md
```

## Server

- Hanya melayani `index.html`, mendengarkan `127.0.0.1`, dan menolak permintaan dari host/origin lain.
  Untuk akses dari perangkat lain: `HOST=0.0.0.0 npm start` (kurang aman, hanya di jaringan tepercaya).
- Proxy `/api/ollama/*` hanya meneruskan `GET /api/tags`, `POST /api/generate`, dan `POST /api/chat`.
- Halaman belum terhubung ke WebSocket/Ollama; agen masih berupa simulasi di browser.
