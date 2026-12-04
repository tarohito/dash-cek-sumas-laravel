# Standar Button Primary, Secondary & Penggunaan Ikon (Sumas UI)

Gunakan aturan ini secara konsisten pada semua halaman, toolbar, form, card, dan modal baru maupun yang dimodifikasi.

## 1. Bentuk & Gaya Dasar
- **Tinggi & Radius:** `h-10 px-5 rounded-full` untuk tombol utama/toolbar/modal (`h-8`/`h-9` untuk tombol kompak di dalam baris atau sub-bar), `text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 transition-all`.
- **Primary:** `bg-[#c28e62] hover:bg-[#b07d53] text-white`
- **Secondary:** `border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-slate-50 dark:hover:bg-zinc-700 text-slate-700 dark:text-zinc-200`
- **Danger:** `bg-rose-600 hover:bg-rose-700 text-white`
- **Di dalam Modal:** Wajib gunakan komponen `ModalButton` dari `src/components/AppModal.tsx`.

## 2. Kapan Memberi Ikon vs Tanpa Ikon

### Wajib BERI Ikon (`size={14}` atau `size={15}`, `className="shrink-0"`)
Gunakan ikon hanya ketika ikon membantu membedakan jenis aksi secara visual dalam sekali lihat:
1. **Aksi Tambah / Buat Baru di Top Toolbar & Section:** `Plus` (`Tambah Brand / Merk`, `Tambah SKU Produk`, `Tambah Pengguna`, `Generate Batch Baru`, `Tambah Bidang Atribut`).
2. **Transfer / Ekspor / Impor Berkas:** `Download` (`Unduh`, `Unduh Database`), `Upload` (`Pilih Berkas`).
3. **Sinkronisasi / Pemulihan / Pelepasan:** `RefreshCw` (`Segarkan Data`, `Segarkan`, `Muat Ulang`), `RotateCcw` (`Pulihkan Terpilih`, `Lepas dari Proyek`, `Muat Ulang Halaman`).
4. **Aksi Destruktif di Toolbar / Bulk Action Bar:** `Trash2` (`Kosongkan`, `Hapus Permanen`, `Hapus (N)`).
5. **Aksi Utilitas Spesifik & Toggle Visual:** `Sliders` (`Layout Tag`), `MapPin` (`Buka/Tutup Maps`), `FolderKanban` (`Alokasikan ke Proyek`), `ArrowRightLeft` (`Pindah Proyek`), `Copy`/`Check` (`Salin Sandi`/`Salin Pesan`), `KeyRound` (`Ganti Sandi`), `Sparkles` (`Acak Sandi`), `CheckCheck` (`Tandai semua`).

### Wajib TANPA Ikon (Teks Bersih)
Hindari ikon yang tidak menambah informasi dan justru membuat tombol terasa penuh:
1. **Navigasi & Pembatalan:** `Batal`, `Batal Ganti`, `Tutup`, `Kembali`, `Lanjut Edit`.
2. **Submit / Simpan Form Umum:** `Simpan`, `Simpan Perubahan`, `Simpan Pengaturan`, `Simpan Hak Akses`, `Simpan Kata Sandi`, `Simpan SKU`, `Perbarui SKU`, `Simpan Spesifikasi`, `Generate Batch`, `Buat Brand Sekarang`, `Masuk`, `Kirim Permohonan`.
3. **Konfirmasi Dialog Modal:** `Ya, Hapus`, `Ya, Hapus PIN`, `Ya, Kembalikan PIN`, `Suspend Batch`, `Pulihkan Batch`, `Hapus Selamanya`, `Lanjutkan`, `Gunakan Kategori Ini`. *(Ikon sudah tampil di header/banner modal.)*
4. **Utilitas Teks Ringan:** `Reset`, `Reset Default`, `Reset Peta`, `Uji Coba`, `Edit Data Brand`, `Edit SKU`.
5. **State Loading:** Gunakan spinner `isLoading` (`Loader2 animate-spin`) pada `ModalButton` atau `animate-spin` pada `RefreshCw` — jangan menambahkan ikon statis di samping teks loading.
