# Prompt untuk Antigravity: LoginScreen Kalindo Scan

Rapikan tampilan `LoginScreen.tsx` agar profesional. Pertahankan bentuk dan teks dari screenshot terlampir. Teknologi: React + TypeScript, Tailwind CSS, lucide-react. Jangan ubah logika login, props, atau pesan error.

## Latar
Gradasi atas ke bawah `#1553DA` → `#1540A8` (45%) → `#050F2E`. Dekorasi garis tipis transparan (opacity 9–12%): kubus isometrik, lengkung putus-putus, tumpukan kardus di bawah. Font Inter.

## Susunan (acuan mobile 390 × 844)
1. Kotak ikon `Monitor` 60px, radius 18px, putih transparan.
2. "Kalindo Scan" 32px tebal 800, kata "Scan" warna `#C4DAFF`.
3. "Warehouse Management System" 15px tebal 600.
4. Kartu `#F5F7FB`, radius 28px, di tengah ruang tersisa:
   - "Selamat Datang" (21px, 700)
   - "Silakan masuk untuk mengakses sistem gudang" (14px)
   - Tombol pil "Login dengan Google", 54px, `#1765D6`, logo Google di lingkaran putih
   - Pemisah bertuliskan "SECURE SYSTEM"
   - Tombol pil putih "Login Admin Panel" dengan ikon `Shield`, 50px
   - "By signing in, you agree to the internal Warehouse Safety Protocols and Data Privacy Policy."
5. Footer "Kalindo Scan © 2026".

## Lainnya
- Tinggi `min-h-dvh`, bisa di-scroll di layar pendek.
- Tombol punya status hover, fokus, loading, dan disabled.
- Di desktop, kartu tetap di tengah dengan lebar maksimal 400px.
