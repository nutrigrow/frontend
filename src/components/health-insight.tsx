import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  CHI_RULES,
  SOURCES,
  getLocalISODate,
  getBabyAgeMonths,
  INSIGHT_DISCLAIMER,
  getBreastfeedingFluidTarget,
  type ContextualInsight,
  type InsightActionType,
  type InsightCategory,
  type InsightFieldKey,
  type ApiHealthLog,
  type FieldPeriod,
  type RuleId,
} from '../services/healthLog.service'
import { childrenService } from '../services/children.service'
import iconClose from '../assets/icons/icon-close.svg'

// ─── Tipe data insight ────────────────────────────────────────────────────────
export type RoleType = 'teen' | 'pregnant' | 'breastfeeding'
export type StatusLevel = 'safe' | 'caution' | 'danger' | 'info'
export type FieldInsights = Partial<Record<InsightFieldKey, ContextualInsight>>
type InsightAction = { type: InsightActionType; label: string }
type HistoryState = 'ok' | 'flag' | 'missing'

// ═══ ATURAN CHI: nilai ambang dan fungsi, berurutan sesuai ID aturan ═══

// ─── Bagian A: Target harian dan ketentuan umum ──────────────────────────────

/** CHI-01 s.d. CHI-03 · Target tidur dan batas tidur rendah per peran (jam per 24 jam). */
const SLEEP_RULES: Record<RoleType, { target: number; low: number }> = {
  pregnant: { target: 8, low: 6 },      // CHI-01: Buku KIA, malam 6–7 jam + siang 1–2 jam
  breastfeeding: { target: 7, low: 6 }, // CHI-02: dewasa ≥ 7 jam (AASM), boleh terpecah siang–malam
  teen: { target: 8, low: 7 },          // CHI-03: remaja 8–10 jam (AASM), < 7 jam tidak dianjurkan (NSF)
}
const KIA_SLEEP_PREGNANT = 'tidur malam 6–7 jam dan tidur siang 1–2 jam'

/** CHI-04 · Ibu hamil: target kartu 10 gelas, batas cukup 8 gelas (KIA 8–12 gelas). */
const PREGNANT_FLUID = { target: 10, min: 8 }
const KIA_FLUID_PREGNANT = 'minum air putih 8–12 gelas per hari'

/** CHI-05 · Ibu menyusui: 14 gelas (bayi 0–6 bulan) / 12 gelas (6–12 bulan), lihat getBreastfeedingFluidTarget. */

/** CHI-06 · Remaja putri: 8 gelas ≈ 2 liter (AKG 2019: 2.100–2.150 mL). */
const TEEN_FLUID = { target: 8, min: 8 }

/** CHI-04 s.d. CHI-06 · Target kartu dan batas cukup cairan per peran. */
export const getFluidTargets = (role: RoleType, babyAgeMonths: number | null): { target: number; min: number } => {
  if (role === 'pregnant') return PREGNANT_FLUID
  if (role === 'breastfeeding') { const target = getBreastfeedingFluidTarget(babyAgeMonths); return { target, min: target } }
  return TEEN_FLUID
}

/** CHI-07 · Menyusui langsung + memerah ASI dihitung bersama, minimal 8 sesi per hari. */
export const BREASTFEEDING_MIN_SESSIONS = 8
const KIA_BREASTFEEDING = 'menyusui sesering mungkin, 8–12 kali sehari atau lebih'

/** CHI-08 · Segera Konsultasi hanya untuk mood negatif 14 hari (CHI-17) atau mood negatif + tidur < 6 jam (CHI-21). */
const CONSULT_ACTION: InsightAction = { type: 'consult', label: 'Konsultasi via Tele-Consultation' }
const ASK_MIDWIFE = 'Bila sulit dipenuhi, tanyakan ke bidan atau kader posyandu.'

/** CHI-09 · Disclaimer di setiap insight. */
const FIELD_DISCLAIMER = INSIGHT_DISCLAIMER

/** CHI-10 · Periode bawaan 7 hari; insight gabungan min. 3 catatan; mood berkepanjangan selalu dari 14 hari terakhir. */
export const DEFAULT_PERIOD: FieldPeriod = 'week'
const MIN_LOGS_FOR_COMBINED = 3
const PERSISTENT_MOOD_DAYS = 14

export const PERIOD_LABELS: Record<FieldPeriod, string> = {
  week: '7 Hari Terakhir',
  '15days': '15 Hari Terakhir',
  month: '30 Hari Terakhir',
  all: 'Seluruh Riwayat',
  custom: 'Rentang Kustom',
}
const PERIOD_DAYS: Record<'week' | '15days' | 'month', number> = { week: 7, '15days': 15, month: 30 }

// ─── Warna status dan label per peran ─────────────────────────────────────────
export const STATUS_COLORS: Record<StatusLevel, {
  bg: string
  border: string
  badgeBg: string
  badgeText: string
  badgeBorder: string
  accent: string
}> = {
  safe: { bg: '#E8F5E9', border: '#C8E6C9', badgeBg: '#F1F8E9', badgeText: '#2E7D32', badgeBorder: '#A5D6A7', accent: '#4CAF50' },
  caution: { bg: '#FFF8E1', border: '#FFE082', badgeBg: '#FFFDE7', badgeText: '#F57F17', badgeBorder: '#FFD54F', accent: '#FFA726' },
  danger: { bg: '#FFEBEE', border: '#FFCDD2', badgeBg: '#FFEBEE', badgeText: '#C62828', badgeBorder: '#EF9A9A', accent: '#EF5350' },
  info: { bg: '#E3F2FD', border: '#BBDEFB', badgeBg: '#E3F2FD', badgeText: '#1565C0', badgeBorder: '#90CAF9', accent: '#42A5F5' },
}

const ROLE_LABELS: Record<RoleType, string> = { teen: 'Remaja Putri', pregnant: 'Ibu Hamil', breastfeeding: 'Ibu Menyusui' }

const ROLE_SUPPLEMENT_LABEL: Record<RoleType, string> = {
  teen: 'Tablet Tambah Darah (TTD)',
  pregnant: 'TTD/MMS Kehamilan',
  breastfeeding: 'TTD Ibu Menyusui',
}

// ─── Fungsi bantu tanggal, periode, dan angka ────────────────────────────────────
const HARI_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

const shiftISODate = (iso: string, days: number): string => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** Selisih hari kalender dari `fromIso` ke `toIso` (YYYY-MM-DD). */
const dayDiff = (fromIso: string, toIso: string): number => {
  const [fy, fm, fd] = fromIso.split('-').map(Number)
  const [ty, tm, td] = toIso.split('-').map(Number)
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000)
}

const historyLabel = (iso: string): string =>
  `${HARI_ID[new Date(iso + 'T00:00:00Z').getUTCDay()]}, ${iso}`

/** CHI-10 · Catatan pada periode terpilih, terbaru dulu. "7 Hari Terakhir" = hari ini dan 6 hari ke belakang. */
const filterLogsByPeriod = (logs: ApiHealthLog[], period: FieldPeriod, customStart?: string, customEnd?: string): ApiHealthLog[] => {
  const newestFirst = [...logs].sort((a, b) => b.date.localeCompare(a.date))
  if (period === 'all') return newestFirst
  if (period === 'custom') {
    if (!customStart || !customEnd) return newestFirst
    return newestFirst.filter(l => l.date >= customStart && l.date <= customEnd)
  }
  const today = getLocalISODate()
  const cutoff = shiftISODate(today, -(PERIOD_DAYS[period] - 1))
  return newestFirst.filter(l => l.date >= cutoff && l.date <= today)
}

const periodText = (period: FieldPeriod, customStart?: string, customEnd?: string): string =>
  period === 'custom' ? `rentang ${customStart} s/d ${customEnd}` : PERIOD_LABELS[period]

/** Tanggal akhir periode: akhir rentang kustom, atau hari ini. */
const periodEndISO = (period: FieldPeriod, customStart?: string, customEnd?: string): string =>
  period === 'custom' && customStart && customEnd ? customEnd : getLocalISODate()

const average = (values: number[]): number =>
  values.length === 0 ? 0 : values.reduce((s, v) => s + v, 0) / values.length

const round1 = (v: number) => Math.round(v * 10) / 10

/** CHI-10 · Kartu field tanpa catatan pada periode terpilih → Cek Data (bukan rata-rata 0). */
const emptyFieldInsight = (
  id: string,
  field: InsightFieldKey,
  label: string,
  period: FieldPeriod,
  customStart?: string,
  customEnd?: string,
): ContextualInsight => {
  const periodLabel = periodText(period, customStart, customEnd)
  const title = `Belum Ada Catatan ${label}`
  return {
    id: `${id}-${period}-empty`,
    fields: [field],
    category: 'Cek Data',
    status: 'info',
    title,
    message: `Belum ada catatan ${label.toLowerCase()} pada ${periodLabel}. Tambahkan catatan agar pola dapat dilihat.`,
    based_on: [],
    action: { type: 'log', label: 'Catat Sekarang' },
    disclaimer: FIELD_DISCLAIMER,
    detail: {
      title,
      pattern_summary: `Tidak ada catatan ${label.toLowerCase()} pada ${periodLabel}.`,
      period: periodLabel,
      data_used: [`Periode: ${periodLabel}`, 'Total catatan: 0 hari'],
      history: [],
      reason: 'Insight belum dapat dibentuk karena tidak ada catatan pada periode yang dipilih.',
      action_text: 'Tambahkan catatan harian, atau pilih periode lain yang memiliki catatan.',
      disclaimer: FIELD_DISCLAIMER,
      rules: ['CHI-10'],
    },
  }
}

// ═══ Bagian B: insight per indikator (CHI-11 s.d. CHI-20) ═══

// ─── CHI-11 s.d. CHI-14 · Suplemen ────────────────────────────────────────────
/** CHI-11 · Ibu hamil: setiap hari; ≥ 85% (maks. 1 hari terlewat per 7 hari) = Perkembangan Baik. */
const PREGNANT_SUPPLEMENT_GOOD_PCT = 85
/** CHI-12 · Remaja putri: 1 TTD per minggu; semua minggu yang tercatat harus terpenuhi. */
const TEEN_SUPPLEMENT_GOOD_PCT = 100
/** CHI-13 · Ibu menyusui: TTD harian seperti ibu hamil; ≥ 85% = Perkembangan Baik. */
const BREASTFEEDING_SUPPLEMENT_GOOD_PCT = 85
/** CHI-11 · Tips minum TTD dari Buku KIA (hlm. PDF 4–5). */
const KIA_TTD_TIPS = 'minum TTD setiap hari, sebaiknya malam hari sebelum tidur untuk mengurangi mual, bersama makanan atau minuman yang mengandung vitamin C, dan tidak bersamaan dengan teh, kopi, susu, atau obat maag'

type SupplementCompliance = {
  /** Satuan hitung: harian (ibu hamil, ibu menyusui) atau mingguan (remaja putri) */
  unit: 'hari' | 'minggu'
  taken: number
  total: number
  pct: number
  /** Ambang Perkembangan Baik; di bawahnya Perlu Diperhatikan (CHI-14, CHI-22) */
  goodPct: number
  /** Kalimat anjuran untuk teks insight */
  goalText: string
  rule: RuleId
}

/** CHI-11 s.d. CHI-13 · Kepatuhan suplemen; remaja dihitung per minggu, minggu tanpa catatan tidak dihitung terlewat. */
const getSupplementCompliance = (logs: ApiHealthLog[], role: RoleType, endIso: string): SupplementCompliance => {
  // CHI-12 · Remaja putri (mingguan)
  if (role === 'teen') {
    const weeks = new Map<number, boolean>()
    logs.forEach(l => {
      const idx = Math.floor(dayDiff(l.date, endIso) / 7)
      weeks.set(idx, (weeks.get(idx) ?? false) || l.took_supplement)
    })
    const total = weeks.size
    const taken = Array.from(weeks.values()).filter(Boolean).length
    return {
      unit: 'minggu', taken, total,
      pct: total > 0 ? Math.round((taken / total) * 100) : 0,
      goodPct: TEEN_SUPPLEMENT_GOOD_PCT,
      goalText: '1 tablet TTD setiap minggu',
      rule: 'CHI-12',
    }
  }

  // CHI-11 (ibu hamil) dan CHI-13 (ibu menyusui) · harian
  const total = logs.length
  const taken = logs.filter(l => l.took_supplement).length
  const pct = total > 0 ? Math.round((taken / total) * 100) : 0
  const goodPct = role === 'pregnant' ? PREGNANT_SUPPLEMENT_GOOD_PCT : BREASTFEEDING_SUPPLEMENT_GOOD_PCT
  return {
    unit: 'hari', taken, total, pct, goodPct,
    goalText: `setiap hari (paling banyak 1 hari terlewat per 7 hari, ≥ ${goodPct}%)`,
    rule: role === 'pregnant' ? 'CHI-11' : 'CHI-13',
  }
}

/** Teks konteks dan tips suplemen per peran (CHI-11 s.d. CHI-13). */
const SUPPLEMENT_TEXT: Record<RoleType, { context: string; tips: string }> = {
  pregnant: {
    context: 'Buku KIA menganjurkan TTD atau MMS diminum setiap hari selama kehamilan.',
    tips: `Sesuai Buku KIA, ${KIA_TTD_TIPS}.`,
  },
  teen: {
    context: 'Program TTD remaja putri Kemenkes menganjurkan 1 tablet setiap minggu.',
    tips: 'Pilih satu hari yang sama setiap minggu untuk minum TTD dan aktifkan pengingat di ponsel.',
  },
  breastfeeding: {
    context: 'Buku KIA menganjurkan ibu setelah melahirkan minum TTD untuk mencegah anemia; WHO menganjurkan zat besi selama 6–12 minggu setelah melahirkan.',
    tips: 'Minum TTD bersama makanan atau minuman yang mengandung vitamin C, dan tanyakan ke bidan sampai kapan TTD perlu diminum.',
  },
}

function getSupplementInsight(logs: ApiHealthLog[], role: RoleType, period: FieldPeriod, customStart?: string, customEnd?: string): ContextualInsight {
  const filtered = filterLogsByPeriod(logs, period, customStart, customEnd)
  if (filtered.length === 0) return emptyFieldInsight('supplement', 'supplement', 'Suplemen', period, customStart, customEnd)
  const periodLabel = periodText(period, customStart, customEnd)
  const label = ROLE_SUPPLEMENT_LABEL[role]
  const { unit, taken, total, pct, goodPct, goalText, rule } = getSupplementCompliance(filtered, role, periodEndISO(period, customStart, customEnd))
  const { context, tips } = SUPPLEMENT_TEXT[role]
  const countText = `${taken} dari ${total} ${unit}`
  const isGood = pct >= goodPct

  // CHI-14 · Kepatuhan rendah paling tinggi Perlu Diperhatikan
  const status: StatusLevel = isGood ? 'safe' : 'caution'
  const category: InsightCategory = isGood ? 'Perkembangan Baik' : 'Perlu Diperhatikan'
  const title = isGood ? `Konsumsi ${label} Baik` : `Konsumsi ${label} Perlu Ditingkatkan`
  const message = isGood ? `Kepatuhan Anda ${pct}% (${countText}) pada ${periodLabel}. ${context}`
    : `Kepatuhan Anda ${pct}% (${countText}) pada ${periodLabel}, belum memenuhi anjuran ${goalText}. ${context}`
  const action: InsightAction = isGood ? { type: 'article', label: 'Baca Artikel' } : { type: 'log', label: 'Catat' }
  const reason = isGood ? `Konsumsi ${label} tercatat pada ${countText} (${pct}%). Angka ini memenuhi anjuran ${goalText}.`
    : `Konsumsi ${label} tercatat pada ${countText} (${pct}%), belum memenuhi anjuran ${goalText}.`
  const actionText = isGood ? `Pertahankan kebiasaan ini. ${tips}`
    : `${tips} Lanjutkan mencatat agar pola Anda dapat dipantau. ${ASK_MIDWIFE}`

  return {
    id: `supplement-${period}`,
    fields: ['supplement'],
    category,
    status,
    title,
    message,
    based_on: [`Kepatuhan ${pct}%`, `Tercatat ${taken}/${total} ${unit}`],
    action,
    disclaimer: FIELD_DISCLAIMER,
    detail: {
      title,
      pattern_summary: `Selama ${periodLabel}, ${label} Anda tercatat dikonsumsi pada ${countText} (tingkat kepatuhan ${pct}%). ${context}${unit === 'minggu' ? ' Kepatuhan dihitung per minggu: minggu dengan minimal 1 TTD dibagi jumlah minggu yang memiliki catatan.' : ''}`,
      period: periodLabel,
      data_used: [
        `Periode: ${periodLabel}`,
        `Total catatan: ${filtered.length} hari`,
        `Cara hitung: per ${unit}`,
        `Tercatat: ${taken}/${total} ${unit}`,
        `Kepatuhan: ${pct}%`,
        `Anjuran: ${goalText}`,
      ],
      history: filtered.slice(0, 7).map(l => ({
        date: l.date,
        label: historyLabel(l.date),
        value: l.took_supplement ? '✓ Tercatat' : '✕ Tidak tercatat',
        state: (l.took_supplement ? 'ok' : 'flag') as HistoryState,
      })),
      reason,
      action_text: actionText,
      disclaimer: FIELD_DISCLAIMER,
      rules: [rule, 'CHI-14'],
    },
  }
}

// ─── CHI-15 · Cairan ──────────────────────────────────────────────────────────
/** Rata-rata ≥ batas cukup → Perkembangan Baik; di bawahnya → Perlu Diperhatikan. */
function getFluidInsight(logs: ApiHealthLog[], role: RoleType, period: FieldPeriod, babyAgeMonths: number | null, customStart?: string, customEnd?: string): ContextualInsight {
  const filtered = filterLogsByPeriod(logs, period, customStart, customEnd)
  if (filtered.length === 0) return emptyFieldInsight('hydration', 'hydration', 'Asupan Cairan', period, customStart, customEnd)
  const { target, min } = getFluidTargets(role, babyAgeMonths)
  const total = filtered.length
  const avg = average(filtered.map(l => l.water_glasses))
  const daysMet = filtered.filter(l => l.water_glasses >= min).length
  const periodLabel = periodText(period, customStart, customEnd)
  const targetRule: RuleId = role === 'pregnant' ? 'CHI-04' : role === 'breastfeeding' ? 'CHI-05' : 'CHI-06'

  const roleContext =
    role === 'teen' ? 'Angka Kecukupan Gizi 2019 menganjurkan remaja putri minum sekitar 2 liter (8 gelas) air per hari.'
      : role === 'pregnant' ? `Buku KIA menganjurkan ibu hamil ${KIA_FLUID_PREGNANT}.` : babyAgeMonths === null
          ? `Buku KIA menganjurkan ibu menyusui minum 14 gelas per hari pada 6 bulan pertama dan 12 gelas pada 6 bulan kedua. Usia bayi belum tersedia, sehingga dipakai target ${target} gelas.`
          : `Buku KIA menganjurkan ibu menyusui minum 14 gelas per hari pada 6 bulan pertama dan 12 gelas pada 6 bulan kedua. Untuk usia bayi ${babyAgeMonths} bulan, target Anda ${target} gelas.`

  // Ibu hamil: batas cukup (8 gelas) berbeda dari target kartu (10 gelas)
  const goalText = min < target ? `anjuran minimal ${min} gelas (target ${target} gelas)` : `target ${target} gelas`
  const isGood = avg >= min

  const status: StatusLevel = isGood ? 'safe' : 'caution'
  const category: InsightCategory = isGood ? 'Perkembangan Baik' : 'Perlu Diperhatikan'
  const title = isGood ? 'Asupan Cairan Cukup' : 'Asupan Cairan Perlu Ditingkatkan'
  const message = isGood ? `Rata-rata asupan cairan Anda ${round1(avg)} gelas/hari, memenuhi ${goalText}. ${roleContext}`
    : `Rata-rata ${round1(avg)} gelas/hari, masih di bawah ${goalText}. ${roleContext}`
  const action: InsightAction = isGood ? { type: 'article', label: 'Baca Artikel' } : { type: 'log', label: 'Catat' }
  const reason = `Rata-rata asupan cairan Anda ${round1(avg)} gelas per hari, ${isGood ? 'memenuhi' : 'di bawah'} ${goalText}.`
  const actionText = isGood ? 'Lanjutkan kebiasaan minum air putih secara teratur sepanjang hari. Hindari minuman tinggi gula.'
    : `Minum segelas air putih setiap jam dan setelah makan. Bawa botol minum sebagai pengingat. ${ASK_MIDWIFE}`

  return {
    id: `hydration-${period}`,
    fields: ['hydration'],
    category,
    status,
    title,
    message,
    based_on: [`Rata-rata ${round1(avg)} gelas`, `Target ${target} gelas/hari`],
    action,
    disclaimer: FIELD_DISCLAIMER,
    detail: {
      title,
      pattern_summary: `Selama ${periodLabel}, rata-rata asupan cairan Anda adalah ${round1(avg)} gelas per hari dari ${total} catatan. ${roleContext} Anda memenuhi batas cukup (${min} gelas) pada ${daysMet} dari ${total} hari.`,
      period: periodLabel,
      data_used: [
        `Periode: ${periodLabel}`,
        `Total catatan: ${total} hari`,
        `Rata-rata: ${round1(avg)} gelas/hari`,
        `Target: ${target} gelas/hari`,
        `Batas cukup: ${min} gelas/hari`,
        ...(role === 'breastfeeding' ? [`Usia bayi: ${babyAgeMonths === null ? 'belum tersedia' : `${babyAgeMonths} bulan`}`] : []),
        `Hari tercapai: ${daysMet}/${total}`,
      ],
      history: filtered.slice(0, 7).map(l => {
        const met = l.water_glasses >= min
        return {
          date: l.date,
          label: historyLabel(l.date),
          value: `${l.water_glasses} gelas ${met ? '✓' : ''}`,
          state: (met ? 'ok' : 'flag') as HistoryState,
        }
      }),
      reason,
      action_text: actionText,
      disclaimer: FIELD_DISCLAIMER,
      rules: [targetRule, 'CHI-15'],
    },
  }
}

// ─── CHI-16 · Tidur ───────────────────────────────────────────────────────────
/** ≥ target → Perkembangan Baik; di bawahnya → Perlu Diperhatikan; Segera Konsultasi hanya lewat CHI-21. */
function getRestInsight(logs: ApiHealthLog[], role: RoleType, period: FieldPeriod, customStart?: string, customEnd?: string): ContextualInsight {
  const filtered = filterLogsByPeriod(logs, period, customStart, customEnd)
  if (filtered.length === 0) return emptyFieldInsight('sleep', 'sleep', 'Tidur', period, customStart, customEnd)
  const { target, low } = SLEEP_RULES[role]
  const avg = average(filtered.map(l => l.sleep_hours))
  const total = filtered.length
  const daysMet = filtered.filter(l => l.sleep_hours >= target).length
  const periodLabel = periodText(period, customStart, customEnd)
  const targetRule: RuleId = role === 'pregnant' ? 'CHI-01' : role === 'breastfeeding' ? 'CHI-02' : 'CHI-03'

  const roleContext =
    role === 'teen' ? 'Remaja usia 13–18 tahun dianjurkan tidur 8–10 jam per hari.'
      : role === 'pregnant' ? `Buku KIA menganjurkan ibu hamil ${KIA_SLEEP_PREGNANT}.`
        : 'Orang dewasa dianjurkan tidur minimal 7 jam per hari; bagi ibu menyusui jam tidur boleh terpecah siang dan malam. Buku KIA menganjurkan ibu ikut istirahat saat bayi tidur.'

  let title: string
  let message: string
  let reason: string
  let actionText: string
  const isGood = avg >= target

  if (isGood) {
    title = 'Kualitas Tidur Baik'
    message = `Rata-rata tidur Anda ${round1(avg)} jam/hari, memenuhi anjuran minimal ${target} jam. ${roleContext}`
    reason = `Rata-rata durasi tidur Anda ${round1(avg)} jam per hari, memenuhi anjuran minimal ${target} jam.`
    actionText = role === 'pregnant'
      ? `Pertahankan pola ${KIA_SLEEP_PREGNANT}. Usahakan jadwal tidur dan bangun di jam yang sama setiap hari.`
      : 'Usahakan jadwal tidur dan bangun di jam yang sama setiap hari. Hindari layar minimal 30 menit sebelum tidur.'
  } else if (avg >= low) {
    title = 'Tidur di Bawah Anjuran'
    message = `Rata-rata ${round1(avg)} jam/hari, disarankan minimal ${target} jam. ${roleContext}`
    reason = `Rata-rata durasi tidur Anda ${round1(avg)} jam per hari, di bawah anjuran minimal ${target} jam.`
    actionText = role === 'breastfeeding'
      ? 'Ikut beristirahat saat bayi tidur. Minta bantuan pasangan atau keluarga untuk bergantian menjaga bayi.'
      : role === 'pregnant' ? `Usahakan ${KIA_SLEEP_PREGNANT}. Coba tidur 30 menit lebih awal malam ini.`
        : 'Coba tidur 30 menit lebih awal malam ini dan batasi penggunaan layar sebelum tidur.'
  } else {
    title = 'Durasi Tidur Jauh di Bawah Anjuran'
    message = `Rata-rata ${round1(avg)} jam/hari, kurang dari ${low} jam. Sebaiknya tanyakan ke bidan atau tenaga kesehatan. ${roleContext}`
    reason = `Rata-rata durasi tidur Anda ${round1(avg)} jam per hari, kurang dari batas rendah ${low} jam untuk peran ${ROLE_LABELS[role]}.`
    actionText = role === 'pregnant' ? `Usahakan ${KIA_SLEEP_PREGNANT}. Tanyakan ke bidan bila Anda sering sulit tidur.`
      : 'Manfaatkan tidur siang singkat bila tidur malam kurang. Tanyakan ke bidan atau dokter bila Anda sering kurang tidur.'
  }

  return {
    id: `sleep-${period}`,
    fields: ['sleep'],
    category: isGood ? 'Perkembangan Baik' : 'Perlu Diperhatikan',
    status: isGood ? 'safe' : 'caution',
    title,
    message,
    based_on: [`Rata-rata ${round1(avg)} jam`, `Anjuran ${target} jam/hari`],
    action: isGood ? { type: 'article', label: 'Baca Artikel' } : CONSULT_ACTION,
    disclaimer: FIELD_DISCLAIMER,
    detail: {
      title,
      pattern_summary: `Selama ${periodLabel}, rata-rata durasi tidur Anda adalah ${round1(avg)} jam per hari dari ${total} catatan. ${roleContext} Target harian untuk peran Anda adalah ${target} jam, dan Anda mencapainya pada ${daysMet} dari ${total} hari.`,
      period: periodLabel,
      data_used: [
        `Periode: ${periodLabel}`,
        `Total catatan: ${total} hari`,
        `Rata-rata: ${round1(avg)} jam/hari`,
        `Anjuran: ${target} jam/hari`,
        `Batas tidur rendah: < ${low} jam/hari`,
        `Hari tercapai: ${daysMet}/${total}`,
      ],
      history: filtered.slice(0, 7).map(l => {
        const met = l.sleep_hours >= target
        return {
          date: l.date,
          label: historyLabel(l.date),
          value: `${l.sleep_hours} jam ${met ? '✓' : ''}`,
          state: (met ? 'ok' : 'flag') as HistoryState,
        }
      }),
      reason,
      action_text: actionText,
      disclaimer: FIELD_DISCLAIMER,
      rules: [targetRule, 'CHI-16'],
    },
  }
}

// ─── CHI-17 · Mood ────────────────────────────────────────────────────────────
/** Mood 1 (Sedih) dan 2 (Lelah) dihitung negatif; lelah termasuk gejala pada PHQ-9. */
const NEGATIVE_MOOD_MAX = 2

/** true bila mood negatif tiap hari selama 14 hari berturut-turut sampai catatan terbaru (paling lambat kemarin). */
const hasPersistentNegativeMood = (roleLogs: ApiHealthLog[]): boolean => {
  if (roleLogs.length < PERSISTENT_MOOD_DAYS) return false
  const latest = roleLogs.reduce((max, l) => (l.date > max ? l.date : max), roleLogs[0].date)
  if (latest < shiftISODate(getLocalISODate(), -1)) return false
  const start = shiftISODate(latest, -(PERSISTENT_MOOD_DAYS - 1))
  const moodByDate = new Map<string, number>(roleLogs.map(l => [l.date, l.mood] as [string, number]))
  for (let i = 0; i < PERSISTENT_MOOD_DAYS; i++) {
    const mood = moodByDate.get(shiftISODate(start, i))
    if (mood === undefined || mood > NEGATIVE_MOOD_MAX) return false
  }
  return true
}

const MOOD_HISTORY_LABEL = ['😢 Sedih', '😴 Lelah', '😐 Biasa', '😊 Nyaman', '😄 Bahagia']
const moodState = (mood: number): HistoryState => (mood >= 4 ? 'ok' : mood === 3 ? 'missing' : 'flag')

/** Negatif 14 hari → Segera Konsultasi; negatif > ½ periode → Perlu Diperhatikan; selain itu → Perkembangan Baik. */
function getMoodInsight(logs: ApiHealthLog[], role: RoleType, period: FieldPeriod, customStart?: string, customEnd?: string): ContextualInsight {
  const filtered = filterLogsByPeriod(logs, period, customStart, customEnd)
  if (filtered.length === 0) return emptyFieldInsight('mood', 'mood', 'Mood', period, customStart, customEnd)
  const total = filtered.length
  const negativeDays = filtered.filter(l => l.mood <= NEGATIVE_MOOD_MAX).length
  const neutralDays = filtered.filter(l => l.mood === 3).length
  const positiveDays = filtered.filter(l => l.mood >= 4).length
  const avg = average(filtered.map(l => l.mood))
  const periodLabel = periodText(period, customStart, customEnd)
  // Dinilai dari seluruh catatan peran ini, bukan hanya periode terpilih (CHI-10)
  const persistentNegative = hasPersistentNegativeMood(logs)
  const dominant =
    negativeDays >= neutralDays && negativeDays >= positiveDays ? 'Negatif'
      : positiveDays >= neutralDays && positiveDays >= negativeDays ? 'Positif' : 'Netral'

  const roleContext =
    role === 'teen' ? 'Mood dapat dipengaruhi kualitas tidur dan kegiatan sehari-hari.' : role === 'pregnant'
        ? 'Selama hamil, ibu dapat mengalami gejolak emosi. Buku KIA menganjurkan tidur cukup, makan bergizi, dan periksa ke Puskesmas.'
        : 'Setelah melahirkan, rasa sedih yang ringan dapat muncul hingga sekitar 2 minggu. Buku KIA menganjurkan periksa bila murung atau sedih berlangsung 2 minggu atau lebih.'

  let status: StatusLevel
  let category: InsightCategory
  let title: string
  let message: string
  let action: InsightAction
  let reason: string
  let actionText: string

  if (persistentNegative) {
    status = 'danger'
    category = 'Segera Konsultasi'
    title = 'Mood Negatif Berlangsung 2 Minggu'
    message = `Mood negatif tercatat setiap hari selama ${PERSISTENT_MOOD_DAYS} hari terakhir. Sebaiknya segera bicarakan dengan bidan, dokter, atau Puskesmas.`
    action = CONSULT_ACTION
    reason = `Mood negatif (lelah atau sedih) tercatat setiap hari selama ${PERSISTENT_MOOD_DAYS} hari berturut-turut. Buku KIA menganjurkan pemeriksaan bila rasa murung atau sedih berlangsung 2 minggu atau lebih.`
    actionText = 'Segera bicarakan perasaan Anda dengan bidan, dokter, atau Puskesmas. Ceritakan juga kepada orang yang Anda percaya agar mendapat dukungan.'
  } else if (negativeDays > total / 2) {
    status = 'caution'
    category = 'Perlu Diperhatikan'
    title = 'Mood Cenderung Negatif'
    message = `Mood negatif tercatat ${negativeDays} dari ${total} hari pada ${periodLabel}. ${roleContext}`
    action = { type: 'log', label: 'Catat' }
    reason = `Mood negatif (lelah atau sedih) tercatat pada ${negativeDays} dari ${total} hari, lebih dari setengah periode pemantauan.`
    actionText = 'Ceritakan perasaan Anda kepada orang yang dipercaya. Pastikan tidur dan makan bergizi tetap terjaga. Bila perasaan ini menetap, bicarakan dengan bidan atau tenaga kesehatan.'
  } else {
    // Satu hari negatif atau mood netral tidak memicu Perlu Diperhatikan
    status = 'safe'
    category = 'Perkembangan Baik'
    title = positiveDays > total / 2 ? 'Mood Positif - Pertahankan!' : 'Mood Cenderung Stabil'
    message = `Mood positif ${positiveDays} hari, netral ${neutralDays} hari, negatif ${negativeDays} hari pada ${periodLabel}. ${roleContext}`
    action = { type: 'article', label: 'Baca Artikel' }
    reason = `Mood negatif tercatat pada ${negativeDays} dari ${total} hari, tidak lebih dari setengah periode pemantauan.`
    actionText = 'Luangkan waktu untuk aktivitas yang Anda nikmati setiap hari. Tetap ceritakan perasaan Anda kepada orang yang dipercaya.'
  }

  return {
    id: `mood-${period}`,
    fields: ['mood'],
    category,
    status,
    title,
    message,
    based_on: [`Rata-rata mood ${round1(avg)}/5`, `Dominan ${dominant}`],
    action,
    disclaimer: FIELD_DISCLAIMER,
    detail: {
      title,
      pattern_summary: `Selama ${periodLabel}, mood Anda tercatat dari ${total} catatan. Mood positif ${positiveDays} hari, netral ${neutralDays} hari, dan negatif ${negativeDays} hari. ${roleContext}`,
      period: periodLabel,
      data_used: [
        `Periode: ${periodLabel}`,
        `Total catatan: ${total} hari`,
        `Rata-rata mood: ${round1(avg)}/5`,
        `Dominan: ${dominant}`,
        `Positif: ${positiveDays} hari`,
        `Negatif: ${negativeDays} hari`,
        `Mood negatif ${PERSISTENT_MOOD_DAYS} hari berturut-turut: ${persistentNegative ? 'Ya' : 'Tidak'}`,
      ],
      history: filtered.slice(0, 7).map(l => ({
        date: l.date,
        label: historyLabel(l.date),
        value: MOOD_HISTORY_LABEL[l.mood - 1] ?? '-',
        state: moodState(l.mood),
      })),
      reason,
      action_text: actionText,
      disclaimer: FIELD_DISCLAIMER,
      rules: persistentNegative ? ['CHI-17', 'CHI-08'] : ['CHI-17'],
    },
  }
}

// ─── CHI-18 · Siklus haid remaja putri ────────────────────────────────────────
/** Haid kondisi normal → informasi (Perkembangan Baik) dengan pengingat TTD mingguan, tanpa dosis harian tambahan. */
function getCycleInsight(logs: ApiHealthLog[], period: FieldPeriod, customStart?: string, customEnd?: string): ContextualInsight {
  const filtered = filterLogsByPeriod(logs, period, customStart, customEnd)
  if (filtered.length === 0) return emptyFieldInsight('cycle', 'cycle', 'Siklus Haid', period, customStart, customEnd)
  const total = filtered.length
  const menstruasiDays = filtered.filter(l => l.is_menstruating).length
  const periodLabel = periodText(period, customStart, customEnd)
  const isMenstruating = menstruasiDays > 0

  const title = isMenstruating ? 'Sedang Haid' : 'Tidak Ada Catatan Haid'
  const message = isMenstruating
    ? `Tercatat haid ${menstruasiDays} dari ${total} hari pada ${periodLabel}. Tetap minum TTD 1 tablet setiap minggu, termasuk saat haid.`
    : `Tidak ada catatan haid pada ${periodLabel}. Lanjutkan pencatatan harian.`
  const reason = isMenstruating
    ? `Tercatat haid pada ${menstruasiDays} dari ${total} hari. Haid adalah kondisi normal; insight ini berisi pengingat TTD mingguan.`
    : `Tidak ada catatan haid pada ${periodLabel}. Insight ini hanya mencatat ada atau tidaknya haid, bukan menilai keteraturan siklus.`
  const actionText = isMenstruating
    ? 'Minum TTD 1 tablet setiap minggu sesuai program Kemenkes; tidak perlu dosis tambahan saat haid kecuali dianjurkan tenaga kesehatan. Konsumsi makanan kaya zat besi seperti hati ayam, daging merah, ikan, dan tempe.'
    : 'Tetap minum TTD 1 tablet setiap minggu sesuai program Kemenkes. Catat tanggal mulai haid tiap bulan.'

  return {
    id: `cycle-${period}`,
    fields: ['cycle'],
    category: 'Perkembangan Baik',
    status: 'safe',
    title,
    message,
    based_on: [`Hari haid: ${menstruasiDays}`, `Total log: ${total} hari`],
    action: isMenstruating ? { type: 'log', label: 'Catat' } : { type: 'article', label: 'Baca Artikel' },
    disclaimer: FIELD_DISCLAIMER,
    detail: {
      title,
      pattern_summary: `Selama ${periodLabel}, tercatat haid pada ${menstruasiDays} dari total ${total} hari.`,
      period: periodLabel,
      data_used: [ `Periode: ${periodLabel}`, `Total catatan: ${total} hari`, `Hari haid: ${menstruasiDays}` ],
      history: filtered.slice(0, 7).map(l => ({
        date: l.date,
        label: historyLabel(l.date),
        value: l.is_menstruating ? 'Sedang haid' : 'Tidak haid',
        state: 'ok' as HistoryState,
      })),
      reason,
      action_text: actionText,
      disclaimer: FIELD_DISCLAIMER,
      rules: ['CHI-18', 'CHI-12'],
    },
  }
}

// ─── CHI-19 · Berat badan ibu hamil ───────────────────────────────────────────
/** Kategori Informasi: hanya merangkum perubahan sejak catatan pertama; penilaian oleh tenaga kesehatan. */
function getMomWeightInsight(logs: ApiHealthLog[], period: FieldPeriod, customStart?: string, customEnd?: string): ContextualInsight {
  const filtered = filterLogsByPeriod(logs, period, customStart, customEnd).filter(l => l.weight_kg != null)
  if (filtered.length === 0) return emptyFieldInsight('weight', 'weight', 'Berat Badan', period, customStart, customEnd)
  const total = filtered.length
  const values = filtered.map(l => l.weight_kg as number)
  const avg = average(values)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const periodLabel = periodText(period, customStart, customEnd)

  // Perubahan dihitung dari catatan berat pertama (seluruh riwayat) ke catatan terbaru
  const allWeights = logs.filter(l => l.weight_kg != null).sort((a, b) => a.date.localeCompare(b.date))
  const first = allWeights[0]
  const newest = allWeights[allWeights.length - 1]
  const change = round1((newest.weight_kg as number) - (first.weight_kg as number))
  const changeText = `${change >= 0 ? '+' : ''}${change} kg`
  const hasChange = allWeights.length > 1
  const title = 'Catatan Berat Badan'

  return {
    id: `weight-${period}`,
    fields: ['weight'],
    category: 'Informasi',
    status: 'info',
    title,
    message: hasChange
      ? `Berat terbaru ${newest.weight_kg} kg, berubah ${changeText} sejak catatan pertama (${first.date}). Kenaikan berat badan dinilai oleh bidan atau dokter sesuai status gizi sebelum hamil.`
      : `Berat terbaru ${newest.weight_kg} kg. Perubahan berat akan tampil setelah ada lebih dari satu catatan.`,
    based_on: hasChange ? [`Terbaru ${newest.weight_kg} kg`, `Perubahan ${changeText}`] : [`Terbaru ${newest.weight_kg} kg`],
    action: { type: 'article', label: 'Baca Artikel' },
    disclaimer: FIELD_DISCLAIMER,
    detail: {
      title,
      pattern_summary: `Selama ${periodLabel}, tercatat ${total} kali pengukuran berat badan dengan rata-rata ${round1(avg)} kg (rentang ${min} - ${max} kg). ${hasChange ? `Sejak catatan pertama pada ${first.date} (${first.weight_kg} kg), berat Anda berubah ${changeText}.` : ''}`,
      period: periodLabel,
      data_used: [
        `Periode: ${periodLabel}`,
        `Total catatan: ${total} kali`,
        `Rata-rata: ${round1(avg)} kg`,
        `Rentang: ${min} - ${max} kg`,
        `Catatan pertama: ${first.weight_kg} kg (${first.date})`,
        `Terbaru: ${newest.weight_kg} kg (${newest.date})`,
        ...(hasChange ? [`Perubahan sejak catatan pertama: ${changeText}`] : []),
      ],
      history: filtered.slice(0, 7).map(l => ({
        date: l.date,
        label: historyLabel(l.date),
        value: `${l.weight_kg} kg`,
        state: 'ok' as HistoryState,
      })),
      reason: 'Aplikasi hanya merangkum catatan berat badan Anda. Menurut Buku KIA, kenaikan berat badan selama hamil (5–18 kg) bergantung pada status gizi sebelum hamil, dan grafiknya diisi oleh tenaga kesehatan.',
      action_text: 'Timbang berat badan minimal seminggu sekali di waktu yang sama. Bawa catatan ini saat periksa kehamilan agar bidan atau dokter dapat menilai kenaikan berat badan Anda.',
      disclaimer: FIELD_DISCLAIMER,
      rules: ['CHI-19'],
    },
  }
}

// ─── CHI-20 · Menyusui / memerah ASI ──────────────────────────────────────────
/** Di bawah 6 sesi tetap Perlu Diperhatikan, tetapi aksinya Konsultasi (CHI-08). */
const BREASTFEEDING_VERY_LOW_SESSIONS = 6
/** Saran menyusui dari Buku KIA (hlm. PDF 19). */
const KIA_BREASTFEEDING_TIPS = 'Susui bayi sesering mungkin, 8–12 kali sehari atau lebih. Bila bayi tidur lebih dari 3 jam, bangunkan lalu susui.'
/** Tanda bahaya bayi dari Buku KIA (hlm. PDF 22). */
const KIA_REFUSE_FEEDING = 'Bila bayi tidak mau menyusu, segera bawa ke fasilitas kesehatan karena termasuk tanda bahaya.'

/** ≥ 8 sesi → Perkembangan Baik; < 8 sesi → Perlu Diperhatikan. */
function getBreastfeedingInsight(logs: ApiHealthLog[], period: FieldPeriod, customStart?: string, customEnd?: string): ContextualInsight {
  const filtered = filterLogsByPeriod(logs, period, customStart, customEnd).filter(l => l.breastfeeding_count != null)
  if (filtered.length === 0) return emptyFieldInsight('breastfeeding', 'breastfeeding', 'Menyusui/Memerah ASI', period, customStart, customEnd)
  const total = filtered.length
  const values = filtered.map(l => l.breastfeeding_count as number)
  const avg = average(values)
  const daysMet = values.filter(v => v >= BREASTFEEDING_MIN_SESSIONS).length
  const periodLabel = periodText(period, customStart, customEnd)
  const isGood = avg >= BREASTFEEDING_MIN_SESSIONS
  const isVeryLow = avg < BREASTFEEDING_VERY_LOW_SESSIONS

  const title = isGood ? 'Frekuensi Menyusui Sesuai Anjuran' : isVeryLow ? 'Frekuensi Menyusui Jauh di Bawah Anjuran'
      : 'Frekuensi Menyusui Perlu Ditingkatkan'
  const message = isGood
    ? `Rata-rata ${round1(avg)} sesi/hari, memenuhi anjuran minimal ${BREASTFEEDING_MIN_SESSIONS} kali sehari.`
    : `Rata-rata ${round1(avg)} sesi/hari, di bawah anjuran minimal ${BREASTFEEDING_MIN_SESSIONS} kali sehari.${isVeryLow ? ' Sebaiknya tanyakan ke bidan atau konselor laktasi.' : ''}`
  const action: InsightAction = isGood ? { type: 'article', label: 'Baca Artikel' }
    : isVeryLow ? CONSULT_ACTION : { type: 'log', label: 'Catat' }
  const actionText = isGood ? 'Lanjutkan menyusui sesuai keinginan bayi. Jaga jarak antarsesi tidak terlalu lama.'
    : isVeryLow ? `${KIA_BREASTFEEDING_TIPS} Tanyakan ke bidan atau konselor laktasi. ${KIA_REFUSE_FEEDING}`
      : `${KIA_BREASTFEEDING_TIPS} ${ASK_MIDWIFE}`

  return {
    id: `breastfeeding-${period}`,
    fields: ['breastfeeding'],
    category: isGood ? 'Perkembangan Baik' : 'Perlu Diperhatikan',
    status: isGood ? 'safe' : 'caution',
    title,
    message,
    based_on: [`Rata-rata ${round1(avg)} sesi`, `Anjuran ${BREASTFEEDING_MIN_SESSIONS} kali/hari`],
    action,
    disclaimer: FIELD_DISCLAIMER,
    detail: {
      title,
      pattern_summary: `Selama ${periodLabel}, rata-rata frekuensi menyusui dan memerah ASI Anda adalah ${round1(avg)} sesi per hari dari ${total} catatan. Anjuran minimal adalah ${BREASTFEEDING_MIN_SESSIONS} kali per hari, dan Anda mencapainya pada ${daysMet} dari ${total} hari.`,
      period: periodLabel,
      data_used: [
        `Periode: ${periodLabel}`,
        `Total catatan: ${total} hari`,
        `Rata-rata: ${round1(avg)} sesi/hari`,
        `Anjuran: ≥ ${BREASTFEEDING_MIN_SESSIONS} sesi/hari (menyusui langsung + memerah ASI)`,
        'Anjuran Buku KIA: 8–12 kali/hari atau lebih',
        `Hari tercapai: ${daysMet}/${total}`,
      ],
      history: filtered.slice(0, 7).map(l => {
        const met = (l.breastfeeding_count as number) >= BREASTFEEDING_MIN_SESSIONS
        return {
          date: l.date,
          label: historyLabel(l.date),
          value: `${l.breastfeeding_count} sesi ${met ? '✓' : ''}`,
          state: (met ? 'ok' : 'flag') as HistoryState,
        }
      }),
      reason: `Rata-rata frekuensi menyusui dan memerah ASI Anda ${round1(avg)} sesi per hari, ${isGood ? 'memenuhi' : 'di bawah'} anjuran minimal ${BREASTFEEDING_MIN_SESSIONS} kali. Buku KIA menganjurkan ${KIA_BREASTFEEDING}.`,
      action_text: actionText,
      disclaimer: FIELD_DISCLAIMER,
      rules: ['CHI-07', 'CHI-20', 'CHI-08'],
    },
  }
}

// ═══ Bagian C: insight gabungan · CHI-24 urutan: Cek Data → CHI-21 → CHI-22 → CHI-23 → Perkembangan Baik ═══

/** CHI-21 · Mood negatif berulang = ≥ 3 hari; Segera Konsultasi bila disertai rata-rata tidur < 6 jam. */
const RECURRING_NEGATIVE_DAYS = 3
const SLEEP_URGENT_HOURS = 6

/** CHI-21 s.d. CHI-24 · Satu insight gabungan untuk peran pada catatan terbaru. */
export function generateContextualInsight(
  logs: ApiHealthLog[],
  period: FieldPeriod,
  babyAgeMonths: number | null,
  customStart?: string,
  customEnd?: string,
): ContextualInsight | null {
  const sorted = filterLogsByPeriod(logs, period, customStart, customEnd)
  if (sorted.length === 0) return null

  // Peran mengikuti catatan terbaru pada periode
  const role = sorted[0].profile_type as RoleType
  const sameProfile = sorted.filter(l => l.profile_type === role)
  const roleLogs = logs.filter(l => l.profile_type === role)
  const total = sameProfile.length
  const periodLabel = periodText(period, customStart, customEnd)
  const roleLabel = ROLE_LABELS[role]

  const avgSleep = average(sameProfile.map(l => l.sleep_hours))
  const avgWater = average(sameProfile.map(l => l.water_glasses))
  const negativeDays = sameProfile.filter(l => l.mood <= NEGATIVE_MOOD_MAX).length
  const { target: sleepTarget, low: sleepLow } = SLEEP_RULES[role]
  const { target: fluidTarget, min: fluidMin } = getFluidTargets(role, babyAgeMonths)
  const supplement = getSupplementCompliance(sameProfile, role, periodEndISO(period, customStart, customEnd))
  const supplementLabel = ROLE_SUPPLEMENT_LABEL[role]

  const historyEntries = sameProfile.slice(0, 7).map(l => ({
    date: l.date,
    label: historyLabel(l.date),
    value: `Mood ${l.mood}/5 · Tidur ${l.sleep_hours} jam · Air ${l.water_glasses} gelas`,
    state: moodState(l.mood),
  }))

  // ── Cek Data (CHI-10) ──
  if (total < MIN_LOGS_FOR_COMBINED) {
    const title = 'Data Belum Cukup untuk Analisis'
    return {
      id: 'insufficient-data',
      fields: [],
      category: 'Cek Data',
      status: 'info',
      title,
      message: `Baru tercatat ${total} hari pada ${periodLabel} untuk peran ${roleLabel}. Sistem membutuhkan minimal ${MIN_LOGS_FOR_COMBINED} hari catatan dalam periode yang dipilih.`,
      based_on: [],
      action: { type: 'log', label: 'Catat Sekarang' },
      disclaimer: FIELD_DISCLAIMER,
      detail: {
        title,
        pattern_summary: `Sistem menerima ${total} catatan dalam ${periodLabel} untuk peran ${roleLabel}. Jumlah ini belum memadai untuk melihat pola. Semakin banyak catatan yang Anda buat, semakin akurat insight yang dihasilkan.`,
        period: periodLabel,
        data_used: [
          `Peran: ${roleLabel}`,
          `Periode: ${periodLabel}`,
          `Total catatan: ${total} hari`,
          `Minimal: ${MIN_LOGS_FOR_COMBINED} hari`,
        ],
        history: historyEntries,
        reason: `Insight ini muncul karena jumlah catatan (${total} hari) belum mencapai minimal ${MIN_LOGS_FOR_COMBINED} hari. Sistem tidak menyimpulkan kondisi apa pun dari data yang terlalu sedikit.`,
        action_text: `Lanjutkan mencatat kondisi harian Anda (mood, tidur, cairan, suplemen, dll.). Setelah ${MIN_LOGS_FOR_COMBINED} hari, insight gabungan akan muncul otomatis.`,
        disclaimer: FIELD_DISCLAIMER,
        rules: ['CHI-10', 'CHI-24'],
      },
    }
  }

  // ── CHI-21 · Kelelahan berulang ──
  // Negatif ≥ 3 hari + tidur < target → Perlu Diperhatikan; negatif 14 hari atau tidur < 6 jam → Segera Konsultasi
  const persistentNegative = hasPersistentNegativeMood(roleLogs)
  const recurringNegative = negativeDays >= RECURRING_NEGATIVE_DAYS
  if (persistentNegative || (recurringNegative && avgSleep < sleepTarget)) {
    const isUrgent = persistentNegative || avgSleep < SLEEP_URGENT_HOURS
    const title = `Kelelahan Berulang pada ${roleLabel}`
    const trigger = persistentNegative ? `mood negatif tercatat setiap hari selama ${PERSISTENT_MOOD_DAYS} hari terakhir`
      : `mood negatif tercatat ${negativeDays} hari disertai rata-rata tidur ${round1(avgSleep)} jam${avgSleep < SLEEP_URGENT_HOURS ? `, kurang dari ${SLEEP_URGENT_HOURS} jam` : ''}`
    const firstStep = isUrgent ? 'Segera bicarakan kondisi Anda dengan bidan, dokter, atau Puskesmas.'
      : 'Bila berlanjut, bicarakan dengan bidan atau dokter.'
    const roleTip =
      role === 'breastfeeding'
        ? 'Ikut beristirahat saat bayi tidur dan minta bantuan pasangan atau keluarga untuk bergantian menjaga bayi.'
        : role === 'pregnant' ? `Usahakan ${KIA_SLEEP_PREGNANT}.`
          : `Coba tidur minimal ${sleepTarget} jam dan ceritakan perasaan Anda kepada orang yang dipercaya.`
    return {
      id: 'recurring-fatigue',
      fields: ['mood', 'sleep'],
      category: isUrgent ? 'Segera Konsultasi' : 'Perlu Diperhatikan',
      status: isUrgent ? 'danger' : 'caution',
      title,
      message: `Pada ${periodLabel}, mood negatif tercatat pada ${negativeDays} dari ${total} hari dengan rata-rata tidur ${round1(avgSleep)} jam. Pola ini ${isUrgent ? 'sebaiknya segera dikonsultasikan ke bidan, dokter, atau Puskesmas' : 'perlu diperhatikan'}.`,
      based_on: [ `Mood negatif ${negativeDays}/${total} hari`, `Rata-rata tidur ${round1(avgSleep)} jam` ],
      action: CONSULT_ACTION,
      disclaimer: FIELD_DISCLAIMER,
      detail: {
        title,
        pattern_summary: `Selama ${periodLabel}, Anda (${roleLabel}) tercatat mengalami mood negatif (lelah atau sedih) sebanyak ${negativeDays} dari ${total} hari, dengan rata-rata tidur ${round1(avgSleep)} jam per hari.${persistentNegative ? ` Mood negatif juga tercatat setiap hari selama ${PERSISTENT_MOOD_DAYS} hari terakhir.` : ''}`,
        period: periodLabel,
        data_used: [
          `Peran: ${roleLabel}`,
          `Periode: ${periodLabel}`,
          `Total catatan: ${total} hari`,
          `Mood negatif: ${negativeDays} hari`,
          `Rata-rata tidur: ${round1(avgSleep)} jam (anjuran ${sleepTarget} jam)`,
          `Mood negatif ${PERSISTENT_MOOD_DAYS} hari berturut-turut: ${persistentNegative ? 'Ya' : 'Tidak'}`,
          `Ambang Segera Konsultasi: tidur < ${SLEEP_URGENT_HOURS} jam disertai mood negatif berulang`,
        ],
        history: historyEntries,
        reason: `Insight ini muncul karena ${trigger}. Buku KIA menyebut sulit tidur dan cemas berlebihan sebagai tanda bahaya, dan menganjurkan pemeriksaan bila rasa murung atau sedih berlangsung 2 minggu atau lebih.`,
        action_text: `${firstStep} ${roleTip}`,
        disclaimer: FIELD_DISCLAIMER,
        rules: ['CHI-21', 'CHI-08', 'CHI-24'],
      },
    }
  }

  // ── CHI-22 · Suplemen tidak rutin ──
  if (supplement.pct < supplement.goodPct) {
    const { unit, taken, total: supplementTotal, pct, goalText, rule } = supplement
    const title = `Konsumsi ${supplementLabel} Belum Rutin`
    return {
      id: 'supplement-irregular',
      fields: ['supplement'],
      category: 'Perlu Diperhatikan',
      status: 'caution',
      title,
      message: `${supplementLabel} tercatat pada ${taken} dari ${supplementTotal} ${unit} (${pct}%) pada ${periodLabel} untuk peran ${roleLabel}, belum memenuhi anjuran ${goalText}.`,
      based_on: [ `${supplementLabel} ${taken}/${supplementTotal} ${unit}`, `Kepatuhan ${pct}%` ],
      action: { type: 'log', label: 'Catat' },
      disclaimer: FIELD_DISCLAIMER,
      detail: {
        title,
        pattern_summary: `Selama ${periodLabel}, ${supplementLabel} Anda (${roleLabel}) tercatat dikonsumsi pada ${taken} dari ${supplementTotal} ${unit} (tingkat kepatuhan ${pct}%).`,
        period: periodLabel,
        data_used: [
          `Peran: ${roleLabel}`,
          `Periode: ${periodLabel}`,
          `Total catatan: ${total} hari`,
          `Cara hitung: per ${unit}`,
          `Tercatat: ${taken}/${supplementTotal} ${unit}`,
          `Kepatuhan: ${pct}%`,
          `Anjuran: ${goalText}`,
        ],
        history: sameProfile.slice(0, 7).map(l => ({
          date: l.date,
          label: historyLabel(l.date),
          value: l.took_supplement ? '✓ Tercatat' : '✕ Tidak tercatat',
          state: (l.took_supplement ? 'ok' : 'flag') as HistoryState,
        })),
        reason: `Insight ini muncul karena kepatuhan konsumsi ${supplementLabel} Anda ${pct}%, belum memenuhi anjuran ${goalText}.`,
        action_text: `${SUPPLEMENT_TEXT[role].tips} ${ASK_MIDWIFE}`,
        disclaimer: FIELD_DISCLAIMER,
        rules: ['CHI-22', rule, 'CHI-24'],
      },
    }
  }

  // ── CHI-23 · Tidur atau cairan di bawah batas rendah peran ──
  const lowSleep = avgSleep < sleepLow
  const lowWater = avgWater < fluidMin
  if (lowSleep || lowWater) {
    const subject = lowSleep && lowWater ? 'Tidur dan Asupan Cairan' : lowSleep ? 'Durasi Tidur' : 'Asupan Cairan'
    const title = `${subject} Tercatat Rendah pada ${roleLabel}`
    const notes = [lowSleep ? `tidur kurang dari ${sleepLow} jam` : '', lowWater ? `cairan kurang dari ${fluidMin} gelas` : ''].filter(Boolean)
    const roleTip =
      role === 'breastfeeding'
        ? `Ikut beristirahat saat bayi tidur dan minum segelas air setiap kali menyusui. Target cairan Anda ${fluidTarget} gelas per hari.`
        : role === 'pregnant' ? `Usahakan ${KIA_SLEEP_PREGNANT}, dan ${KIA_FLUID_PREGNANT}.`
          : `Coba tidur 30 menit lebih awal dan minum segelas air setiap jam. Target cairan remaja putri ${fluidTarget} gelas per hari.`
    return {
      id: 'low-sleep-or-water',
      fields: [...(lowSleep ? ['sleep'] : []), ...(lowWater ? ['hydration'] : [])],
      category: 'Perlu Diperhatikan',
      status: 'caution',
      title,
      message: `Pada ${periodLabel}, rata-rata tidur Anda ${round1(avgSleep)} jam dan rata-rata cairan ${round1(avgWater)} gelas. ${lowSleep && lowWater ? 'Keduanya' : subject} berada di bawah batas untuk peran ${roleLabel}.`,
      based_on: [ `Rata-rata tidur ${round1(avgSleep)} jam`, `Rata-rata cairan ${round1(avgWater)} gelas` ],
      action: CONSULT_ACTION,
      disclaimer: FIELD_DISCLAIMER,
      detail: {
        title,
        pattern_summary: `Selama ${periodLabel}, rata-rata durasi tidur Anda ${round1(avgSleep)} jam per hari dan rata-rata asupan cairan ${round1(avgWater)} gelas per hari. Tercatat ${notes.join(' dan ')}.`,
        period: periodLabel,
        data_used: [
          `Peran: ${roleLabel}`,
          `Periode: ${periodLabel}`,
          `Total catatan: ${total} hari`,
          `Rata-rata tidur: ${round1(avgSleep)} jam`,
          `Rata-rata cairan: ${round1(avgWater)} gelas`,
          `Batas tidur rendah: < ${sleepLow} jam/hari (anjuran ${sleepTarget} jam)`,
          `Batas cairan: < ${fluidMin} gelas/hari (target ${fluidTarget} gelas)`,
          ...(role === 'breastfeeding' ? [`Usia bayi: ${babyAgeMonths === null ? 'belum tersedia' : `${babyAgeMonths} bulan`}`] : []),
        ],
        history: historyEntries,
        reason: `Insight ini muncul karena rata-rata ${lowSleep && lowWater ? 'tidur dan cairan' : lowSleep ? 'tidur' : 'cairan'} Anda berada di bawah batas untuk peran ${roleLabel}. Meskipun tidak disertai kelelahan berulang, pola ini tetap perlu diperhatikan.`,
        action_text: `${roleTip} ${ASK_MIDWIFE}`,
        disclaimer: FIELD_DISCLAIMER,
        rules: ['CHI-23', 'CHI-24'],
      },
    }
  }

  // ── Perkembangan Baik ──
  const title = `Pencatatan Rutin Terjaga (${roleLabel})`
  return {
    id: 'good-progress',
    fields: [],
    category: 'Perkembangan Baik',
    status: 'safe',
    title,
    message: `Kamu mencatat Health Log pada ${total} hari dalam ${periodLabel}. Pertahankan kebiasaan ini untuk memantau kesehatan Anda secara berkelanjutan.`,
    based_on: [`${total} hari tercatat`],
    action: { type: 'article', label: 'Baca Artikel' },
    disclaimer: FIELD_DISCLAIMER,
    detail: {
      title,
      pattern_summary: `Selama ${periodLabel}, Anda (${roleLabel}) tercatat melakukan Health Log pada ${total} hari. Rata-rata tidur Anda ${round1(avgSleep)} jam, rata-rata cairan ${round1(avgWater)} gelas, dan kepatuhan suplemen ${supplement.pct}% (dihitung per ${supplement.unit}).`,
      period: periodLabel,
      data_used: [
        `Peran: ${roleLabel}`,
        `Periode: ${periodLabel}`,
        `Total catatan: ${total} hari`,
        `Rata-rata tidur: ${round1(avgSleep)} jam`,
        `Rata-rata cairan: ${round1(avgWater)} gelas`,
        `Kepatuhan suplemen: ${supplement.pct}%`,
      ],
      history: historyEntries,
      reason: `Insight ini muncul karena tidak ditemukan pola yang perlu diperhatikan pada ${periodLabel}: mood, tidur, cairan, dan suplemen memenuhi batas untuk peran ${roleLabel}.`,
      action_text: 'Pertahankan kebiasaan mencatat harian Anda. Konsistensi pencatatan adalah kunci untuk memantau kesehatan jangka panjang.',
      disclaimer: FIELD_DISCLAIMER,
      rules: ['CHI-24'],
    },
  }
}

// ─── CHI-05 · Usia bayi dari Growth Tracker ───────────────────────────────────
/** Tanggal lahir → YYYY-MM-DD lokal (aman untuk "2025-03-01" maupun ISO lengkap dari backend). */
const toLocalBirthDate = (raw: string): string =>
  raw.includes('T') ? getLocalISODate(new Date(raw)) : raw.slice(0, 10)

/** Usia (bulan) anak termuda dari data Growth Tracker; null bila belum ada data anak → target bawaan 12 gelas. */
export const useBabyAgeMonths = (enabled: boolean): number | null => {
  const [months, setMonths] = useState<number | null>(null)
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    childrenService.getAll()
      .then(children => {
        if (cancelled || children.length === 0) return
        // Ibu menyusui diasumsikan menyusui anak termuda (tanggal lahir paling akhir)
        const youngest = children.map(c => toLocalBirthDate(c.tanggalLahir)).sort()[children.length - 1]
        setMonths(getBabyAgeMonths(youngest))
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [enabled])
  return months
}


// ─── Kumpulan insight untuk semua kartu indikator ────────────────────────────
/** Membentuk insight setiap kartu indikator untuk peran aktif. */
export const buildFieldInsights = (
  logs: ApiHealthLog[],
  role: RoleType,
  period: FieldPeriod,
  babyAgeMonths: number | null,
  customStart?: string,
  customEnd?: string,
): FieldInsights => {
  if (logs.length === 0) return {}
  return {
    supplement: getSupplementInsight(logs, role, period, customStart, customEnd),       // CHI-11 s.d. CHI-14
    hydration: getFluidInsight(logs, role, period, babyAgeMonths, customStart, customEnd), // CHI-15
    sleep: getRestInsight(logs, role, period, customStart, customEnd),                 // CHI-16
    mood: getMoodInsight(logs, role, period, customStart, customEnd),                  // CHI-17
    ...(role === 'teen' ? { cycle: getCycleInsight(logs, period, customStart, customEnd) } : {}),                   // CHI-18
    ...(role === 'pregnant' ? { weight: getMomWeightInsight(logs, period, customStart, customEnd) } : {}),          // CHI-19
    ...(role === 'breastfeeding' ? { breastfeeding: getBreastfeedingInsight(logs, period, customStart, customEnd) } : {}), // CHI-20
  }
}


// ═══ TAMPILAN INSIGHT: modal Detail dan kartu insight gabungan ═══

/** Ikon tutup modal (dipakai juga di health-log.tsx). */
export const IconClose = () => <img src={iconClose} alt="" width={16} height={16} />


// ─── Modal Detail: ringkasan, data, riwayat, alasan, tindakan, sumber aturan ───
/** CHI-10 · Kartu tanpa catatan sama sekali → Cek Data. */
export const buildFallbackInsight = (label: string): ContextualInsight => ({
  id: 'no-pattern',
  fields: [],
  category: 'Cek Data',
  status: 'info',
  title: label,
  message: 'Data belum cukup untuk melihat pola.',
  based_on: [],
  action: { type: 'log', label: 'Catat' },
  disclaimer: FIELD_DISCLAIMER,
  detail: {
    title: label,
    pattern_summary: 'Data belum cukup untuk melihat pola.',
    period: '',
    data_used: [],
    history: [],
    reason: 'Pola belum dapat dibentuk karena belum ada catatan untuk peran ini.',
    action_text: 'Tambahkan catatan secara berkala untuk mendapatkan insight yang lebih lengkap.',
    disclaimer: FIELD_DISCLAIMER,
    rules: ['CHI-10'],
  },
})

/** Daftar aturan dan sumber rujukannya, ditampilkan di modal Detail. */
const RuleSourceList = ({ rules, accent }: { rules: RuleId[]; accent: string }) => (
  <ul className="flex flex-col gap-3 m-0 pl-0 list-none">
    {rules.map(id => (
      <li key={id} className="flex flex-col gap-1">
        <span className="font-[Montserrat,sans-serif] text-[13px] text-slate-700">
          <span className="font-bold" style={{ color: accent }}>{id}</span> · {CHI_RULES[id].name}
        </span>
        <ul className="flex flex-col gap-0.5 m-0 pl-4 list-disc">
          {CHI_RULES[id].refs.map(ref => {
            const src = SOURCES[ref.source]
            return (
              <li key={ref.source} className="font-[Montserrat,sans-serif] text-[12px] text-slate-500 leading-5">
                {src.url
                  ? <a href={src.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-700">{src.label}</a>
                  : src.label}
                {' '}({ref.note})
              </li>
            )
          })}
        </ul>
      </li>
    ))}
  </ul>
)

/** Modal Detail untuk kartu indikator dan kartu insight gabungan. */
export const ContextualInsightDetailModal = ({ insight, onClose }: {
  insight: ContextualInsight | null; onClose: () => void
}) => {
  const open = insight !== null
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])
  if (!insight) return null
  const d = insight.detail
  const c = STATUS_COLORS[insight.status]
  const heading = 'font-[Montserrat,sans-serif] font-bold text-sm text-slate-700 uppercase tracking-[0.5px]'
  const text = 'font-[Montserrat,sans-serif] font-normal text-sm text-slate-600 leading-[22px] m-0 whitespace-pre-line'
  const stateColor = (state: 'ok' | 'flag' | 'missing') =>
    state === 'flag' ? c.badgeText : state === 'missing' ? '#94a3b8' : '#334155'
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] sm:max-h-[90vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between px-6 pt-5 pb-4 flex-shrink-0" style={{ background: c.bg, borderBottom: `1px solid ${c.border}` }}>
          <div className="flex flex-col gap-1.5">
            <span className="font-[Montserrat,sans-serif] font-black text-lg text-slate-900">{d.title}</span>
            <span className="self-start font-[Montserrat,sans-serif] font-semibold text-xs px-2.5 py-1 rounded-full uppercase tracking-[0.5px]" style={{ background: c.badgeBg, color: c.badgeText, border: `1px solid ${c.badgeBorder}` }}>
              {insight.category}
            </span>
          </div>
          <button onClick={onClose} className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-white/60 transition-colors border-none bg-transparent cursor-pointer flex-shrink-0 ml-4">
            <IconClose />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className={heading}>Ringkasan Pola</span>
            <p className={text}>{d.pattern_summary}</p>
          </div>
          {d.data_used.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-slate-100 pt-4">
              <span className={heading}>Data yang Digunakan</span>
              <ul className="flex flex-col gap-1.5 m-0 pl-0 list-none">
                {d.data_used.map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="flex-shrink-0 mt-2 w-2 h-2 rounded-full" style={{ background: c.badgeText }} />
                    <span className={text}>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {d.history.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-slate-100 pt-4">
              <span className={heading}>Riwayat</span>
              <ul className="flex flex-col m-0 pl-0 list-none rounded-xl overflow-hidden" style={{ border: '1px solid #f1f5f9' }}>
                {d.history.map((row, i) => (
                  <li key={row.date + i} className="flex items-center justify-between gap-3 px-3 py-2" style={{ background: i % 2 === 0 ? '#f8fafc' : '#ffffff' }}>
                    <span className="font-[Montserrat,sans-serif] text-[13px] text-slate-600">{row.label}</span>
                    <span className="font-[Montserrat,sans-serif] text-[13px] font-semibold text-right" style={{ color: stateColor(row.state) }}>{row.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-col gap-2 border-t border-slate-100 pt-4">
            <span className={heading}>Alasan Insight Muncul</span>
            <p className={text}>{d.reason}</p>
          </div>
          <div className="flex flex-col gap-2 border-t border-slate-100 pt-4">
            <span className={heading}>Tindakan</span>
            <p className={text}>{d.action_text}</p>
          </div>
          {d.rules.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-slate-100 pt-4">
              <span className={heading}>Sumber Aturan</span>
              <RuleSourceList rules={d.rules} accent={c.badgeText} />
            </div>
          )}
          <p className="font-[Montserrat,sans-serif] text-[11px] text-slate-400 leading-5 border-t border-slate-100 pt-4 m-0">
            {d.disclaimer}
          </p>
        </div>
      </div>
    </div>
  )
}

// ─── Kartu insight gabungan ──────────────────────────────────────────────────
/** Tujuan tombol aksi. */
const TELE_CONSULTATION_PATH = '/tele-nutritionist'
const ARTICLES_PATH = '/artikel'

/** Satu kartu insight gabungan beserta ringkasan angka periode. */
const ContextualInsightCard = ({ insight, period, customStart, customEnd, onLogClick, onDetail, allLogs }: {
  insight: ContextualInsight
  period: FieldPeriod
  customStart?: string
  customEnd?: string
  onLogClick: () => void
  onDetail: () => void
  allLogs: ApiHealthLog[]
}) => {
  const navigate = useNavigate()
  const c = STATUS_COLORS[insight.status]
  const handleAction = () => {
    if (insight.action.type === 'log') onLogClick()
    else if (insight.action.type === 'consult') navigate(TELE_CONSULTATION_PATH)
    else navigate(ARTICLES_PATH)
  }

  // Ringkasan angka memakai periode yang sama dengan insight (termasuk rentang kustom)
  const filtered = filterLogsByPeriod(allLogs, period, customStart, customEnd)
  const profile = filtered.length > 0 ? (filtered[0].profile_type as RoleType) : null
  const sameProfile = profile ? filtered.filter(l => l.profile_type === profile) : []
  const totalLogs = sameProfile.length
  const avgSleep = average(sameProfile.map(l => l.sleep_hours))
  const avgWater = average(sameProfile.map(l => l.water_glasses))
  const supplement = profile ? getSupplementCompliance(sameProfile, profile, periodEndISO(period, customStart, customEnd)) : null
  const negativeDays = sameProfile.filter(l => l.mood <= NEGATIVE_MOOD_MAX).length

  return (
    <div
      className="flex flex-col gap-4 p-5 rounded-2xl bg-white"
      style={{ border: `1.5px solid ${c.border}`, boxShadow: '0 4px 16px rgba(0,0,0,0.05)' }}
    >
      {/* Kategori dan label periode */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <span
          className="inline-flex items-center font-[Montserrat,sans-serif] font-bold text-[11px] px-3 py-1.5 rounded-full uppercase tracking-[0.5px]"
          style={{ background: c.badgeBg, color: c.badgeText, border: `1px solid ${c.badgeBorder}` }}
        >
          {insight.category}
        </span>
        <span className="font-[Montserrat,sans-serif] text-[10px] font-semibold text-slate-400 uppercase tracking-[0.5px]">
          {period === 'custom' ? 'Rentang Kustom' : PERIOD_LABELS[period]}
        </span>
      </div>

      {/* Judul dan pesan */}
      <div className="flex flex-col gap-2">
        <h3 className="font-[Montserrat,sans-serif] font-bold text-[17px] text-slate-900 leading-tight m-0">{insight.title}</h3>
        <p className="font-[Montserrat,sans-serif] text-sm text-slate-600 leading-[22px] m-0">{insight.message}</p>
      </div>

      {/* Rata-rata per Data */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        <div className="flex flex-col gap-1 px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-100">
          <span className="font-[Montserrat,sans-serif] text-[10px] text-slate-500 uppercase tracking-[0.5px] font-semibold">Rata-rata Tidur</span>
          <span className="font-[Montserrat,sans-serif] font-bold text-[15px] text-slate-900">{totalLogs > 0 ? `${round1(avgSleep)} jam` : 'Belum ada data'}</span>
        </div>
        <div className="flex flex-col gap-1 px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-100">
          <span className="font-[Montserrat,sans-serif] text-[10px] text-slate-500 uppercase tracking-[0.5px] font-semibold">Rata-rata Cairan</span>
          <span className="font-[Montserrat,sans-serif] font-bold text-[15px] text-slate-900">{totalLogs > 0 ? `${round1(avgWater)} gelas` : 'Belum ada data'}</span>
        </div>
        <div className="flex flex-col gap-1 px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-100">
          <span className="font-[Montserrat,sans-serif] text-[10px] text-slate-500 uppercase tracking-[0.5px] font-semibold">Suplemen</span>
          <span className="font-[Montserrat,sans-serif] font-bold text-[15px] text-slate-900">{supplement && totalLogs > 0 ? `${supplement.taken}/${supplement.total} ${supplement.unit}` : 'Belum ada data'}</span>
        </div>
        <div className="flex flex-col gap-1 px-3.5 py-3 rounded-xl bg-slate-50 border border-slate-100">
          <span className="font-[Montserrat,sans-serif] text-[10px] text-slate-500 uppercase tracking-[0.5px] font-semibold">Mood Negatif</span>
          <span className="font-[Montserrat,sans-serif] font-bold text-[15px] text-slate-900">{totalLogs > 0 ? `${negativeDays} hari` : 'Belum ada data'}</span>
        </div>
      </div>

      {/* Tombol aksi */}
      <div className="flex items-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={handleAction}
          className="font-[Montserrat,sans-serif] font-bold text-xs px-4 py-2.5 rounded-lg border-none cursor-pointer text-white shadow-sm hover:shadow-md active:scale-[0.98] transition-all"
          style={{ background: '#4d7c0f' }}
        >
          {insight.action.label}
        </button>
        <button
          type="button"
          onClick={onDetail}
          className="font-[Montserrat,sans-serif] font-bold text-xs px-4 py-2.5 rounded-lg border cursor-pointer bg-white hover:bg-slate-50 transition-colors"
          style={{ color: c.badgeText, borderColor: c.border }}
        >
          Lihat Detail
        </button>
      </div>

      {/* Dasar aturan (CHI-xx); sumber lengkap ada di Lihat Detail */}
      <p className="font-[Montserrat,sans-serif] text-[11px] text-slate-500 m-0">
        Dasar aturan: <span className="font-semibold">{insight.detail.rules.join(', ')}</span>
        {' · '}{Array.from(new Set(insight.detail.rules.flatMap(id => CHI_RULES[id].refs.map(r => SOURCES[r.source].short)))).join('; ')}
      </p>

      {/* Disclaimer (CHI-09) */}
      <p className="font-[Montserrat,sans-serif] text-[10px] text-slate-400 leading-4 border-t border-slate-100 pt-3 m-0">
        {insight.disclaimer}
      </p>
    </div>
  )
}

/** Bagian "Contextual Health Insight" di halaman Health Log. */
export const ContextualInsightSection = ({ insights, period, customStart, customEnd, onLogClick, allLogs }: {
  insights: ContextualInsight[]
  period: FieldPeriod
  customStart?: string
  customEnd?: string
  onLogClick: () => void
  allLogs: ApiHealthLog[]
}) => {
  const [detailInsight, setDetailInsight] = useState<ContextualInsight | null>(null)
  if (insights.length === 0) return null
  return (
    <section aria-label="Contextual Health Insight" className="flex flex-col gap-3">
      <div className="flex items-end justify-between">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-[Montserrat,sans-serif] font-extrabold text-base text-slate-800 tracking-tight m-0">
            Contextual Health Insight
          </h2>
          <p className="font-[Montserrat,sans-serif] text-xs text-slate-500 m-0">
            Analisis gabungan dari catatan pada periode yang dipilih, untuk peran pada catatan terbaru
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        {insights.map(insight => (
          <ContextualInsightCard
            key={insight.id}
            insight={insight}
            period={period}
            customStart={customStart}
            customEnd={customEnd}
            onLogClick={onLogClick}
            onDetail={() => setDetailInsight(insight)}
            allLogs={allLogs}
          />
        ))}
      </div>
      <ContextualInsightDetailModal insight={detailInsight} onClose={() => setDetailInsight(null)} />
    </section>
  )
}