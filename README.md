# AI-Agents-Office-3D — Tycoon

Kantor 3D berisi tim agen AI yang kamu kelola seperti game tycoon, dibangun dengan Three.js, Tailwind CSS, dan server Node.js ringan.

## Fitur

- **Kantor berperabot**: lantai kayu, jendela, papan proyek (kanban) yang ikut berubah, ruang rapat, dapur, lounge, rak buku, printer, server rack, tanaman. Cahaya mengikuti jam kerja.
- **Karakter humanoid** dengan rambut, aksesori, dan animasi jalan, duduk, mengetik, menulis di papan, minum kopi, membaca, dan main arkade.
- **Ekonomi tycoon**: uang, reputasi, semangat tim, produktivitas, gaji harian, siklus hari.
- **Toko**: beli meja kerja, tanaman, rak buku, stasiun kopi, dispenser, sofa, mesin arkade. Pilih barang, lalu klik lantai untuk menaruh (klik kanan / Esc untuk batal). Penempatan yang menutup jalan akan ditolak.
- **Rekrut karyawan** (butuh meja kosong) dan **upgrade** komputer serta pelatihan tim.
- **Proyek**: beri tugas, tim bergerak sesuai perannya (PM, Researcher, Developer, Reviewer), klien membayar saat selesai.
- **Otak AI (Ollama)**: tiap agen benar-benar "berpikir" lewat model lokal. Jawabannya tampil streaming di balon bicara, hasil tiap tahap diteruskan ke agen berikutnya, dan hasil akhir (rencana, riset, kode, review) muncul di panel artefak dengan tombol salin kode.
- **Nama agen bisa diubah**: klik agen atau chip timnya, ubah nama di kolom inspektur, lalu Simpan. Nama dipakai di label 3D, balon bicara, dan prompt model, serta tersimpan otomatis.
- **Pathfinding A\*** di grid sehingga agen berjalan memutari perabot.
- **Simpan otomatis** ke localStorage. Tampilan responsif untuk HP.

## Menjalankan

```bash
npm install
npm start
```

Buka http://localhost:3000

## Memakai Ollama

```bash
ollama serve            # jika belum berjalan
ollama pull llama3.2    # atau model lain, mis. qwen2.5, mistral
```

1. Buka game, lihat kotak **Otak AI (Ollama)** di panel kanan. Tekan 🔄 bila model baru belum muncul.
2. Pilih model dari daftar. Pilihan disimpan di browser.
3. Beri proyek baru. Keempat agen akan mengerjakan tahap masing-masing memakai model itu.

Catatan:
- Pilih **Simulasi (tanpa AI)** untuk bermain tanpa Ollama. Jika Ollama mati atau model gagal di tengah proyek, game otomatis beralih ke simulasi untuk tahap tersisa dan menandainya di artefak.
- Model penalaran yang menulis `<think>...</think>` ditangani, bagian itu dibuang dari hasil.
- Ollama di mesin/port lain: `OLLAMA_HOST=192.168.1.5 OLLAMA_PORT=11434 npm start`.
- Model kecil lebih cepat tetapi mutunya lebih rendah. Waktu tunggu per tahap bergantung pada perangkat keras kamu.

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
- Isi permintaan ke proxy dibatasi 1 MB (lebih dari itu dijawab 413). Bila Ollama tidak terjangkau, `/api/tags` memberi `offline: true` dan jalur lain memberi 502.
- Halaman memanggil Ollama lewat proxy ini, bukan langsung dari browser, jadi tidak perlu mengatur CORS Ollama.
- Tersedia juga WebSocket di server, tetapi game belum memakainya.
