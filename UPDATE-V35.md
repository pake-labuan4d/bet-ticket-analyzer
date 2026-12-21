# V35 – perbaikan pembacaan tiket tabel live
Patch khusus untuk V34 (bukan instalasi baru).

1. Ekstrak ZIP, salin folder backend, dist, tests dan file ini ke Documents/GitHub/bet-ticket-analyzer; pilih Replace files in destination jika diminta.
2. Jangan mengganti backend/wrangler.toml, dist/public-config.js, konfigurasi Pages, atau secret/API key yang telah ada. File tersebut tidak ada di ZIP.
3. CMD: jika sedang melihat log, tekan Ctrl+C, lalu Y bila ditanya. Jalankan:
   cd /d "%USERPROFILE%\Documents\GitHub\bet-ticket-analyzer\backend"
   npx wrangler deploy
4. Setelah Uploaded dan Deployed, buka GitHub Desktop. Summary: V35 - Fix ticket field reading. Commit to main, lalu Push origin.
5. Tunggu deployment Cloudflare Pages sukses, buka bet-ticket-analyzer.pages.dev, Ctrl+F5, unggah ulang tiket (riwayat lama tidak diproses ulang otomatis).

Perubahan: Stake dan Actual Stake dipisah. Keduanya dibandingkan menurut label yang sama saat OCR dan AI digabung; Actual Stake tetap menjadi basis estimasi standar single jika tercetak. Angka HDP tanpa tanda tetap ditampilkan, tetapi tidak digunakan untuk menentukan hasil sebelum tanda dikonfirmasi. Skor awal @1:0 dibaca terpisah. Liga non-Inggris yang bernama Premier League tidak lagi otomatis dicari sebagai liga Inggris di backend. ESPN dan OpenFootball tidak menjamin cakupan Jamaica Premier League; jangan gunakan hasil tanpa sumber terverifikasi. Pengunjung tetap tidak perlu API key pribadi.

Pengujian: node --test tests/*.test.* dari root repository. Tes memakai transkripsi sintetis dan mock jaringan; belum menguji layanan produksi dengan kredensial asli.
