# Dokumentasi Peta Vektor Kota Bandung

Peta Vektor Kota Bandung adalah aplikasi web untuk menjelajahi lokasi, jalan, taman, perairan, dan batas kecamatan. Server Express menyajikan data sebagai **Mapbox Vector Tiles (MVT)**, lalu MapLibre GL JS menggambar geometri dan menerapkan gaya peta di browser. CrootJS menangani interaksi antarmuka.

## Menggunakan peta

1. Geser atau perbesar peta untuk melihat wilayah yang ingin diperiksa. Pilih **Kembali ke area awal** untuk menampilkan kembali cakupan Kota Bandung.
2. Gunakan kotak centang di bawah peta untuk menampilkan atau menyembunyikan **Lokasi**, **Jalan**, **Taman dan air**, dan **Batas kecamatan**.
3. Klik fitur untuk melihat nama dan jenisnya di panel **Informasi peta**. Kode wilayah muncul saat kecamatan dipilih.
4. Pilih **Tampilkan grid peta** untuk melihat pembagian tile. Buka **Detail tile MVT** untuk melihat koordinat XYZ, tautan unduhan, extent, dan jumlah fitur per layer pada tile lokal terakhir yang dimuat.

## Data peta

| Layer MVT | Geometri | Cakupan data sumber |
| --- | --- | --- |
| `locations` | Titik | 75 lokasi terpilih, terdiri dari 19 kampus, 30 sekolah, dan 26 fasilitas publik. Setiap kecamatan memiliki maksimal satu lokasi per kategori. |
| `roads` | Garis | 4.108 fitur jalan utama dan penghubung. |
| `land_water` | Poligon | 564 fitur taman dan perairan. |
| `areas` | Poligon | Batas 30 kecamatan Kota Bandung, beserta nama dan kode wilayahnya. |

Data titik, jalan, taman, dan perairan berasal dari ekstrak OpenStreetMap tanggal 30 November 2026 dan tersedia dengan lisensi ODbL 1.0. Batas kecamatan memakai data Badan Informasi Geospasial edisi Juni 2026 yang difilter untuk Kota Bandung (`KDPKAB=32.73`). Peta dasar memakai gaya Positron dari OpenFreeMap. [OpenStreetMap](https://www.openstreetmap.org/copyright) · [Layanan batas kecamatan BIG](https://geoservices.big.go.id/rbi/rest/services/BATASWILAYAH/BATAS_KECAMATAN_AR/MapServer/0) · [OpenFreeMap](https://openfreemap.org/quick_start/)

## Arsitektur dan alur data

![Diagram grid XYZ, isi tile MVT, dan proses menggambar di browser](docs/arsitektur.jpeg)

1. **Pembuatan tile.** `npm run tiles` membaca GeoJSON di `data/`. `geojson-vt` memproyeksikan fitur ke Web Mercator dan memotongnya menurut grid XYZ untuk zoom 9–14. `vt-pbf` menulis satu file MVT v2 per kotak yang berisi data. Satu file dapat memuat beberapa layer sekaligus.
2. **Penyajian.** Express menyajikan file `.pbf` yang sudah dibuat beserta ringkasan `.json`. Pada alamat tile, `z` menunjukkan tingkat zoom, `x` menunjukkan kolom, dan `y` menunjukkan baris dari atas. Extent `4096` menetapkan kisi koordinat lokal tiap layer. Buffer di tepi tile membantu menjaga kesinambungan garis dan poligon.
3. **Tampilan di browser.** MapLibre membaca `style.json`, meminta tile yang diperlukan saat peta digeser atau diperbesar, lalu menggambar titik, garis, dan poligon. Dalam deployment terpisah, GitHub Pages menyajikan frontend dan browser meminta data langsung ke Express lewat HTTPS. Express menyediakan CORS untuk style dan endpoint tile.

## Menjalankan secara lokal

Dari folder proyek, gunakan Node.js 22 atau lebih baru.

```sh
npm ci
npm run tiles
npm start
```

Buka `http://localhost:3000`. Build dengan data saat ini menghasilkan **74 tile MVT**. Browser menggunakan koneksi internet untuk memuat CrootJS dari jsDelivr dan peta dasar dari OpenFreeMap. Jika layanan peta dasar gagal dimuat, layer MVT lokal tetap bisa ditampilkan selama CrootJS berhasil dimuat.

### Endpoint

| URL | Respons |
| --- | --- |
| `/` | Halaman peta saat frontend disajikan oleh Express. |
| `/style.json` | Konfigurasi sumber dan gaya layer MapLibre. |
| `/tiles/{z}/{x}/{y}.pbf` | File biner MVT dengan tipe `application/vnd.mapbox-vector-tile`. |
| `/tiles/{z}/{x}/{y}.json` | Extent dan jumlah fitur pada layer yang ada di tile tersebut. |

Sebagai contoh, buka `http://localhost:3000/tiles/11/1635/1063.json`. Ringkasannya memuat extent `4096` dan keempat layer. Permintaan untuk tile yang tidak tersedia mengembalikan HTTP `404`.

## Deployment

### Backend di Render

Push proyek ke GitHub dengan menyertakan `data/`, `public/`, `scripts/`, `server.js`, `package.json`, `package-lock.json`, dan workflow GitHub Actions. Buat **Web Service** di Render dan sambungkan repositori. [Panduan Express di Render](https://render.com/docs/deploy-node-express-app)

| Pengaturan | Nilai |
| --- | --- |
| Runtime | `Node` |
| Build Command | `npm ci && npm run tiles` |
| Start Command | `npm start` |
| Variabel `MVT_HOST` | `0.0.0.0` |
| Variabel `MVT_PORT` | `10000` |

Setelah layanan aktif, buka `/tiles/11/1635/1063.json` pada URL Render untuk memeriksa bahwa tile sudah dihasilkan dan dapat diakses.

### Frontend di GitHub Pages

1. Di **Settings → Pages**, pilih **GitHub Actions** sebagai sumber publikasi.
2. Di **Settings → Secrets and variables → Actions → Variables**, buat repository variable `MVT_SERVER_URL` dan isi dengan URL dasar HTTPS dari Render, misalnya `https://peta-bandung.onrender.com`.
3. Di tab **Actions**, jalankan **Deploy frontend ke GitHub Pages** melalui **Run workflow**. Workflow menjalankan `npm run build:pages` dan memublikasikan hasilnya dari `dist/`. [Workflow proyek](../.github/workflows/pages.yml) · [Panduan GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

Repo bernama `peta-bandung` akan memakai alamat seperti `https://<username>.github.io/peta-bandung/`. Setelah halaman terbuka, klik salah satu fitur dan buka **Detail tile MVT** untuk mengecek bahwa data dari Render berhasil dimuat.

## Memperbarui data dan tampilan

- Ubah GeoJSON di [`data/`](../data/) lalu jalankan `npm run tiles`. Jika cakupan geografis berubah, perbarui `bounds` di [`public/style.json`](../public/style.json) sebelum membuat tile lagi.
- Atur warna dan bentuk layer lewat [`public/style.json`](../public/style.json). Kode antarmuka ada di [`public/`](../public/).
- Deploy ulang backend ketika data atau tile berubah. Jalankan kembali workflow GitHub Pages jika aset frontend atau `MVT_SERVER_URL` berubah.
