# Keuangan Artha Suri Kost — versi Vercel

> Repository GitHub harus **Private**. File data (`data-awal-...json`, `backup-...json`) jangan pernah dimasukkan ke GitHub.

Nama menu di Vercel dan GitHub bisa sedikit berubah.

## 1. Upload ke GitHub
1. Extract zip ini.
2. Di GitHub: **New repository**, nama `artha-suri-kost`, pilih **Private**, lalu **Create repository**.
3. Klik **uploading an existing file**, lalu seret **isi** folder `artha-suri-kost-vercel` (bukan foldernya). `vercel.json` harus ada di halaman depan repository, sejajar dengan folder `api`, `views`, dan `public`.
4. Klik **Commit changes**.

## 2. Import ke Vercel
1. Di Vercel: **Add New > Project**, pilih repository `artha-suri-kost`, klik **Import**. Kalau tidak muncul, klik **Adjust GitHub App Permissions** dan beri akses ke repository itu.
2. **Framework Preset**: `Other`. Build Command, Output Directory, dan Root Directory dibiarkan bawaan.
3. Buka **Environment Variables**, isi:

   | Name | Value |
   |---|---|
   | `ADMIN_PASSWORD` | password untuk input dan edit, minimal 8 karakter |
   | `VIEWER_PASSWORD` | password lihat saja untuk pemilik, harus berbeda |

4. Klik **Deploy**. Setelah selesai, app menampilkan "Database belum terhubung". Itu normal, lanjut ke langkah 3.

## 3. Pasang database
1. Di project Vercel: tab **Storage > Create Database**, pilih **Upstash**, lalu **Redis**.
2. Region **Singapore**, paket **Free**. Kalau ada pilihan **Eviction**, matikan supaya data tidak terhapus otomatis.
3. **Connect** ke project ini untuk semua environment. Alamat dan token database terisi otomatis.
4. Tab **Deployments > titik tiga di deployment teratas > Redeploy**. Langkah ini wajib.

## 4. Isi data awal
1. Buka alamat app (`https://nama-project.vercel.app`) dan masuk dengan password admin.
2. Di paling bawah halaman klik **Unggah data**, pilih `data-awal-artha-suri-kost.json`.
3. Cek: harus muncul 315 transaksi dan saldo kas Rp 27.184.405.

"Unggah data" mengganti SEMUA data. Setelah app dipakai, tombol ini hanya untuk memulihkan backup.

## Pemakaian sehari-hari
- **Backup:** tombol **Unduh backup data** di bawah halaman (khusus admin). Lakukan rutin, simpan di laptop atau Google Drive.
- **Backup otomatis:** sebelum perubahan pertama tiap hari, data disalin dan disimpan 60 hari. Unduh lewat `/api/backup/2026-12-31` (ganti tanggalnya). Kondisi sebelum unggah terakhir ada di `/api/backup/sebelum-unggah`. Salinan ini berada di database yang sama, jadi bukan pengganti backup ke laptop.
- **Ganti password:** Vercel > Settings > Environment Variables, ubah, lalu Redeploy. Semua orang otomatis harus login ulang.
- **Ubah tampilan/kode:** ganti file di GitHub, Vercel memasang versi baru sendiri. Data tidak terpengaruh.
- **Domain sendiri:** Vercel > Settings > Domains.

## Kalau ada masalah
| Muncul | Solusi |
|---|---|
| Database belum terhubung | Ulangi langkah 3, termasuk Redeploy |
| ADMIN_PASSWORD belum diisi | Isi di Environment Variables, lalu Redeploy |
| 404 | `vercel.json` tidak di halaman depan repository (yang terupload foldernya) |
| Orang lain diminta login Vercel | Pakai alamat produksi, bukan alamat deployment yang panjang; cek Settings > Deployment Protection |
| Terjadi kesalahan di server | Buka tab Logs di Vercel, salin pesan errornya ke Claude |
