"""
Kelompok 3 - Tugas Mata Kuliah Kalkulus
Topik         : Trapezoidal Rule - Menghitung Jarak Kendaraan
Penyusun      : - Kirana Romana Putri (26101019)
                - Azka Dzikrullah Azhar (26101024)
Program Studi : Informatika
Instansi      : STTM AR. FACHRUDDIN
"""

import json
import sys


def trapezoidal_rule(t, v):
    """Menghitung estimasi integral tentu menggunakan Trapezoidal Rule."""
    if len(t) != len(v) or len(t) < 2:
        raise ValueError("Jumlah data waktu dan kecepatan harus sama (minimal 2 titik).")

    for i in range(len(t) - 1):
        if t[i + 1] <= t[i]:
            raise ValueError("Data waktu (t) harus terurut naik secara ketat tanpa nilai kembar.")

    luas_sub = []
    dt_list = []
    kumulatif = [0.0]
    total_jarak = 0.0

    for i in range(len(t) - 1):
        dt = t[i + 1] - t[i]
        luas = 0.5 * (v[i] + v[i + 1]) * dt
        dt_list.append(dt)
        luas_sub.append(luas)
        total_jarak += luas
        kumulatif.append(total_jarak)

    rentang_t = t[-1] - t[0]
    v_rata = total_jarak / rentang_t

    return {
        "python_version": sys.version.split()[0],
        "t": t,
        "v": v,
        "dt": dt_list,
        "luas_sub": luas_sub,
        "kumulatif": kumulatif,
        "total_jarak_m": total_jarak,
        "total_jarak_km": total_jarak / 1000.0,
        "rentang_t": rentang_t,
        "v_rata_ms": v_rata,
        "v_rata_kmh": v_rata * 3.6,
        "ada_negatif": any(val < 0 for val in v)
    }


def hitung_dari_input(teks_t, teks_v):
    """Parsing teks input koma menjadi list float lalu jalankan Trapezoidal Rule."""
    try:
        t = [float(x.strip()) for x in teks_t.split(",") if x.strip() != ""]
        v = [float(x.strip()) for x in teks_v.split(",") if x.strip() != ""]
    except ValueError:
        return json.dumps({
            "error": "Input harus berupa angka yang dipisahkan tanda koma (contoh: 0, 10, 20)."
        })

    try:
        hasil = trapezoidal_rule(t, v)
        return json.dumps({"ok": True, "data": hasil})
    except ValueError as e:
        return json.dumps({"error": str(e)})


def main():
    """Eksekusi langsung di terminal/CLI dengan data contoh bawaan."""
    t_contoh = [0, 10, 20, 30, 40, 50, 60]
    v_contoh = [0, 8, 15, 20, 20, 12, 0]
    hasil = trapezoidal_rule(t_contoh, v_contoh)

    print("=" * 64)
    print("  KELOMPOK 3 | TRAPEZOIDAL RULE - ESTIMASI JARAK KENDARAAN")
    print("  Kirana Romana Putri (26101019) & Azka Dzikrullah Azhar (26101024)")
    print("  Prodi Informatika - STTM AR. FACHRUDDIN | Kalkulus")
    print("=" * 64)
    print(f"{'Sub':<5} {'Selang (s)':<14} {'dt':>5} {'Luas (m)':>12} {'Kumulatif (m)':>16}")
    print("-" * 64)
    for i, luas in enumerate(hasil["luas_sub"]):
        selang = f"[{hasil['t'][i]}, {hasil['t'][i + 1]}]"
        print(
            f"L{i + 1:<4} {selang:<14} {hasil['dt'][i]:>5.1f} "
            f"{luas:>12.2f} {hasil['kumulatif'][i + 1]:>16.2f}"
        )
    print("-" * 64)
    print(f"Total Jarak Tempuh  : {hasil['total_jarak_m']:.2f} m ({hasil['total_jarak_km']:.3f} km)")
    print(f"Kecepatan Rata-rata : {hasil['v_rata_ms']:.2f} m/s ({hasil['v_rata_kmh']:.2f} km/jam)")


if __name__ == "__main__" and "pyodide" not in sys.modules:
    main()
