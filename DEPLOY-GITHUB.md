# Publikasi Bet Ticket Analyzer (V33)
Status: kode siap dipasang, konfigurasi akun GitHub/Cloudflare dan pengujian API produksi tetap diperlukan.

## Cloudflare Pages (GitHub sebagai penyimpanan kode)
1. Repository publik `bet-ticket-analyzer` telah disiapkan. Ekstrak ZIP, buka terminal di folder hasil ekstrak.
2. Jalankan:
   ```sh
   git init -b main
   git add .
   git commit -m "Initial public release"
   git remote add origin https://github.com/pake-labuan4d/bet-ticket-analyzer.git
   git push -u origin main
   ```
   Login melalui Git Credential Manager atau GitHub CLI; jangan simpan token dalam URL.
3. Cloudflare → Workers & Pages → Create application → Continue to Pages → Import an existing Git repository. Hubungkan hanya repository bet-ticket-analyzer.
4. Project name: `bet-ticket-analyzer`; production branch: `main`; framework: None; build command: `node scripts/configure-public.cjs`; build output: `dist`; root: kosong. URL yang diharapkan: https://bet-ticket-analyzer.pages.dev (tergantung ketersediaan nama).
5. Siapkan Worker dan variabel publik di bawah sebelum menyatakan AI publik aktif. Publikasi tanpa variabel menyediakan OCR lokal dan ESPN, bukan AI bersama.

## Cloudflare Worker (untuk AI publik)
1. Buat D1 database `ticket-vision-quota` dan Turnstile widget untuk hostname `bet-ticket-analyzer.pages.dev`.
2. Pastikan Node.js tersedia. Pakai akun Cloudflare milikmu dan proyek Gemini Free Tier tanpa billing. Jangan pakai secret dari chat, source code, atau URL.
3. Jalankan perintah berikut di folder `backend`:
   ```sh
   npx wrangler login
   npx wrangler d1 create ticket-vision-quota
   ```
   Salin database_id yang Cloudflare berikan ke wrangler.toml (bukan secret). Ubah ALLOWED_ORIGINS menjadi `https://bet-ticket-analyzer.pages.dev` (tanpa path). DAILY_LIMIT default 100, khusus AI Vision. AI Search dan Sport Assistant mengikuti batas resmi penyedia, tanpa batas harian tambahan aplikasi.
   ```sh
   npx wrangler d1 execute ticket-vision-quota --remote --file schema.sql
   npx wrangler deploy
   npx wrangler secret put GEMINI_API_KEY
   npx wrangler secret put GEMINI_CHAT_API_KEY
   npx wrangler secret put TURNSTILE_SECRET_KEY
   ```
   Ketik key di prompt CLI resmi; jangan gunakan argumen command line. Worker URL akan tampil setelah deploy. Worker belum melayani panggilan sampai secret terkait terpasang.
4. Cloudflare Pages → Settings → Variables and Secrets (production). Tambahkan dua variabel **publik**:
   - PUBLIC_VISION_PROXY = https://NAMA-WORKER.SUBDOMAIN.workers.dev/api/vision
   - TURNSTILE_SITE_KEY = site key Turnstile (bukan secret).
   Deploy ulang project Pages. Tidak ada key Gemini atau secret Turnstile di GitHub.
5. Buka web → Atur AI → aktifkan Hybrid dan AI Search. Setujui pengiriman data dan selesaikan verifikasi. Tes koneksi menggunakan contoh sintetis, kemudian screenshot yang disamarkan. Jika batas habis, OCR dan ESPN tetap tersedia.
6. Pastikan izin publikasi data dari masing-masing penyedia termasuk ESPN dan API-Football sesuai ketentuan, dan cek aturan hukum di tempat publikasi. Feed ESPN tidak resmi, tidak ada SLA, dan bisa berubah. Aplikasi hanya estimasi settlement, bukan transaksi atau hasil resmi bandar.

## Keamanan
- Secret Gemini dan Turnstile hanya di Cloudflare; jangan commit .env, .dev.vars, API key atau tiket pelanggan.
- Validasi Turnstile server-side, tindakan dan hostname cocok, allowlist model/origin, ukuran request dibatasi, cap D1 atomik untuk panggilan Vision. Batas 100 panggilan Vision/hari bukan jaminan batas biaya bila billing aktif; satu panggilan grounding dapat menghasilkan beberapa pencarian. Jangan aktifkan billing tanpa memahami biaya.
- AI Search mengirim hanya nama tim/liga/tanggal/jam, bukan screenshot atau nominal; AI Vision mengirim gambar hanya setelah persetujuan. Tidak ada penyimpanan riwayat tiket. Free Tier AI dapat menggunakan masukan untuk peningkatan produk.
- Temuan AI bukan skor authoritative; mesin settlement hanya memakai feed pertandingan yang cocok. Live score auto-refresh selama halaman aktif. Pada data ambigu, status tetap menunggu/perlu cek.
- Seluruh pengujian unit/regresi lokal telah lulus; Cloudflare, Cloudflare Pages dan Gemini produksi belum diuji menggunakan kredensial akun pemilik. Tidak ada klaim 100% aman atau akurat.

## Sport Assistant
- Buat API key proyek Gemini Free Tier terpisah untuk chat. Simpan sebagai secret `GEMINI_CHAT_API_KEY`; key Vision tetap `GEMINI_API_KEY`. Jangan mengaktifkan billing bila ingin tetap gratis. Model chat: gemini-3.1-flash-lite (akses tergantung proyek).
- Setelah deploy Worker dan mengisi variabel Pages, buka Sport Assistant. Tidak perlu pengunjung memasukkan key. Verifikasi Turnstile dilakukan per pesan. Chat tidak memakai penghitung harian D1; pencarian AI juga tidak memakai penghitung tersebut. Gemini tetap dapat mengembalikan 429 sesuai batas proyek/model; tidak ada rotasi key atau percobaan ulang otomatis.
- Chat bersifat edukasi, tidak terhubung ke Google Search berbayar. Panel skor mengambil data langsung dari feed ESPN sepak bola/basket yang dipilih. Tombol Tanyakan ke AI menyalin data yang terlihat ke pertanyaan; status sumber tetap ESPN, bukan verifikasi AI. Cakupan liga terbatas pada daftar yang ada.
- Chat tidak disimpan oleh aplikasi setelah halaman ditutup. Riwayat singkat dikirim bersama pertanyaan berikutnya, jangan masukkan data pribadi. Free Tier dapat memakai masukan untuk pengembangan produk.
- Uji chat nyata setelah memasang secret; pengujian lokal menggunakan respons tiruan, bukan kuota atau skor aktual.

## V26: chat mengambang
Sport Assistant terbuka dari kanan bawah di atas banner. Minimize mempertahankan percakapan; close menghapus riwayat serta draf dari memori aplikasi dan membatalkan permintaan yang masih berjalan di browser. Data yang telah dikirim ke Google tidak dapat dihapus oleh tombol close. Mode publik menyembunyikan pengaturan key chat; tanpa backend publik, menekan kirim membuka aktivasi key pribadi sementara dan pertanyaan diteruskan setelah aktivasi. Key hanya berada di memori halaman, bukan source code atau localStorage.

## V33 — rilis sebelum publikasi
- Empat banner utama, animasi kilauan, banner bawah, loading screen stadion dan transisi cahaya melebar sudah disertakan.
- Folder dist sudah siap diterbitkan. Jangan unggah .dev.vars, .env, secret atau tiket pengguna. Hanya URL Worker dan site key Turnstile yang boleh menjadi variabel Pages.
- Deploy ulang di Cloudflare Pages dan tunggu hingga sukses.
- Uji URL produksi di mode penyamaran: loading screen, demo single dan parlay, upload/paste, OCR, pencocokan ESPN, Vision dengan Turnstile, AI Search, Sport Assistant.
- Backend publik belum dikonfigurasi; jangan mengklaim AI publik aktif hingga tes produksi berhasil. 
