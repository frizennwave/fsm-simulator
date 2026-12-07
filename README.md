# FSM Simulator

Aplikasi web interaktif untuk mensimulasikan **DFA**, **NFA**, dan **ε-NFA** secara visual, satu simbol demi satu simbol. Proyek ini adalah clone dari [FSM Simulator](https://ivanzuzak.info/noam/webapps/fsm_simulator/) karya Ivan Zuzak dan Vedrana Jankovic, dibuat sebagai tugas project mata kuliah **Teori Bahasa dan Otomata**.

**Demo online:** _tambahkan link GitHub Pages / Vercel / Netlify di sini_

![Tampilan desktop](docs/web-1.png)

## Fitur

- **Input definisi mesin** lewat area teks (himpunan state, state awal, state akhir, alfabet, dan transisi), lengkap dengan validasi dan pesan error yang spesifik.
- **Generate acak** untuk DFA, NFA, dan ε-NFA.
- **Diagram transisi interaktif** (SVG):
  - lingkaran untuk state, lingkaran ganda untuk state akhir, dan panah masuk untuk state awal;
  - panah transisi berlabel simbol input (simbol dengan tujuan yang sama digabung, misalnya `a,b`), termasuk self-loop dan transisi ε.
- **Simulator string**:
  - kolom input string uji, serta tombol string acak, string diterima, dan string ditolak;
  - tombol **Start**, **Reset**, **Step backward**, **Step forward**, dan **Run all**;
  - state yang sedang aktif diwarnai kuning, dan pada akhir string muncul status **ACCEPTED** atau **REJECTED**;
  - pintasan keyboard: panah kanan untuk maju dan panah kiri untuk mundur.
- **Mendukung NFA dan ε-NFA**: beberapa state bisa aktif sekaligus, dan ε-closure dihitung otomatis.
- **Responsif**: nyaman dipakai di desktop, tablet, dan HP. Mode terang dan gelap mengikuti pengaturan perangkat.

Desktop

<img src="docs/web-1.png" alt="Tampilan desktop saat simulasi" width="560">
<img src="docs/web-2.png" alt="Tampilan desktop saat simulasi" width="560">


Mobile

<img src="docs/mobile.png" alt="Tampilan mobile" width="240">

## Format definisi mesin

Definisi ditulis dalam lima blok. Setiap nama state dan simbol harus alfanumerik, dan simbol tidak boleh sama dengan nama state.

```text
#states
s0
s1
s2
#initial
s0
#accepting
s2
#alphabet
a
b
#transitions
s0:a>s0,s1
s0:b>s0
s1:b>s2
s2:$>s0
```

| Blok | Isi |
| --- | --- |
| `#states` | Daftar state, satu per baris |
| `#initial` | Tepat satu state awal |
| `#accepting` | Daftar state akhir (boleh kosong) |
| `#alphabet` | Daftar simbol input, satu per baris |
| `#transitions` | Satu transisi per baris dengan format `stateA:simbol>stateB,stateC` |

Simbol `$` dipakai untuk **ε** (string kosong) pada transisi, dan tidak ditulis di `#alphabet`. Transisi yang tidak didefinisikan dianggap menuju _dead state_, sehingga string ditolak.

## Cara menggunakan

1. Tulis definisi mesin di panel **Definisi mesin**, atau klik salah satu tombol **Generate acak**. Lalu klik **Buat automaton**.
2. Ketik string uji di panel **Simulasi string**, atau gunakan tombol string acak, diterima, dan ditolak. Untuk simbol yang lebih dari satu karakter, pisahkan dengan spasi.
3. Klik **Start**, lalu gunakan **Step forward** dan **Step backward** untuk menelusuri string. **Run all** langsung menjalankan sampai akhir.
4. Perhatikan node berwarna kuning di diagram. Di akhir string, status **ACCEPTED** atau **REJECTED** ditampilkan.

## Cara kerja singkat

Simulasi menyimpan _himpunan_ state aktif, bukan satu state, sehingga DFA, NFA, dan ε-NFA ditangani dengan algoritma yang sama:

1. Himpunan awal adalah **ε-closure** dari state awal.
2. Untuk tiap simbol, kumpulkan semua state tujuan dari seluruh state aktif, lalu ambil ε-closure-nya.
3. String **diterima** jika setelah simbol terakhir ada minimal satu state akhir di himpunan aktif.

Riwayat himpunan state disimpan di setiap langkah, sehingga **Step backward** cukup memundurkan indeks tanpa menghitung ulang. Posisi state pada diagram dihitung melingkar, dan transisi digambar sebagai kurva Bézier.

## Struktur proyek

```text
fsm-simulator/
├── index.html          # Aplikasi (HTML, CSS, dan JavaScript dalam satu file)
├── assets/
│   ├── favicon.svg
│   └── apple-touch-icon.png
├── docs/               # Screenshot untuk README
└── README.md
```

## Menjalankan secara lokal

Tidak ada proses build dan tidak ada dependensi. Buka `index.html` langsung di browser, atau jalankan server statis:

```bash
python3 -m http.server 8080
# lalu buka http://localhost:8080
```

Font **Poppins** dan **JetBrains Mono** dimuat dari Google Fonts, jadi perlu koneksi internet. Tanpa koneksi, aplikasi memakai font bawaan sistem dan tetap berfungsi.

## Deploy

**GitHub Pages**

1. Unggah semua file proyek ke repositori GitHub.
2. Buka **Settings → Pages**, pilih **Source: Deploy from a branch**, lalu pilih branch `main` dan folder `/ (root)`.
3. Setelah satu atau dua menit, situs tersedia di `https://<username>.github.io/<nama-repo>/`.

**Netlify / Vercel:** hubungkan repositori, atau seret folder proyek. Tidak ada build command, dan direktori publiknya adalah root.

## Teknologi

HTML, CSS, dan JavaScript murni tanpa framework atau library. Diagram digambar langsung dengan SVG.

## Kredit

Terinspirasi dari [FSM Simulator](https://ivanzuzak.info/noam/webapps/fsm_simulator/) oleh Ivan Zuzak dan Vedrana Jankovic (dibangun di atas [noam](https://github.com/ivanzuzak/noam)). Kode pada repositori ini ditulis ulang dari nol untuk keperluan tugas.
