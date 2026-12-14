# FSM Simulator

Aplikasi web interaktif untuk mensimulasikan **DFA**, **NFA**, **ε-NFA**, **PDA** (Pushdown Automata), dan **Turing Machine** secara visual, langkah demi langkah. Proyek ini adalah clone dari [FSM Simulator](https://ivanzuzak.info/noam/webapps/fsm_simulator/) karya Ivan Zuzak dan Vedrana Jankovic, dibuat sebagai tugas project mata kuliah **Teori Bahasa dan Otomata**.

**Demo online:** _https://fsm-simulator-rosy.vercel.app/_

<p align="center">
  <img src="./docs/demo.gif" alt="Tampilan desktop" width="100%">
</p>

## Fitur

- **Input definisi mesin** lewat area teks (himpunan state, state awal, state akhir, alfabet, dan transisi), lengkap dengan validasi dan pesan error yang spesifik.
- **Tiga mode mesin** lewat tab: **DFA / NFA** (termasuk ε-NFA), **PDA**, dan **Turing Machine**. Tiap mode punya format definisi dan contoh sendiri.
- **Generate acak** untuk DFA, NFA, dan ε-NFA, serta contoh siap pakai untuk PDA (aⁿbⁿ, palindrom genap) dan Turing Machine (increment biner, aⁿbⁿ).
- **Diagram transisi interaktif** (SVG):
  - lingkaran untuk state, lingkaran ganda untuk state akhir, dan panah masuk berlabel `start` untuk state awal, yang selalu digambar dari sisi yang kosong sehingga tidak menabrak garis lain;
  - panah transisi berlabel simbol input (simbol dengan tujuan yang sama digabung, misalnya `a,b`), termasuk self-loop dan transisi ε.
- **Simulator string**:
  - kolom input string uji, serta tombol string acak, string diterima, dan string ditolak;
  - tombol **Start**, **Reset**, **Step backward**, **Step forward**, dan **Run all**;
  - state yang sedang aktif diwarnai kuning, dan pada akhir string muncul status **ACCEPTED** atau **REJECTED**;
  - pintasan keyboard: panah kanan untuk maju dan panah kiri untuk mundur.
- **NFA dan ε-NFA**: beberapa state bisa aktif sekaligus, dan ε-closure dihitung otomatis.
- **PDA**: konfigurasi (state dan isi stack) ditampilkan di setiap langkah, mendukung nondeterminisme, ε-move, dan penerimaan lewat state akhir atau stack kosong.
- **Turing Machine**: pita dua arah dengan kepala baca yang disorot, berhenti saat mencapai state akhir atau tidak ada transisi, dengan batas 2000 langkah untuk mencegah loop tak hingga.
- **Responsif**: nyaman dipakai di desktop, tablet, dan HP. Mode terang dan gelap mengikuti pengaturan perangkat.

### Desktop

<img src="docs/web-1.png" alt="Tampilan desktop saat simulasi" width="100%">
<img src="docs/web-2.png" alt="Tampilan desktop saat simulasi" width="100%">


### Mobile

<img src="docs/mobile.png" alt="Tampilan mobile" width="360">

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

## Format PDA

Sama seperti mesin biasa, ditambah blok `#stack` (simbol stack, satu karakter), `#bottom` (simbol dasar stack), dan opsional `#mode` (`final` atau `empty`, default `final`).

```text
#states
q0
q1
q2
#initial
q0
#accepting
q2
#alphabet
a
b
#stack
A
Z
#bottom
Z
#transitions
q0:a,Z>q0,AZ
q0:a,A>q0,AA
q0:b,A>q1,$
q1:b,A>q1,$
q0:$,Z>q2,Z
q1:$,Z>q2,Z
```

Format transisi: `dari:baca,pop>ke,push`. Contoh `q0:a,Z>q1,AZ` berarti di q0 baca `a`, pop `Z`, pindah ke q1, lalu push `AZ` (huruf pertama menjadi puncak stack). Simbol `$` berarti ε (tidak membaca input, tidak melakukan pop, atau tidak melakukan push).

## Format Turing Machine

Blok `#states`, `#initial`, `#accepting`, `#alphabet`, dan opsional `#blank` (default `_`).

```text
#states
q0
q1
qacc
#initial
q0
#accepting
qacc
#alphabet
0
1
#blank
_
#transitions
q0:0>q0,0,R
q0:1>q0,1,R
q0:_>q1,_,L
q1:1>q1,0,L
q1:0>qacc,1,S
q1:_>qacc,1,S
```

Format transisi: `dari:baca>ke,tulis,gerak`, dengan gerak `L` (kiri), `R` (kanan), atau `S` (diam). Mesin harus deterministik. Mesin **diterima** jika berhenti di state akhir, dan **ditolak** jika berhenti karena tidak ada transisi. String input menjadi isi awal pita, dan kepala baca mulai dari simbol pertama.

## Cara menggunakan

1. Tulis definisi mesin di panel **Definisi mesin**, atau klik salah satu tombol **Generate acak**. Lalu klik **Buat automaton**.
2. Ketik string uji di panel **Simulasi string**, atau gunakan tombol string acak, diterima, dan ditolak. Untuk simbol yang lebih dari satu karakter, pisahkan dengan spasi.
3. Klik **Start**, lalu gunakan **Step forward** dan **Step backward** untuk menelusuri string. **Run all** langsung menjalankan sampai akhir.
4. Perhatikan node berwarna kuning di diagram. Di akhir string, status **ACCEPTED** atau **REJECTED** ditampilkan.

## Cara kerja singkat

**DFA / NFA / ε-NFA.** Simulasi menyimpan _himpunan_ state aktif, bukan satu state, sehingga ketiganya ditangani dengan algoritma yang sama:

1. Himpunan awal adalah **ε-closure** dari state awal.
2. Untuk tiap simbol, kumpulkan semua state tujuan dari seluruh state aktif, lalu ambil ε-closure-nya.
3. String **diterima** jika setelah simbol terakhir ada minimal satu state akhir di himpunan aktif.

**PDA.** Himpunan state diganti himpunan _konfigurasi_ (state, isi stack). Setiap langkah mengikuti semua transisi yang cocok dengan simbol input dan puncak stack, lalu menutupnya dengan ε-move. Penutupan dibatasi 400 konfigurasi dan tinggi stack 40 agar tidak berputar tanpa henti.

**Turing Machine.** Satu langkah simulasi adalah satu transisi (tulis, geser, ganti state), bukan satu simbol input.

Riwayat konfigurasi disimpan di setiap langkah, sehingga **Step backward** cukup memundurkan indeks tanpa menghitung ulang. State disusun melingkar dengan urutan yang dicari agar garis yang saling berpotongan seminimal mungkin (brute force untuk hingga 8 state). Transisi dua arah digambar sebagai dua kurva terpisah, garis yang menabrak state lain dibelokkan, dan self-loop serta panah start ditempatkan di sudut yang kosong.

## Struktur proyek

```text
fsm-simulator/
├── index.html          # Struktur halaman
├── css/
│   └── style.css       # Seluruh gaya tampilan (tema terang/gelap, responsif)
├── js/
│   └── app.js          # Logika: parser, simulator FA/PDA/TM, dan penggambar diagram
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

## Kredit

Terinspirasi dari [FSM Simulator](https://ivanzuzak.info/noam/webapps/fsm_simulator/) oleh Ivan Zuzak dan Vedrana Jankovic (dibangun di atas [noam](https://github.com/ivanzuzak/noam)). Kode pada repositori ini ditulis ulang dari nol untuk keperluan tugas.
