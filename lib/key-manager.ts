/**
 * lib/key-manager.ts
 * Pengelolaan Siklus Hidup Kunci Publik Ed25519 (Bagian B — Tugas 3 Kriptografi)
 *
 * Mendukung:
 *  - Pembangkitan pasangan kunci Ed25519 berversi (keyId)
 *  - Penyimpanan registri kunci publik dengan status ('aktif' | 'pensiun' | 'dicabut')
 *  - Rotasi kunci (kunci lama menjadi 'pensiun', kunci baru menjadi 'aktif')
 *  - Pencabutan kunci ('dicabut' / revoked) sehingga nota lama dari kunci kompromi ditolak
 */

import {
  bangkitkanPasanganKunciEd25519,
  KunciTidakValid,
  NAMA_ENV_ED25519_KID,
  NAMA_ENV_ED25519_PRIV,
  NAMA_ENV_ED25519_PUB,
  tandatanganiNotaEd25519,
  verifikasiNotaEd25519,
  type NotaBertandaTangan,
} from '@/lib/crypto';

export type StatusKunci = 'aktif' | 'pensiun' | 'dicabut';

export interface EntriKunciPublik {
  keyId: string;
  publicKeyPem: string;
  status: StatusKunci;
  dibuatPada: string;
  alasanCabut?: string;
}

export interface HasilVerifikasiDenganManajer {
  valid: boolean;
  keyId: string;
  statusKunci: StatusKunci | 'tidak_dikenal';
  alasan?: string;
}

export class ManajerKunciEd25519 {
  private registriPublik = new Map<string, EntriKunciPublik>();
  private kunciPrivatAktif = new Map<string, string>();
  private keyIdAktif: string | null = null;

  /**
   * Mendaftarkan pasangan kunci baru sebagai kunci aktif.
   */
  public daftarkanKunciBaru(keyId: string): EntriKunciPublik {
    const pasang = bangkitkanPasanganKunciEd25519(keyId);
    if (this.registriPublik.has(pasang.keyId)) {
      throw new KunciTidakValid(`keyId '${pasang.keyId}' sudah terdaftar`);
    }

    if (this.keyIdAktif) {
      const lama = this.registriPublik.get(this.keyIdAktif);
      if (lama && lama.status === 'aktif') {
        lama.status = 'pensiun';
      }
      this.kunciPrivatAktif.delete(this.keyIdAktif);
    }

    const entri: EntriKunciPublik = {
      keyId: pasang.keyId,
      publicKeyPem: pasang.publicKeyPem,
      status: 'aktif',
      dibuatPada: pasang.dibuatPada,
    };

    this.registriPublik.set(pasang.keyId, entri);
    this.kunciPrivatAktif.set(pasang.keyId, pasang.privateKeyPem);
    this.keyIdAktif = pasang.keyId;

    return { ...entri };
  }

  /**
   * Memuat kunci awal dari environment variable (jika tersedia) tanpa menyimpan kunci privat di repo.
   */
  public muatDariEnv(): boolean {
    const priv = process.env[NAMA_ENV_ED25519_PRIV];
    const pub = process.env[NAMA_ENV_ED25519_PUB];
    const kid = (process.env[NAMA_ENV_ED25519_KID] ?? 'aduri-ed25519-v1').trim();
    if (!priv || !pub) return false;

    this.registriPublik.set(kid, {
      keyId: kid,
      publicKeyPem: pub.replace(/\\n/g, '\n'),
      status: 'aktif',
      dibuatPada: new Date().toISOString(),
    });
    this.kunciPrivatAktif.set(kid, priv.replace(/\\n/g, '\n'));
    this.keyIdAktif = kid;
    return true;
  }

  /**
   * Merotasi kunci aktif ke keyId baru.
   * Kunci lama berubah status menjadi 'pensiun' (tetap bisa memverifikasi nota lama)
   * dan kunci privat lama dihapus dari memori penandatanganan aktif.
   */
  public rotasiKunci(keyIdBaru: string): EntriKunciPublik {
    return this.daftarkanKunciBaru(keyIdBaru);
  }

  /**
   * Mencabut (revoke) kunci tertentu karena kompromi atau kebijakan keamanan.
   * Seluruh nota yang ditandatangani dengan kunci ini akan langsung ditolak saat verifikasi.
   */
  public cabutKunci(keyId: string, alasan = 'Kunci dicabut oleh pengelola'): EntriKunciPublik {
    const entri = this.registriPublik.get(keyId);
    if (!entri) {
      throw new KunciTidakValid(`keyId '${keyId}' tidak ditemukan di registri`);
    }

    entri.status = 'dicabut';
    entri.alasanCabut = alasan;
    this.kunciPrivatAktif.delete(keyId);
    if (this.keyIdAktif === keyId) {
      this.keyIdAktif = null;
    }

    return { ...entri };
  }

  public getKeyIdAktif(): string | null {
    return this.keyIdAktif;
  }

  public daftarKunciPublik(): EntriKunciPublik[] {
    return Array.from(this.registriPublik.values()).map((e) => ({ ...e }));
  }

  /**
   * Menandatangani nota menggunakan kunci privat yang sedang berstatus 'aktif'.
   */
  public tandatanganiDenganKunciAktif<T extends Record<string, unknown>>(
    payload: T
  ): NotaBertandaTangan<T> {
    if (!this.keyIdAktif) {
      throw new KunciTidakValid('Tidak ada kunci Ed25519 aktif; lakukan pembangkitan/rotasi kunci');
    }

    const entri = this.registriPublik.get(this.keyIdAktif);
    const priv = this.kunciPrivatAktif.get(this.keyIdAktif);
    if (!entri || entri.status !== 'aktif' || !priv) {
      throw new KunciTidakValid('Kunci aktif tidak valid atau sudah dicabut');
    }

    return tandatanganiNotaEd25519(payload, priv, this.keyIdAktif);
  }

  /**
   * Memverifikasi nota berdasarkan keyId di registri kunci publik.
   * Fail-closed: kunci tidak dikenal atau berstatus 'dicabut' selalu ditolak.
   */
  public verifikasiNota(
    nota: Pick<NotaBertandaTangan, 'payload' | 'keyId' | 'tandaTangan'>
  ): HasilVerifikasiDenganManajer {
    const entri = this.registriPublik.get(nota.keyId);
    if (!entri) {
      return {
        valid: false,
        keyId: nota.keyId,
        statusKunci: 'tidak_dikenal',
        alasan: 'Key ID tidak terdaftar di registri publik ADuri',
      };
    }

    if (entri.status === 'dicabut') {
      return {
        valid: false,
        keyId: nota.keyId,
        statusKunci: 'dicabut',
        alasan: entri.alasanCabut ?? 'Kunci telah dicabut',
      };
    }

    const valid = verifikasiNotaEd25519(nota.payload, nota.tandaTangan, entri.publicKeyPem);
    return {
      valid,
      keyId: nota.keyId,
      statusKunci: entri.status,
      ...(valid ? {} : { alasan: 'Tanda tangan digital Ed25519 tidak cocok' }),
    };
  }
}

/**
 * Instance singleton server-side untuk layanan nota ADuri.
 * Jika env ED25519_PRIVATE_KEY tersedia maka dimuat otomatis.
 */
export const manajerKunciNota = new ManajerKunciEd25519();
manajerKunciNota.muatDariEnv();
