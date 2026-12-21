# Setup Database Bersama (PostgreSQL / Supabase)

Project ini pakai **satu database PostgreSQL online** yang dipakai bareng
semua anggota tim. Jadi pesanan, transaksi, dan ulasan yang dibuat siapa pun
langsung kelihatan di laptop yang lain.

> Dulu pakai SQLite (`prisma/dev.db`). File itu cuma ada di laptop masing-masing
> dan nggak ikut ke Git, makanya data tiap orang beda-beda.

---

## A. Sekali saja (satu orang yang bikin database)

1. Daftar gratis di <https://supabase.com>, lalu buat project baru.
   Pilih region **Southeast Asia (Singapore)** dan **catat password database**
   yang kamu buat (nggak bisa dilihat lagi, cuma bisa di-reset).
2. Di dashboard project, klik tombol **Connect** di bagian atas.
   Pilih tab **ORMs → Prisma** atau bagian **Session pooler** (port **5432**).
   Bentuk URL-nya kira-kira:
   ```
   postgresql://postgres.abcdefghijkl:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
   ```
   - **Jangan** pakai *Direct connection* (`db.xxxx.supabase.co`): itu cuma bisa
     lewat IPv6, dan kebanyakan WiFi rumah/kampus nggak support.
   - **Jangan** pakai *Transaction pooler* (port 6543): itu butuh setting tambahan
     dan `prisma migrate` nggak jalan di situ.
3. Ganti `[YOUR-PASSWORD]` dengan password database tadi, lalu tempel ke `.env`
   dengan tambahan `?connection_limit=5` di akhir:
   ```
   DATABASE_URL="postgresql://postgres.abcdefghijkl:PASSWORD@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?connection_limit=5"
   ```
   Kalau password-nya ada karakter khusus (`@ # / ? %` dll), ganti dulu
   password-nya di Supabase (**Project Settings → Database → Reset password**)
   pakai huruf dan angka saja, biar URL-nya nggak rusak.
4. Matikan `npm run dev` kalau lagi jalan, lalu:
   ```
   npx prisma generate
   npx prisma migrate deploy
   ```
5. Isi datanya, **pilih salah satu**:
   - Salin data lama dari SQLite (`prisma/dev.db` yang datanya paling lengkap):
     ```
     npx tsx scripts/sqlite-to-postgres.ts
     ```
   - Atau mulai dari data contoh:
     ```
     npx prisma db seed
     ```
6. Kirim isi `DATABASE_URL` ke anggota tim lewat **chat pribadi**.
   Jangan di-commit ke Git, dan jangan ditaruh di grup publik.

## B. Anggota tim lainnya

1. `git pull`
2. Ganti `DATABASE_URL` di `.env` dengan URL yang dikirim tadi.
   **Cek juga `.env.local`**: kalau di situ masih ada `DATABASE_URL="file:./dev.db"`,
   hapus atau kasih `#` di depannya. Next.js ngutamain `.env.local`, jadi baris itu
   bakal nimpa URL Supabase dan web jadi error
   `the URL must start with the protocol postgresql://`.
3. Matikan `npm run dev`, lalu jalankan:
   ```
   npm install
   npx prisma generate
   npm run dev
   ```

Nggak perlu `migrate` atau `seed` lagi, karena tabel dan datanya udah ada di Supabase.

---

## Aturan penting

- **Jangan jalankan `npx prisma migrate dev` atau `prisma migrate reset`**
  ke database bersama. Perintah itu bisa menghapus **semua data tim**.
  Kalau ada perubahan schema, satu orang bikin file migrasinya, commit,
  lalu jalankan `npx prisma migrate deploy`.
- Kalau `prisma generate` error `EPERM ... query_engine-windows.dll.node`,
  artinya `npm run dev` masih jalan. Matikan dulu, lalu ulangi.
- Upload file (desain, bukti bayar) yang masih disimpan di `public/uploads/`
  tetap cuma ada di laptop yang meng-upload. Biar semua orang bisa lihat,
  isi kredensial Cloudinary di `.env` (lihat `.env.example`).
