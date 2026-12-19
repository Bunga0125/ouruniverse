OUR LITTLE UNIVERSE ♡
=====================

Tanggal jadian: 12 April 2025
Desain: soft pink, cream, minimalis
Akses: dua akun pribadi dari HP masing-masing

FITUR
-----
- Login email + password melalui Firebase Authentication
- Penghitung waktu hubungan real-time
- Upload dan hapus foto/video bersama
- Profil kamu dan pacar: nama, panggilan, tanggal lahir,
  makanan/minuman/warna/lagu/film favorit, hobi, likes,
  dislikes, impian, dan love language
- Profil bisa diedit langsung dari website
- Our Little Things: tambah/hapus fakta pasangan
- Love Letters: tambah/hapus surat
- Our Timeline: tambah/hapus momen
- Our Songs: upload/hapus lagu, play/pause, next/previous, seek

SETUP FIREBASE (WAJIB AGAR BISA DIPAKAI BERDUA)
------------------------------------------------
1. Buka https://console.firebase.google.com/ lalu buat project.
2. Tambahkan Web App (ikon </>) dan salin Firebase config.
3. Isi js/firebase-config.js dengan konfigurasi dari Firebase.
   Storage bucket umumnya terlihat di Firebase Console; gunakan nilai
   persis yang diberikan, jangan menebak nama bucket.
4. Authentication > Sign-in method: aktifkan Email/Password.
5. Authentication > Users: buat dua akun email kalian secara manual.
   Website tidak menyediakan pendaftaran publik.
6. Salin UID kedua akun dari Authentication > Users.
7. Firestore Database: buat database.
8. Di Firestore Rules, tempel firestore.rules. Ganti UID_KAMU dan
   UID_PACAR dengan UID asli kalian, lalu Publish.
9. Storage: aktifkan Firebase Storage.
10. Di Storage Rules, tempel storage.rules. Ganti kedua UID placeholder,
    lalu Publish.
11. Deploy website ke HTTPS hosting seperti Firebase Hosting, Netlify,
    atau Vercel. Untuk tes lokal, jalankan melalui Live Server.

KEAMANAN
--------
- Jangan gunakan password bersama yang ditulis di JavaScript.
  Login menggunakan Firebase Authentication.
- Rules yang disediakan membatasi akses ke dua UID akun kalian.
- Jangan pernah menaruh service-account private key di website.
- Tambahkan domain hosting ke Authentication > Settings > Authorized domains.
- Gunakan password yang kuat dan jangan bagikan akun.
- File yang diunggah memakai kuota Storage Firebase; perhatikan batas
  dan biaya paket Firebase yang sedang digunakan.

CATATAN
-------
- Semua profil, surat, timeline, fakta, foto/video, dan lagu tersimpan
  online di project Firebase yang sama sehingga kedua akun melihat data sama.
- Pemutaran musik tidak autoplay karena kebijakan browser HP.
- Website ini adalah template frontend; konfigurasi Firebase dan deploy
  harus diselesaikan oleh pemilik project sebelum online.
