# Catatan pengembangan — Keuangan Artha Suri Kost

Upload file ini (atau seluruh zip) ke percakapan Claude yang baru supaya pengembangan bisa langsung dilanjutkan.
Isinya: aturan bisnis yang sudah disepakati, struktur data, dan keputusan tampilan, per 21 Desember 2026.

## Asal data
- Diimpor dari Excel "Finance Data Artha Suri Kost" (sheet bulanan sejak Sep 2018). Yang diimpor hanya **Januari–Desember 2026**.
- Saldo awal 1 Jan 2026: Rp 26.184.507 (`settings.main.openingBalance`).
- Saldo kas dihitung terus-menerus: saldo awal + semua uang masuk − semua uang keluar. Tidak perlu input saldo awal tiap bulan.
- Mulai Des 2026 pakai **rekening BNI baru**. Sisa rekening lama Rp 40.000.000 diambil pemilik (tercatat 16 Des, kategori "Pengambilan pemilik"). Sisa Rp 100.000 ikut dipindah ke rekening baru.
- Saldo per 21 Des 2026: **Rp 27.184.405**, cocok dengan rekening.

## Kamar
- 18 kamar: 1-A s/d 10-A, 1-B s/d 8-B.
- Tarif 9-A Rp 1.250.000 (kosong per Des 2026).

## Aturan bonus 10% Tya & Gobel
- **Bonus = 10% × (Sewa masuk bulan itu − Biaya tetap bulan itu)**, dibayar **bulan berikutnya** bersama gaji pokok Tya & Gobel Rp 2.200.000, **+ biaya BI-FAST Rp 2.500**.
- **Sewa masuk** dihitung per **tanggal uang diterima**, termasuk DP: DP masuk di bulan DP diterima, pelunasan di bulan pelunasan dibayar.
- **Biaya tetap** (dasar bonus): gaji pokok (Jajang 2.000.000, Windi 2.000.000, Bu Jajang 800.000, Tya & Gobel 2.200.000), makan & listrik 2.002.500, internet/Indihome, uang sampah 125.000. Angkanya yang benar-benar dibayar bulan itu.
- **Tidak dikurangkan:** pulsa, utilities/AC/perbaikan, renovasi, biaya bank & PPh, bonus bulan lalu, pengambilan pemilik.
- **Tidak ikut dasar bonus:** bunga bank dan pemasukan lain (mis. pembayaran utang).
- Dengan aturan ini, bonus hasil hitungan sama persis dengan yang ditransfer di Feb–Nov 2026 (Jan dan Mei beda karena cara hitung Excel lama).

## DP penghuni baru
- Form sewa punya centang "DP — penghuni belum tinggal".
- **Pendapatan & bonus**: dihitung di bulan DP diterima.
- **Status tagihan kamar** (lunas/belum): dihitung di bulan penghuni mulai tinggal (`period` transaksi = bulan mulai tinggal), supaya kamar tidak tampil "belum bayar" sebelum orangnya masuk.

## BI-FAST
- Biaya transfer Rp 2.500 (`settings.main.biFast`). Pilihan centang muncul di semua uang keluar dengan metode Transfer.
- Disimpan terpisah di field `fee`, sehingga tidak ikut biaya tetap.

## Struktur data (Redis; sama dengan isi file backup .json)
- `tx/{id}`: transaksi.
  - Field utama: `{date:'YYYY-MM-DD', period:'YYYY-MM', kind:'in'|'out', cat, amount, room, tenant, desc, note, method:'Transfer'|'Tunai', fee, bonus, updated}`.
  - Gaji Tya & Gobel + bonus disimpan sebagai **satu transaksi**: `cat:'gaji'`, `amount` total, `bonus` = bagian bonus, `fee` = BI-FAST. Bagian gaji pokok = amount − bonus − fee.
  - Kategori masuk: `sewa`, `bunga`, `lain_in`.
  - Kategori keluar: `gaji`*, `makan`*, `internet`*, `sampah`* (\* = biaya tetap), `bonus` (data lama), `utilitas`, `pulsa`, `renovasi`, `bank`, `ambil` (pengambilan pemilik), `lain_out`, `adj` (penyesuaian saldo, tidak masuk laba).
- `rooms/{kode}`: `{code, order, tenant, rent, note}`. Tenant kosong berarti kamar kosong.
- `months/{YYYY-MM}`: `{bills:{kamar:{tenant, amount, note}}}`, yaitu tagihan per kamar bulan itu. Bulan berjalan dibuat otomatis dari daftar kamar.
- `settings/main`: `{name, openingBalance, openingDate, bonusPct:10, tyaBase:2200000, biFast:2500}`.

## Tampilan (keputusan Dewin)
- Tema selalu terang. Lunas = hijau, belum bayar = merah, kosong = garis putus-putus.
- **Ringkasan** hanya informasi singkat:
  - saldo kas + rincian (saldo awal, uang masuk [sewa · lainnya], uang keluar [operasional · pengambilan pemilik bila ada], sewa belum masuk / "Semua lunas ✓");
  - pita "Laporan [bulan]" dengan label Sementara/Sudah tutup buku dan tombol unduh;
  - grid tagihan sewa per kamar.
- **Resume, pengeluaran per kategori, dan tren** hanya ada di laporan PDF/Excel, tidak di app.
- **Tombol input** (baris di bawah menu, di HP menempel di bawah layar):
  - **Uang Masuk** (hijau);
  - **Uang Keluar** (merah);
  - **Gaji & biaya rutin** (putih; isi sekaligus gaji, gaji Tya & Gobel + bonus, makan, sampah, pulsa, dengan centang BI-FAST per baris).
- **Menu** Ringkasan / Transaksi / Kamar berbentuk tombol bulat; yang aktif hitam. Tombol Keluar bergaris merah.
- **Tab Kamar**: tabel Kamar | Penghuni | Sewa | Catatan, sama di HP dan desktop tanpa geser. Catatan berupa tombol ("+ Tambah", atau "Lihat" kuning bila ada isi) yang membuka pop-up untuk baca/edit; akun lihat saja hanya bisa membaca. Saat nama/sewa diubah, tombol Simpan muncul di kolom Catatan. Tab Transaksi: kotak cari + pilihan jenis + pilihan rentang (Bulan ini / Tanggal / Semua bulan) sejajar satu baris di HP. "Tanggal" membuka filter Dari–Sampai tanggal + tombol cepat 7 hari, 30 hari, bulan ini, bulan lalu; Salin CSV ikut filter.
- **Label bulan**: "Sementara — belum tutup buku" untuk bulan berjalan; "Sudah tutup buku" otomatis setelah bulan lewat.

## Laporan
- `public/report.js` membuat PDF (jsPDF 2.5.1 + jspdf-autotable 3.8.2) dan Excel (ExcelJS 4.4.0). Library dimuat dari CDN (jsdelivr, cadangan cdnjs) saat tombol ditekan.
- **PDF** (A4):
  - hal. 1: kotak saldo + resume (A. Pendapatan, B. Biaya tetap → profit & bonus, C. Biaya lain, LABA BERSIH, D. Saldo kas → saldo akhir cocok rekening);
  - hal. 2: status kamar, tren 12 bulan, pengeluaran per kategori (tanpa pengambilan pemilik);
  - berikutnya: daftar penghuni, rincian transaksi dengan saldo berjalan.
- **Excel**: sheet Ringkasan, Penghuni, Cash flow (saldo berjalan pakai rumus, filter, header beku), Tren bulanan.

## Server (versi Vercel)
- `api/index.js`: satu Vercel Function tanpa dependensi untuk halaman, login, dan data. `vercel.json` mengarahkan semua alamat ke sini.
- `views/` (bukan `public/`) berisi HTML dan report.js supaya hanya bisa dibuka setelah login. `public/` terbuka untuk umum, jangan taruh apa pun yang rahasia.
- Data di Upstash Redis: hash `kost:tx`, `kost:rooms`, `kost:months`, `kost:settings` (satu field per dokumen, isi JSON), `kost:rev`, `kost:backup:*` (60 hari), `kost:secret`.
- Admin: `GET /api/backup[/tanggal]`, `POST /api/import` (ganti semua data).
- Password lewat env `ADMIN_PASSWORD` dan `VIEWER_PASSWORD`.
- Lihat README.md untuk cara pasang.

## Ide lanjutan yang pernah dibahas
- Menambahkan bunga, PPh, admin bank, admin kartu ke "Gaji & biaya rutin".
