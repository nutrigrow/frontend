import { apiClient } from './api'

// ─── Tipe data API dan insight ────────────────────────────────────────────────
export interface ApiHealthLog {
  id: number
  user_id: number
  date: string
  day: string
  profile_type: 'teen' | 'pregnant' | 'breastfeeding'
  water_glasses: number
  sleep_hours: number
  took_supplement: boolean
  mood: number
  is_menstruating?: boolean
  weight_kg?: number
  breastfeeding_count?: number
  created_at?: string
  updated_at?: string
}

export type InsightCategory = 'Segera Konsultasi' | 'Perlu Diperhatikan' | 'Cek Data' | 'Pengingat' | 'Perkembangan Baik' | 'Informasi' // Informasi = ringkasan tanpa penilaian (CHI-19)
export type InsightStatus = 'safe' | 'caution' | 'danger' | 'info'
export type InsightActionType = 'consult' | 'article' | 'log' | 'history'
export type InsightHistoryState = 'ok' | 'flag' | 'missing'

export interface InsightHistoryItem {
  date: string
  label: string
  value: string
  state: InsightHistoryState
}

export interface InsightDetail {
  title: string
  pattern_summary: string
  period: string
  data_used: string[]
  history: InsightHistoryItem[]
  reason: string
  action_text: string
  disclaimer: string
  rules: RuleId[]
}

export interface ContextualInsight {
  id: string
  fields: string[]
  category: InsightCategory
  status: InsightStatus
  title: string
  message: string
  based_on: string[]
  action: { type: InsightActionType; label: string }
  disclaimer: string
  detail: InsightDetail
}

export type InsightFieldKey = 'sleep' | 'hydration' | 'mood' | 'supplement' | 'cycle' | 'weight' | 'breastfeeding'

export interface InsightResponse {
  has_log_today: boolean
  date?: string
  day?: string
  profile_type?: 'teen' | 'pregnant' | 'breastfeeding'
  hydration_percent?: number
  water_glasses?: number
  hydration_target?: number
  sleep_percent?: number
  sleep_hours?: number
  supplement_taken?: boolean
  mood?: number
  insights: ContextualInsight[]
  field_insights: Partial<Record<InsightFieldKey, ContextualInsight>>
}

// ─── Pilihan periode analisis ─────────────────────────────────────────────────
export type FieldPeriod = 'week' | '15days' | 'month' | 'all' | 'custom'

// ═══ SUMBER RUJUKAN: daftar sumber untuk aturan CHI-01 s.d. CHI-24 ═══
export type SourceId = 'KIA_2024' | 'PARUTHI_2016' | 'WATSON_2015'
  | 'HIRSHKOWITZ_2015' | 'PMK_28_2019' | 'EFSA_2010' | 'ABM_5_2013'
  | 'JHL_2024' | 'PMK_88_2014' | 'KEMENKES_TTD_2016' | 'WHO_IFA_2011'
  | 'WHO_POSTPARTUM_2016' | 'KANG_2025' | 'KROENKE_2001' | 'WHO_PMH_2022'

export interface Source {
  short: string
  label: string
  url?: string
}

export const SOURCES: Record<SourceId, Source> = {
  KIA_2024: { short: 'Buku KIA 2024', label: 'Kemenkes RI. Buku Kesehatan Ibu dan Anak (KIA) 2024' },
  PARUTHI_2016: {
    short: 'AASM 2016',
    label: 'Paruthi dkk. Recommended Amount of Sleep for Pediatric Populations (AASM). J Clin Sleep Med 2016',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4877308/',
  },
  WATSON_2015: {
    short: 'AASM & SRS 2015',
    label: 'Watson dkk. Recommended Amount of Sleep for a Healthy Adult (AASM & SRS). Sleep 2015',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4434546/',
  },
  HIRSHKOWITZ_2015: {
    short: 'NSF 2015',
    label: "Hirshkowitz dkk. National Sleep Foundation's Sleep Duration Recommendations. Sleep Health 2015",
    url: 'https://doi.org/10.1016/j.sleh.2015.10.004',
  },
  PMK_28_2019: {
    short: 'Permenkes 28/2019 (AKG)',
    label: 'Permenkes No. 28 Tahun 2019 tentang Angka Kecukupan Gizi (AKG)',
    url: 'https://peraturan.bpk.go.id/Details/138621',
  },
  EFSA_2010: {
    short: 'EFSA 2010',
    label: 'EFSA NDA Panel. Scientific Opinion on Dietary Reference Values for Water. EFSA Journal 2010',
    url: 'https://doi.org/10.2903/j.efsa.2010.1459',
  },
  ABM_5_2013: {
    short: 'ABM Protocol #5',
    label: 'Holmes dkk. ABM Clinical Protocol #5: Peripartum Breastfeeding Management. Breastfeed Med 2013',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3868283/',
  },
  JHL_2024: {
    short: 'J Hum Lact 2024',
    label: 'Establishing and Maintaining Milk Production in the Setting of Mother/Infant Separation. J Hum Lact 2024',
    url: 'https://pubmed.ncbi.nlm.nih.gov/39313928/',
  },
  PMK_88_2014: {
    short: 'Permenkes 88/2014',
    label: 'Permenkes No. 88 Tahun 2014 tentang Standar Tablet Tambah Darah bagi WUS dan Ibu Hamil',
    url: 'https://peraturan.go.id/files/bn1840-2014.pdf',
  },
  KEMENKES_TTD_2016: {
    short: 'Pedoman TTD Kemenkes 2016',
    label: 'Kemenkes RI. Pedoman Pencegahan dan Penanggulangan Anemia pada Remaja Putri dan WUS 2016',
    url: 'https://cms.depok.go.id/upload/file/ba02a0d308e13b649260e94ea1835781.pdf',
  },
  WHO_IFA_2011: {
    short: 'WHO 2011',
    label: 'WHO. Guideline: Intermittent Iron and Folic Acid Supplementation in Menstruating Women. 2011',
    url: 'https://www.who.int/publications/i/item/9789241502023',
  },
  WHO_POSTPARTUM_2016: {
    short: 'WHO 2016',
    label: 'WHO. Guideline: Iron Supplementation in Postpartum Women. 2016',
    url: 'https://www.ncbi.nlm.nih.gov/books/NBK379990/',
  },
  KANG_2025: {
    short: 'Kang dkk. 2025',
    label: 'Kang dkk. Measurement of Adherence to Micronutrient Supplementation among Women in LMICs. BMC Public Health 2025',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12836925/',
  },
  KROENKE_2001: {
    short: 'PHQ-9 (Kroenke 2001)',
    label: 'Kroenke dkk. The PHQ-9: Validity of a Brief Depression Severity Measure. J Gen Intern Med 2001',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC1495268/',
  },
  WHO_PMH_2022: {
    short: 'WHO 2022',
    label: 'WHO. Guide for Integration of Perinatal Mental Health in Maternal and Child Health Services. 2022',
    url: 'https://www.who.int/publications/i/item/9789240057142',
  },
}

// ═══ ATURAN CHI-01 s.d. CHI-24: nama + sumber; ambang dan fungsinya di components/health-insight.tsx ═══
export type RuleId = 'CHI-01' | 'CHI-02' | 'CHI-03' | 'CHI-04' | 'CHI-05' | 'CHI-06'
  | 'CHI-07' | 'CHI-08' | 'CHI-09' | 'CHI-10' | 'CHI-11' | 'CHI-12'
  | 'CHI-13' | 'CHI-14' | 'CHI-15' | 'CHI-16' | 'CHI-17' | 'CHI-18'
  | 'CHI-19' | 'CHI-20' | 'CHI-21' | 'CHI-22' | 'CHI-23' | 'CHI-24'

export interface InsightRule {
  name: string
  refs: { source: SourceId; note: string }[]
}

export const CHI_RULES: Record<RuleId, InsightRule> = {
  // Bagian A – Target harian dan ketentuan umum
  'CHI-01': {
    name: 'Target tidur ibu hamil: 8 jam, batas rendah 6 jam',
    refs: [{ source: 'KIA_2024', note: 'hlm. PDF 6: tidur malam 6–7 jam dan tidur siang 1–2 jam' }],
  },
  'CHI-02': {
    name: 'Target tidur ibu menyusui: 7 jam total per 24 jam, batas rendah 6 jam',
    refs: [
      { source: 'WATSON_2015', note: 'dewasa tidur ≥ 7 jam secara teratur' },
      { source: 'HIRSHKOWITZ_2015', note: 'dewasa: < 6 jam tidak direkomendasikan' },
      { source: 'KIA_2024', note: 'hlm. PDF 60: saat bayi tidur, ibu istirahat' },
    ],
  },
  'CHI-03': {
    name: 'Target tidur remaja putri: 8 jam, batas rendah 7 jam',
    refs: [
      { source: 'PARUTHI_2016', note: 'usia 13–18 tahun: 8–10 jam per 24 jam' },
      { source: 'HIRSHKOWITZ_2015', note: 'usia 14–17 tahun: < 7 jam tidak direkomendasikan' },
    ],
  },
  'CHI-04': {
    name: 'Target cairan ibu hamil: 10 gelas, batas cukup 8 gelas',
    refs: [{ source: 'KIA_2024', note: 'hlm. PDF 5 dan 10: air putih 8–12 gelas per hari' }],
  },
  'CHI-05': {
    name: 'Target cairan ibu menyusui: 14 gelas (bayi 0–6 bulan), 12 gelas (6–12 bulan); bawaan 12 gelas',
    refs: [
      { source: 'KIA_2024', note: 'hlm. PDF 20 dan 60: 14 gelas pada 6 bulan pertama, 12 gelas pada 6 bulan kedua' },
      { source: 'EFSA_2010', note: 'ibu menyusui butuh ± 700 mL/hari lebih banyak dari perempuan tidak menyusui' },
    ],
  },
  'CHI-06': {
    name: 'Target cairan remaja putri: 8 gelas (± 2 liter)',
    refs: [
      { source: 'PMK_28_2019', note: 'AKG air perempuan 13–15 tahun 2.100 mL, 16–18 tahun 2.150 mL' },
      { source: 'EFSA_2010', note: 'perempuan ≥ 14 tahun: 2,0 L/hari' },
    ],
  },
  'CHI-07': {
    name: 'Target menyusui: ≥ 8 sesi per hari (menyusui langsung dan memerah ASI dihitung bersama)',
    refs: [
      { source: 'KIA_2024', note: 'hlm. PDF 19: menyusui 8–12 kali sehari atau lebih; hlm. PDF 21: rata-rata ± 8 kali/24 jam' },
      { source: 'ABM_5_2013', note: 'frekuensi menyusu 8–12 kali per 24 jam' },
      { source: 'JHL_2024', note: 'anjuran klinis memerah ASI ≥ 8 kali per hari' },
    ],
  },
  'CHI-08': {
    name: 'Segera Konsultasi hanya untuk pola yang menyerupai tanda bahaya',
    refs: [{ source: 'KIA_2024', note: 'hlm. PDF 6, 15, 18: sulit tidur/cemas berlebihan; sedih/murung ≥ 2 minggu' }],
  },
  'CHI-09': {
    name: 'Disclaimer di setiap insight',
    refs: [{ source: 'KIA_2024', note: 'hlm. PDF 4: pemeriksaan status gizi dan skrining kesehatan jiwa oleh tenaga kesehatan' }],
  },
  'CHI-10': {
    name: 'Periode analisis bawaan 7 hari; insight gabungan minimal 3 catatan',
    refs: [
      { source: 'KIA_2024', note: 'hlm. PDF 7–8: lembar pemantauan mingguan ibu hamil' },
      { source: 'KROENKE_2001', note: 'penilaian mood memakai jendela 2 minggu' },
    ],
  },

  // Bagian B – Aturan insight per indikator
  'CHI-11': {
    name: 'Suplemen ibu hamil: harian, Perkembangan Baik bila ≥ 85%',
    refs: [
      { source: 'KIA_2024', note: 'hlm. PDF 4–5: TTD/MMS diminum setiap hari selama kehamilan' },
      { source: 'PMK_88_2014', note: 'ibu hamil: setiap hari selama kehamilan' },
      { source: 'KANG_2025', note: 'ambang kepatuhan yang umum dipakai: 80%' },
    ],
  },
  'CHI-12': {
    name: 'TTD remaja putri: dihitung per minggu, Perkembangan Baik bila semua minggu terpenuhi',
    refs: [
      { source: 'KEMENKES_TTD_2016', note: 'TTD remaja putri 1 tablet setiap minggu' },
      { source: 'WHO_IFA_2011', note: 'suplementasi besi-folat 1 kali seminggu' },
    ],
  },
  'CHI-13': {
    name: 'TTD ibu menyusui: harian, Perkembangan Baik bila ≥ 85%',
    refs: [
      { source: 'KIA_2024', note: 'hlm. PDF 15: ibu nifas konsumsi TTD untuk mencegah anemia' },
      { source: 'WHO_POSTPARTUM_2016', note: 'zat besi oral 6–12 minggu setelah melahirkan' },
      { source: 'KANG_2025', note: 'ambang kepatuhan yang umum dipakai: 80%' },
    ],
  },
  'CHI-14': {
    name: 'Kepatuhan suplemen rendah paling tinggi Perlu Diperhatikan',
    refs: [{ source: 'KIA_2024', note: 'lupa minum suplemen tidak termasuk tanda bahaya' }],
  },
  'CHI-15': {
    name: 'Kategori cairan: ≥ batas cukup → Perkembangan Baik; di bawahnya → Perlu Diperhatikan',
    refs: [{ source: 'KIA_2024', note: 'hlm. PDF 5, 60: kurang minum tidak termasuk tanda bahaya' }],
  },
  'CHI-16': {
    name: 'Kategori tidur: ≥ target → Perkembangan Baik; di bawah target → Perlu Diperhatikan',
    refs: [
      { source: 'KIA_2024', note: 'hlm. PDF 6, 11: anjuran tidur; lelah dan sulit tidur wajar di trimester 3' },
      { source: 'PARUTHI_2016', note: 'remaja 8–10 jam' },
      { source: 'WATSON_2015', note: 'dewasa ≥ 7 jam' },
    ],
  },
  'CHI-17': {
    name: 'Kategori mood: negatif > ½ hari → Perlu Diperhatikan; negatif 14 hari berturut-turut → Segera Konsultasi',
    refs: [
      { source: 'KIA_2024', note: 'hlm. PDF 9, 15, 18: periksa bila sedih/murung 2 minggu atau lebih' },
      { source: 'KROENKE_2001', note: 'PHQ-9: jendela 2 minggu; lelah (butir 4) termasuk gejala depresi' },
    ],
  },
  'CHI-18': {
    name: 'Haid ditampilkan sebagai informasi dengan pengingat TTD mingguan',
    refs: [
      { source: 'KEMENKES_TTD_2016', note: 'TTD 1 tablet/minggu; dosis harian tambahan saat haid tidak berbeda bermakna' },
      { source: 'WHO_IFA_2011', note: 'suplementasi mingguan untuk perempuan yang haid' },
    ],
  },
  'CHI-19': {
    name: 'Berat badan ibu hamil: kategori Informasi, penilaian oleh tenaga kesehatan',
    refs: [{ source: 'KIA_2024', note: 'hlm. PDF 4, 56: kenaikan 5–18 kg sesuai IMT pra-hamil; grafik diisi tenaga kesehatan' }],
  },
  'CHI-20': {
    name: 'Kategori menyusui: ≥ 8 sesi → Perkembangan Baik; < 8 sesi → Perlu Diperhatikan',
    refs: [
      { source: 'KIA_2024', note: 'hlm. PDF 19: 8–12 kali sehari; hlm. PDF 22: bayi tidak mau menyusu = tanda bahaya' },
      { source: 'ABM_5_2013', note: 'frekuensi menyusu 8–12 kali per 24 jam' },
    ],
  },

  // Bagian C – Aturan insight gabungan
  'CHI-21': {
    name: 'Kelelahan berulang: mood negatif + kurang tidur',
    refs: [
      { source: 'KIA_2024', note: 'hlm. PDF 6, 15: sulit tidur/cemas berlebihan; sedih/murung ≥ 2 minggu' },
      { source: 'KROENKE_2001', note: 'PHQ-9 butir 3 (gangguan tidur) dan butir 4 (lelah)' },
    ],
  },
  'CHI-22': {
    name: 'Suplemen tidak rutin: mengikuti cara hitung CHI-11 s.d. CHI-13',
    refs: [
      { source: 'KIA_2024', note: 'hlm. PDF 4–5, 15' },
      { source: 'KEMENKES_TTD_2016', note: 'TTD remaja putri mingguan' },
    ],
  },
  'CHI-23': {
    name: 'Tidur atau cairan di bawah batas rendah peran',
    refs: [
      { source: 'KIA_2024', note: 'hlm. PDF 5, 6, 60' },
      { source: 'PMK_28_2019', note: 'AKG air remaja putri' },
      { source: 'HIRSHKOWITZ_2015', note: 'batas tidur yang tidak direkomendasikan' },
    ],
  },
  'CHI-24': {
    name: 'Urutan pemeriksaan insight gabungan: kondisi paling dekat tanda bahaya lebih dulu',
    refs: [
      { source: 'KIA_2024', note: 'hlm. PDF 6, 15: tanda bahaya kesehatan jiwa ibu' },
      { source: 'WHO_PMH_2022', note: 'kesehatan jiwa perinatal sebagai prioritas layanan KIA' },
    ],
  },
}

// ─── CHI-05 · Target cairan ibu menyusui menurut usia bayi ────────────────────
export const BREASTFEEDING_FLUID_TARGET_0_6 = 14
export const BREASTFEEDING_FLUID_TARGET_6_12 = 12
/** Usia bayi belum diketahui → 12 gelas, angka terendah anjuran KIA untuk seluruh masa menyusui. */
export const BREASTFEEDING_FLUID_TARGET_DEFAULT = BREASTFEEDING_FLUID_TARGET_6_12

/** Usia bayi dalam bulan penuh, dari tanggal lahir (YYYY-MM-DD). */
export const getBabyAgeMonths = (birthDateIso: string, todayIso: string = getLocalISODate()): number => {
  const [by, bm, bd] = birthDateIso.split('-').map(Number)
  const [ty, tm, td] = todayIso.split('-').map(Number)
  if (![by, bm, bd, ty, tm, td].every(Number.isFinite)) return 0
  const months = (ty - by) * 12 + (tm - bm) - (td < bd ? 1 : 0)
  return Math.max(0, months)
}

/** Target cairan ibu menyusui menurut usia bayi (bulan). `null` = usia bayi belum diketahui. */
export const getBreastfeedingFluidTarget = (babyAgeMonths: number | null): number => {
  if (babyAgeMonths === null) return BREASTFEEDING_FLUID_TARGET_DEFAULT
  return babyAgeMonths < 6 ? BREASTFEEDING_FLUID_TARGET_0_6 : BREASTFEEDING_FLUID_TARGET_6_12
}

// ─── CHI-09 · Disclaimer di setiap insight ────────────────────────────────────
export const INSIGHT_DISCLAIMER =
  'Informasi berdasarkan catatan Anda, bukan diagnosis medis. Periksakan ke bidan, dokter, atau Puskesmas untuk penilaian lebih lanjut.'

// ─── Konversi mood (angka ↔ teks) dan label kategori ──────────────────────────
const MOOD_INT_TO_STR: Record<number, string> = { 5: 'Bahagia', 4: 'Nyaman', 3: 'Biasa', 2: 'Lelah', 1: 'Sedih' }

export const MOOD_STR_TO_INT: Record<string, number> = { bahagia: 5, nyaman: 4, biasa: 3, lelah: 2, sedih: 1 }

/** Kebalikan MOOD_STR_TO_INT: dipakai saat mengisi form dari data mentah. */
export const MOOD_INT_TO_KEY: Record<number, string> = { 5: 'bahagia', 4: 'nyaman', 3: 'biasa', 2: 'lelah', 1: 'sedih' }

/** Tab kategori di halaman → profile_type di API. */
export const CATEGORY_TO_PROFILE: Record<string, 'teen' | 'pregnant' | 'breastfeeding'> = {
  teenage: 'teen',
  pregnant: 'pregnant',
  breastfeeding: 'breastfeeding',
}

/** Nama hari dan bulan dalam bahasa Indonesia. */
const HARI_ID: Record<string, string> = {
  Sunday: 'Min',
  Monday: 'Sen',
  Tuesday: 'Sel',
  Wednesday: 'Rab',
  Thursday: 'Kam',
  Friday: 'Jum',
  Saturday: 'Sab',
}

const BULAN_ID: Record<string, string> = {
  January: 'Januari',
  February: 'Februari',
  March: 'Maret',
  April: 'April',
  May: 'Mei',
  June: 'Juni',
  July: 'Juli',
  August: 'Agustus',
  September: 'September',
  October: 'Oktober',
  November: 'November',
  December: 'Desember',
}

// ─── Fungsi bantu tanggal ────────────────────────────────────────────────────────
const pad2 = (n: number): string => String(n).padStart(2, '0')

/** Tanggal hari ini dalam format YYYY-MM-DD dengan memperhitungkan zona waktu Indonesia (WIB/Asia/Jakarta) dan lokal perangkat. */
export const getLocalISODate = (date: Date = new Date()): string => {
  const localStr = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
  try {
    const wibStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(date)
    return wibStr > localStr ? wibStr : localStr
  } catch {
    return localStr
  }
}

/** YYYY-MM-DD -> DD/MM/YYYY */
export const isoToDDMMYYYY = (iso: string): string => { const [yyyy, mm, dd] = iso.split('-'); return `${dd}/${mm}/${yyyy}` }

// ─── Validasi form Log Entry ──────────────────────────────────────────────────
export type LogFormCategory = 'teenage' | 'pregnant' | 'breastfeeding'

export interface LogFormInput {
  category: LogFormCategory
  /** DD/MM/YYYY */
  logDate: string
  fluid: string
  sleep: string
  momWeight: string
  nursingCount: string
}

export interface LogFormErrors {
  date?: string
  fluid?: string
  sleep?: string
  weight?: string
  nursing?: string
}

/** Teks → angka; null bila kosong atau tidak valid. */
const parseNumber = (raw: string): number | null => {
  const trimmed = raw.trim()
  if (trimmed === '') return null
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : null
}

/** Validasi form; mengembalikan objek kosong bila semua input valid. */
export const validateLogForm = (
  input: LogFormInput,
  todayIso: string = getLocalISODate(),
): LogFormErrors => {
  const errors: LogFormErrors = {}

  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(input.logDate.trim())
  if (!match) { errors.date = 'Format tanggal tidak valid (DD/MM/YYYY).' } else {
    const [, dd, mm, yyyy] = match
    const probe = new Date(Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd)))
    const isRealDate =
      probe.getUTCFullYear() === Number(yyyy) &&
      probe.getUTCMonth() === Number(mm) - 1 &&
      probe.getUTCDate() === Number(dd)
    if (!isRealDate) errors.date = 'Tanggal tidak valid.'
    else if (`${yyyy}-${mm}-${dd}` > todayIso) { errors.date = 'Tanggal catatan kesehatan tidak boleh di masa depan.' }
  }

  const fluid = parseNumber(input.fluid)
  if (fluid === null || fluid < 0) errors.fluid = 'Masukkan jumlah gelas yang valid (contoh: 6).'
  else if (fluid > 20) errors.fluid = 'Jumlah cairan maksimal 20 gelas.'

  const sleep = parseNumber(input.sleep)
  if (sleep === null || sleep < 0) errors.sleep = 'Masukkan durasi tidur yang valid (contoh: 7.5).'
  else if (sleep > 24) errors.sleep = 'Durasi tidur maksimal 24 jam.'

  if (input.category === 'pregnant') {
    const weight = parseNumber(input.momWeight)
    if (weight === null || weight <= 0) errors.weight = 'Masukkan berat badan yang valid (contoh: 58.5).'
    else if (weight > 200) errors.weight = 'Berat badan maksimal 200 kg.'
  }

  if (input.category === 'breastfeeding') {
    const count = parseNumber(input.nursingCount)
    if (count === null || count < 0 || !Number.isInteger(count)) {
      errors.nursing = 'Masukkan jumlah sesi berupa bilangan bulat (contoh: 8).'
    } else if (count > 30) errors.nursing = 'Jumlah sesi maksimal 30.'
  }

  return errors
}

// ─── Konversi data API ke format tampilan ─────────────────────────────────────
/** DD/MM/YYYY → YYYY-MM-DD. */
export const toISODate = (ddmmyyyy: string): string => {
  const [dd, mm, yyyy] = ddmmyyyy.split('/')
  return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`
}

/** Label suplemen di tabel riwayat (CHI-11 s.d. CHI-13). */
const SUPPLEMENT_ROW_LABEL: Record<ApiHealthLog['profile_type'], string> = {
  teen: 'TTD',
  pregnant: 'TTD/MMS',
  breastfeeding: 'TTD',
}

/** Satu catatan API → satu baris tabel riwayat. */
export const mapLogToRow = (log: ApiHealthLog) => {
  const [y, mo, d] = log.date.split('-').map(Number)
  const dateObj = new Date(y, mo - 1, d)
  const dayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][dateObj.getDay()]
  const monthName = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][dateObj.getMonth()]
  const dateStr = `${d} ${BULAN_ID[monthName] ?? monthName} ${y}`
  const dayFull = dateObj.toLocaleDateString('en-US', { weekday: 'long' })
  const supplementLabel = `${log.took_supplement ? '✓' : '✗'} ${SUPPLEMENT_ROW_LABEL[log.profile_type]}`
  const specific =
    log.profile_type === 'teen' ? log.is_menstruating ? 'Sedang Haid' : 'Tidak Haid'
      : log.profile_type === 'pregnant' ? log.weight_kg != null ? `BB: ${log.weight_kg} Kg` : ''
        : log.breastfeeding_count != null ? `Menyusui: ${log.breastfeeding_count} Sesi` : ''
  return {
    id: log.id,
    day: HARI_ID[dayName] ?? dayFull.slice(0, 3),
    date: dateStr,
    mood: MOOD_INT_TO_STR[log.mood] ?? 'Biasa',
    sleep: `${log.sleep_hours} jam`,
    fluid: `${log.water_glasses} Gelas`,
    supplement: supplementLabel,
    specific,
  }
}

// ─── Pemanggilan API Health Log ───────────────────────────────────────────────
export const healthLogService = {
  getAllLogs: async (): Promise<ApiHealthLog[]> => {
    const { data } = await apiClient.get('/api/health-logs')
    return data.data as ApiHealthLog[]
  },

  getTodayLog: async (): Promise<ApiHealthLog | null> => {
    const { data } = await apiClient.get('/api/health-logs/today')
    return data.data as ApiHealthLog | null
  },

  getInsight: async (): Promise<InsightResponse> => {
    const { data } = await apiClient.get('/api/health-logs/insight')
    return {
      ...data.data,
      insights: data.data?.insights ?? [],
      field_insights: data.data?.field_insights ?? {},
    } as InsightResponse
  },

  getNotifications: async () => { const { data } = await apiClient.get('/api/health-logs/notifications'); return data.data },

  createOrUpdate: async (payload: {
    date: string
    profile_type: 'teen' | 'pregnant' | 'breastfeeding'
    water_glasses: number
    sleep_hours: number
    took_supplement: boolean
    mood: number
    is_menstruating?: boolean
    weight_kg?: number
    breastfeeding_count?: number
    is_edit?: boolean
  }): Promise<ApiHealthLog> => {
    const { data } = await apiClient.post('/api/health-logs', payload)
    return data.data as ApiHealthLog
  },

  deleteLog: async (id: number): Promise<void> => { await apiClient.delete(`/api/health-logs/${id}`) },
}