# V34 — mode publik siap pakai

Untuk pembaruan produksi Cloudflare Pages/Worker, ikuti [UPDATE-V34.md](UPDATE-V34.md). Menu API pribadi dan pencarian Google Grounding V33 telah diganti dengan alur publik dan pencocokan ESPN + OpenFootball. Bagian dokumentasi versi lama di bawah bersifat historis.

# Bet Ticket Analyzer

Website statis untuk pembacaan screenshot tiket sepak bola dan verifikasi settlement. Tidak memuat prediksi, rekomendasi taruhan, maupun transaksi.

## Menjalankan lokal
```sh
python3 -m http.server 8080 --directory dist
# buka http://localhost:8080
node tests/engine.test.cjs
```
Salin screenshot lalu tekan Ctrl+V; atau seret file ke area upload / pilih file. OCR Tesseract berjalan di browser, dengan aset WebAssembly dan data bahasa Inggris di `dist/ocr`. Tidak mengirim screenshot ke layanan OCR. Data tiket dan daftar leg berada di memori sesi, tanpa riwayat permanen; API key hanya berada di sesi halaman.

## Data aktual
ESPN adalah sumber default tanpa API key: feed publik scoreboard dan summary pada https://site.api.espn.com/apis/site/v2/sports/soccer/all/. Feed ini tidak memiliki kontrak API developer resmi/SLA dan cakupan dapat berubah. Sebelum mempublikasikan untuk penggunaan umum, periksa ketentuan penggunaan dan hak penyajian data penyedia. Alternatif API-Football di Pengaturan sumber skor membutuhkan API key pribadi (https://www.api-football.com/documentation-v3). Key opsional dikirim langsung ke API-Sports dan tidak disimpan. Jangan pernah menulis API key ke kode, Git atau variabel build publik. Cakupan, kuota, CORS, dan ketersediaan pertandingan bergantung pada paket API. Polling setiap 60 detik ketika tab terlihat (untuk pertandingan yang belum selesai), atau refresh manual; tidak berjalan saat tab ditutup. Fixture ID diambil dari kecocokan unik tanggal UTC dan kedua tim; kandidat koreksi nama perlu dipilih jika ambigu. Data tidak tersedia tetap pending. Extra Time diverifikasi dari kronologi gol, skor 90 menit dan skor ET; label pending digunakan bila kronologi tidak konsisten atau tidak lengkap. Adu penalti dikecualikan, dan pertandingan tanpa ET tidak otomatis dianggap void. Status bandar merupakan otoritas settlement. Handicap live 90 menit dengan baseline @h:a eksplisit memakai perubahan skor. O/U dan 1X2 memakai skor periode; peraturan spesifik bandar dapat berbeda.

## Parlay
Leg OCR dapat dikumpulkan otomatis dari screenshot; format tiket yang berbeda mungkin perlu pengeditan detail. Satu screenshot adalah satu tiket; leg parlay dikelompokkan otomatis. Koreksi jika perlu melalui Periksa detail. Pengembalian indikatif menggunakan faktor odds decimal untuk full win; (odds+1)/2 untuk half win; 1 untuk push/void; 0.5 untuk half lose; 0 untuk full lose. Tidak menghitung combinasi khusus, bonus, pembulatan bandar, atau same-game parlay khusus.

## GitHub Pages
1. Buat repository kosong di akun GitHub. Gunakan public hanya jika memang menginginkan source terbuka.
2. Ekstrak arsip source, lalu jalankan perintah berikut di folder proyek:
```sh
git init -b main
git add .
git commit -m "Initial release"
git remote add origin https://github.com/USERNAME/REPO.git
git push -u origin main
```
3. Pada repository pilih Settings → Pages → Source: GitHub Actions. Workflow di `.github/workflows/pages.yml` menjalankan test dan menerbitkan folder `dist`. Jalankan workflow manual jika perlu.
4. URL GitHub Pages diberikan oleh GitHub setelah deployment. Ganti placeholder USERNAME dan REPO. Jangan masukkan API key atau screenshot/riwayat tiket privat ke Git.

Aset OCR memiliki pemberitahuan lisensi di `dist/ocr`. Tidak ada data pengguna, screenshot asli atau kredensial yang dikirim bersama source release.

## OCR dan ringkasan
OCR tabel bergaris mendeteksi sel angka secara independen, menghilangkan garis/panah merah dan mengulang pembacaan kode odds jika perlu. Hasil settlement dihitung dari skor, terpisah dari status yang tercetak pada tiket. Bayaran termasuk modal kembali; keuntungan dan kerugian adalah netto. Beberapa tiket dalam sesi dijumlahkan tanpa menyimpan riwayat.

Tiket tabel yang terpotong di bawah masih dapat diproses jika bagian Details, Selection, Odds dan Stake terlihat. Baris Max Payout dan status hanya dibaca jika terlihat utuh. Bila kode format tidak terbaca, nilai odds dapat dikonversi jika nominal payout dan stake mengonfirmasi satu nilai desimal yang konsisten.

## Parlay format struk
Struk berbentuk daftar bernomor dengan Type, Odds, Bet, dan Bet Amount dapat diurai menjadi leg terpisah. Odds gabungan dan estimasi payout tercetak dibandingkan dengan hasil perkalian odds tiap leg. Tahun pertandingan yang tidak tercetak harus dikonfirmasi pengguna sebelum pencocokan skor. Zona waktu yang tidak tercetak dapat memerlukan pencocokan tanggal UTC bersebelahan, hanya dengan kedua nama tim yang cocok secara unik.

## Single bet format transaksi horizontal
Screenshot lebar dan tipis diproses dengan mode OCR sparse-text dan pembesaran, lalu diurai dari nomor referensi, pertandingan, garis handicap, kode odds, nominal dasar dan skor tercetak jika tersedia. Kolom agen tanpa label bukan bukti pembayaran. Nominal dasar dan estimasi standar bukan settlement resmi. Jika tahun tidak ada, konfirmasi tahun sebelum mencocokkan API; skor tercetak dipisahkan dari skor API. Pada handicap live tanpa aturan eksplisit, dua interpretasi skor dibandingkan; hasil hanya ditetapkan jika keduanya konsisten.

## OCR multi-layout (V9)
Pembacaan menggunakan beberapa mode segmentasi teks dan varian kontras berdasarkan ukuran gambar. Kandidat OCR dinilai dengan kelengkapan jumlah pertandingan, tanggal, market, pilihan, odds, stake, dan konsistensi odds gabungan; confidence OCR tidak menjadi satu-satunya kriteria. Format struk parlay, transaksi mendatar dan tiket tabel tetap didukung. Kata "Win" pada kolom Bet adalah pilihan 1X2, bukan status kemenangan. Data yang belum terbaca ditandai terpisah dari skor pertandingan yang belum ditemukan. Tahun yang tidak tercetak perlu konfirmasi; skor hasil API dan skor tercetak tidak disamakan. Tidak ada jaminan untuk setiap format bandar yang belum diuji.

## Pembaruan V11
Struk parlay dengan kolom berbingkai dapat menjalankan OCR tambahan per baris. Hasil beberapa pemindaian digabung berdasarkan bukti masing-masing pertandingan. Odds individual harus cocok dengan angka tercetak atau kombinasi unik yang menghasilkan total tercetak. Jika OCR merusak angka, total tercetak yang konsisten dengan stake dan estimasi payout boleh ditampilkan sebagai potensi, tetapi settlement belum final sampai data lengkap. ESPN dicari terlebih dahulu berdasarkan kompetisi yang dikenali, kemudian pertandingan dipilih hanya berdasarkan kedua tim dan tanggal yang unik.

## V12 – pembacaan berdasarkan jenis dan label
Pilih Otomatis, Single bet atau Parlay sebelum mengunggah. Jalur single memanfaatkan OCR tabel, transaksi horizontal dan identifikasi label yang tidak bergantung pada urutan; jalur parlay memakai OCR struk, leg per baris, serta rekonsiliasi total. Angka odds asli dan formatnya ditampilkan secara terpisah dari konversi desimal. Konversi hanya untuk kalkulasi, bukan penggantian harga taruhan. Payout tercetak tidak menggantikan estimasi settlement. Adu penalti dihitung hanya untuk market yang secara eksplisit memakai periode penalti; skor 90 menit tidak memasukkan shootout. Koreksi nama OCR berdasarkan ESPN hanya jika liga dan tanggal cocok, satu nama tim cocok persis dan nama lain berbeda maksimal satu karakter serta fixture unik. API-Football membutuhkan key pribadi; polling setiap 60 detik ketika halaman aktif. OCR dan parser lokal tidak menggunakan layanan LLM eksternal; berbagai format yang belum diuji masih mungkin memerlukan koreksi manual.

## V13 – AI Vision opsional (Gemini)
Default tetap OCR lokal gratis. Buka Atur AI, pilih mode Hybrid, buat API key pribadi dari proyek Free Tier di https://aistudio.google.com/api-keys, masukkan key, baca persetujuan pengiriman gambar, lalu jalankan Tes koneksi & pembacaan AI. Tes memakai gambar sintetis; hasil koneksi aktual bergantung pada key, model, negara, kuota, dan CORS. Aplikasi tidak dapat memverifikasi status billing proyek. Jangan gunakan proyek berbayar jika ingin menghindari biaya.

AI hanya mengekstrak data tercetak secara terstruktur; skor tetap bersumber dari API skor dan settlement dihitung deterministik. Konflik antara OCR dan Vision memerlukan koreksi sebelum settlement final. Jika AI gagal atau kuota habis, OCR lokal tetap berjalan. Gambar dikirim ke Google hanya ketika pengguna menyetujui dan mode AI digunakan. Key hanya di memori browser selama sesi, tidak di source, repositori, URL atau localStorage. Untuk deployment publik dengan key bersama, gunakan backend/proxy aman, autentikasi, rate limiting dan secret server-side; jangan pernah memasukkan key bersama ke GitHub Pages.

Uji regresi: `node tests/engine.test.cjs && node tests/ticket-model.test.cjs && node tests/vision.test.cjs`. Vision test memakai respons API simulasi, bukan bukti bahwa akun Gemini tertentu sudah terhubung. Tes aktual disediakan di UI.

## V14 – tampilan stadion dan penyelesaian konflik
Format odds eksplisit OCR yang valid dipertahankan jika format AI mustahil untuk angka asli (contoh -1.040 (ID) bukan American). Skor awal live yang tercetak dipertahankan; apabila aturan belum jelas, kedua interpretasi skor harus menghasilkan label yang sama. Konflik nominal tidak membatalkan klasifikasi market yang sudah valid, tetapi bayaran terkait ditahan. Kolom angka agen tanpa label tidak diangkat menjadi payout resmi oleh Vision. Nominal dasar agen dan estimasi standar bukan bukti pembayaran bandar. Seluruh hasil API skor harus dicocokkan dengan fixture unik; angka hasil AI bukan skor resmi.

## V14 – deploy GitHub Pages + Cloudflare Worker (opsional)
Situs privat saat ini masih menggunakan OCR lokal dan API key pribadi dalam memori sesi. Backend mandiri telah disiapkan di backend/ tetapi tidak akan otomatis terpasang ke akun Cloudflare pengguna. Untuk AI publik tanpa membuka key:
1. Buat akun Cloudflare Workers, D1 database ticket-vision-quota, dan Turnstile widget untuk hostname frontend. Gunakan paket gratis yang tersedia jika sesuai kuota. Batasi akses sesuai aturan layanan dan hukum setempat.
2. Isi database_id dan ALLOWED_ORIGINS (origin, tanpa path) di backend/wrangler.toml; sesuaikan DAILY_LIMIT dengan kuota Gemini yang benar. Default 100 permintaan/hari, maksimal 500, berdasarkan hari Pacific. Tidak ada key di file itu.
3. Dari folder backend, jalankan npx wrangler login, npx wrangler d1 execute ticket-vision-quota --remote --file schema.sql, npx wrangler secret put GEMINI_API_KEY, npx wrangler secret put TURNSTILE_SECRET_KEY, dan npx wrangler deploy. Masukkan secret hanya melalui prompt terminal. Gunakan key Gemini Free Tier tanpa billing untuk menghindari biaya Gemini.
4. Copy URL Worker /api/vision dan site key Turnstile yang memang bersifat publik ke dist/public-config.js. Jangan isi secret Turnstile atau Gemini di config. Publikasikan dist lewat GitHub Pages. Di dialog Atur AI, pengguna setuju pengiriman gambar dan memilih Hybrid tanpa memasukkan key pribadi. Pemeriksaan Turnstile setiap unggahan, limit harian global atomik lewat D1, allowlist origin/model, batas ukuran, dan respons terfilter. CORS bukan autentikasi; Turnstile serta cap global membatasi penyalahgunaan, bukan menjamin bebas serangan.
5. Tes dengan gambar sintetis, cek kuota di AI Studio, kemudian tiket yang sudah disamarkan. Gemini Free Tier memiliki ketentuan pemrosesan data; jangan unggah informasi pribadi yang tidak perlu. Setelah kuota habis fallback ke OCR. Jangan aktifkan billing tanpa menyadari konsekuensi biaya.

Untuk sinkronisasi prompt backend setelah edit Vision, jalankan node backend/sync-contract.cjs. Regression suite: node tests/engine.test.cjs && node tests/ticket-model.test.cjs && node tests/vision.test.cjs && node tests/proxy.test.mjs. Pengujian backend menggunakan mock, belum merupakan pengujian Cloudflare/Gemini produksi.

## V15 – rekonsiliasi parlay per pilihan
Pencocokan OCR/AI menggunakan dua nama tim, alias klub terbatas, bukti tanggal/odds/liga dan pasangan unik di kedua arah. Posisi baris atau odds saja tidak cukup untuk memindahkan pilihan. Konflik pada satu pilihan tidak lagi mengubah status pilihan lain; konflik identitas/jenis/jumlah tiket tetap memerlukan pemeriksaan. Jika OCR sebuah baris lengkap tetapi AI tidak mempunyai pasangan unik, pembacaan OCR dipertahankan dan alasan ditampilkan. Perbedaan tanggal satu hari dengan dua tim dan odds yang sama dapat ditunda sampai tanggal UTC fixture memperkuat pembacaan. Tahun yang tidak tercetak tetap dikonfirmasi oleh pengguna. Payout akhir tidak dihitung tanpa kondisi settlement yang diperlukan.
Uji V15 memakai transkripsi OCR dari screenshot parlay aktual dengan ID disamarkan; hasil browser OCR lokal membaca enam pilihan, stake, total odds dan estimasi payout. Setelah tahun 2026 dipilih sebagai asumsi uji, ESPN mencocokkan seluruh enam fixture sebagai belum mulai. Respons Gemini yang berbeda bentuk nama klub/tanggal diuji dengan simulasi; bukan panggilan Gemini produksi. Jalankan node tests/parlay-v15.test.cjs.

### V16 — Penjelasan dan simulasi parlay
Hasil parlay menampilkan ringkasan semua pilihan menang, satu pilihan kalah, tabel jika satu pilihan void, dan simulator settlement per pilihan. Simulasi menggunakan odds asli yang dikonversi ke desimal, tidak mengganti hasil aktual. Seri pada 1X2 pilihan tim menang berarti kalah; void dan push memakai faktor 1. Quarter-line Asian Handicap/O/U memakai faktor half win atau half lose sesuai garis. Jika data tiket tidak lengkap atau bertentangan, simulator tidak menghitung nilai. Bayaran adalah estimasi standar termasuk modal; bukan konfirmasi bandar.

### V17 — Pencarian pertandingan AI
Di **Atur AI**, aktifkan pencarian cadangan atau setiap pertandingan, dengan API key Gemini pribadi, proyek Free Tier, dan persetujuan pengguna. Pencarian memakai Gemini 2.5 Flash-Lite Google Search grounding; nama tim, liga, tanggal/jam saja dikirim, tidak ada gambar, modal, odds, atau ID tiket dalam permintaan pencarian. Temuan wajib mengandung metadata sumber; nama, tanggal, status dan skor laporan ditampilkan sebagai temuan belum terverifikasi. ID ESPN yang ditemukan AI digunakan hanya sebagai petunjuk; feed harus mengonfirmasi kedua tim asli dan tanggal sebelum digunakan oleh mesin settlement. Jika API Gemini habis kuota, feed biasa tetap berjalan. Pencarian hanya dilakukan pertama kali atau saat penyegaran manual setelah lima menit; pembaruan skor 60 detik tetap memakai feed. Kunci hanya di memori sesi. Kuota/lisensi Google bergantung model dan proyek; jangan mengaktifkan billing tanpa memahami biaya. Proxy publik Vision belum menangani AI Search. Pengujian pencarian menggunakan respons mock, bukan API key sungguhan.

### V18 — Rilis publik
Lihat [DEPLOY-GITHUB.md](DEPLOY-GITHUB.md). Worker yang sama kini menangani Vision dan pencarian pertandingan AI secara berkelompok dengan Turnstile dan batas harian D1 bersama. API Search publik tidak membutuhkan key pribadi ketika Worker dan konfigurasi GitHub Actions sudah terpasang; pencarian otomatis berkala tetap menggunakan feed, bukan memicu CAPTCHA. Konfigurasi frontend hanya memuat URL Worker dan site key publik. Pengujian proxy memakai respons mock; konfigurasi dan uji akun produksi tetap diperlukan.

### V19 — Batas pemanggilan AI publik
Batas harian backend V25 adalah 100 panggilan Vision saja. Search dan Sport Assistant mengikuti kuota penyedia tanpa cap harian tambahan. Kuota dihitung secara atomik untuk seluruh pengguna; panggilan ke-101 ditolak. Batas ini bukan kuota Google: tiap model masih memiliki batas RPM/RPD sendiri dan bisa habis lebih dahulu. Gunakan proyek Free Tier, bukan billing aktif jika ingin menghindari biaya.

### V20 — Banner promosi
Banner gambar lokal 960×540 ditampilkan sebagai popup nonmodal responsif di kanan bawah, dengan kontrol minimalkan dan tutup. Saat memulai analisis atau membuka demo, banner diminimalkan agar tidak menutupi hasil. Gambar masukan berakhiran .gif sebenarnya PNG satu frame; salinan asli disajikan dengan ekstensi yang tepat, tanpa distorsi. Tidak ada tautan eksternal atau perubahan pada kalkulator, AI, dan kuota.

### V21 – floating horizontal promotion
The promotion is now a slim full-width bottom strip, with a continuously moving CSS loop, pause and dismiss controls, reduced-motion support, and reserved viewport space so it never covers ticket content. The source file supplied as a GIF is a single-frame image; its four original quadrants are animated in CSS without changing the image. No analyzer logic was changed.

### V22 – wider promo panels
Each panel is approximately twice as wide, with only a small height increase. CSS scales the entire original panel without cropping, and maintains the slow continuous loop. Analyzer code is unchanged.

### V23 – beginner-friendly guide and touch feedback
Added a help dialog with a four-step walkthrough, glossary, status explanations and demo entry. The display translates common market/status labels without changing settlement engine values. The banner has gentle moving light effects and only a close control, with reduced-motion support. Added focus/press feedback and card shadows.

### V24 – OCR regressions and readable missing-data messages
- Bordered tickets: independently recognize each short label and crop value cells tightly around ink, retry the odds cell without unrelated text.
- Parlay: improved contextual recovery for damaged Type labels, row-wise reading when the full receipt is incomplete.
- Missing money values say why the calculation is pending rather than silently displaying a dash. No numerical values are fabricated.
- Gemini 2.5 Search 404 now shows an availability explanation and avoids continuing a failed batch; ESPN remains independent. No paid search fallback is enabled.
- Verified both submitted screenshots in the actual browser with local OCR: single odds 2.17 INDO and all six parlay choices read.

## V25 Sport Assistant
Chat sepak bola dan basket memakai secret terpisah GEMINI_CHAT_API_KEY. Preview lokal menyediakan uji pribadi dengan key hanya di memori sesi; konfigurasi publik menonaktifkan mode key pribadi. Panel skor ESPN terpisah dan tidak mengarang hasil. Lihat DEPLOY-GITHUB.md.
