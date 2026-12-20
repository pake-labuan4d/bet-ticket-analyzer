# Bet Ticket Analyzer V34 — pembaruan produksi

Paket ini hanya berisi file yang berubah dari V33. Tidak membawa API key, Turnstile secret, konfigurasi D1, atau public-config.js. Simpan backend/wrangler.toml yang sudah terpasang (termasuk compatibility_flags = ["fetch_redirect_error"]).

## Cara pasang
1. Hentikan pemantauan CMD dengan Ctrl+C lalu Y bila diminta.
2. Ekstrak ZIP pembaruan. Salin seluruh isinya ke Documents/GitHub/bet-ticket-analyzer, gabungkan folder dan pilih Replace files in destination. Jangan hapus file lama yang tidak termasuk patch.
3. Di CMD, masuk ke backend dan jalankan npx wrangler deploy. Pastikan muncul Uploaded dan Deployed.
4. Buka GitHub Desktop, pilih bet-ticket-analyzer, cek perubahan. Pastikan tidak ada .env, .dev.vars, atau key pribadi. Isi Summary "V34 - Public AI hybrid search", commit ke main dan Push origin.
5. Cloudflare Pages membangun ulang secara otomatis. Jangan hapus variabel PUBLIC_VISION_PROXY dan TURNSTILE_SITE_KEY yang telah diatur.
6. Setelah deployment sukses, buka https://bet-ticket-analyzer.pages.dev, tekan Ctrl+F5. Coba unggah foto, pilih Lanjut dengan AI, verifikasi Turnstile. Uji Sport Assistant dan menu Panduan.

## Perubahan
- Mode AI publik siap pakai tanpa input API key atau menu pengaturan. Pengunjung tetap mempunyai pilihan pengiriman screenshot AI atau OCR lokal.
- ESPN scoreboard dan OpenFootball (CC0, arsip liga terpilih) menyediakan kandidat yang dicocokkan dengan Gemini 3.1 Flash-Lite. Satu panggilan batch maksimal 12 pertandingan; tanpa Google Search grounding, tanpa membuat skor atau tautan dari AI. Jika AI gagal, identitas yang cocok persis masih bisa ditampilkan.
- OpenFootball bukan feed live; data arsip ditampilkan sebagai pembanding dan tidak menentukan settlement otomatis. Selisih skor final yang ditemukan pada dua sumber ditandai perlu dicek; jika tak ada kandidat unik, status belum tersedia.
- Tidak ada perubahan quota Vision 100 per hari, API chat terpisah, Turnstile, perhitungan odds, atau banner.

Catatan: Pengujian lokal menggunakan mock upstream. Deployment dan pengujian jaringan dengan API asli harus dilakukan setelah pembaruan.
