import { useCallback, useEffect, useState, type ElementType } from 'react'
import { useNavigate } from 'react-router'
import { motion, AnimatePresence } from 'motion/react'
import {
  Calendar,
  Clock,
  Video,
  MessageSquare,
  RotateCcw,
  X,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FileText,
  ClipboardCheck,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import {
  teleNutritionistService,
  type ConsultationUserSummary,
  type UserFollowUp,
} from '../services/teleNutritionist.service'
import { loadMidtransSnapScript } from '../services/shop.service'

interface Konsultasi {
  id: string
  rawId?: number
  status: StatusType
  spesialis: { nama: string; spesialisasi: string; foto: string }
  pasien?: { nama: string; email?: string; foto?: string }
  tanggal: string
  waktu: string
  metode: 'Video Call' | 'Text Chat'
  catatan?: string
  ahliGiziId: number
  rawJadwalSesi: string
  durasiMenit: number
  linkMeeting?: string | null
  midtransClientKey?: string | null
  midtransIsProduction?: boolean
  followUp?: {
    id: number;
    nutritionStatusEvaluation: string;
    dietaryRecommendations: string;
    nextEvaluationDate: string;
    specialNotes?: string | null;
  } | null
  transaksi?: {
    id: number;
    statusBayar: string;
    snapToken: string | null;
  }
}

// ─── Nutri-Green Palette ──────────────────────────────────────────────────────
const NG = {
  primary: '#628141',
  dark: '#4D6632',
  light: '#F0F7E8',
  lighter: '#F7FCF0',
  border: '#C8DBA8',
}

// ─── Breakpoint Helper ────────────────────────────────────────────────────────
const useBreakpoint = () => {
  const [bp, setBp] = useState<'mobile' | 'tablet' | 'desktop'>('desktop')
  useEffect(() => {
    const update = () => {
      const w = window.innerWidth
      setBp(w < 640 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop')
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return bp
}

const getPaddingInline = (bp: 'mobile' | 'tablet' | 'desktop'): string => {
  if (bp === 'mobile') return '20px'
  if (bp === 'tablet') return '36px'
  return 'clamp(16px, 4.8vw, 61px)'
}

// ─── Status Config ────────────────────────────────────────────────────────────
type StatusType = 'Akan Datang' | 'Selesai' | 'Rescheduled' | 'Canceled'

const STATUS_CONFIG: Record<
  StatusType,
  { bg: string; text: string; border: string; icon: ElementType; label: string; accent: string }
> = {
  'Akan Datang': {
    bg: '#F0F7E8', text: NG.dark, border: NG.border, accent: '#22C55E',
    icon: Clock, label: 'Akan Datang',
  },
  Selesai: {
    bg: '#F0FDF4', text: '#166534', border: '#BBF7D0', accent: '#22C55E',
    icon: CheckCircle2, label: 'Selesai',
  },
  Rescheduled: {
    bg: '#FFFBEB', text: '#92400E', border: '#FDE68A', accent: '#F59E0B',
    icon: RefreshCw, label: 'Dijadwalkan Ulang',
  },
  Canceled: {
    bg: '#FEF2F2', text: '#9F1239', border: '#FECACA', accent: '#EF4444',
    icon: AlertCircle, label: 'Dibatalkan',
  },
}

// ─── Status Mapping ───
const mapBackendStatus = (status: string, jadwalSesi: string): StatusType => {
  const startTime = new Date(jadwalSesi)
  const endTime = new Date(startTime.getTime() + 60 * 60 * 1000)
  const isPast = endTime < new Date()

  switch (status) {
    case 'DONE':
      return 'Selesai';
    case 'CANCELLED':
      return 'Canceled';
    case 'BOOKED':
    case 'CONFIRMED':
    case 'IN_PROGRESS':
      return isPast ? 'Selesai' : 'Akan Datang';
    default:
      return isPast ? 'Selesai' : 'Akan Datang';
  }
};

interface ApiConsultationRow {
  id: number
  ahliGiziId: number
  status: string
  jadwalSesi: string
  metode: string
  durasiMenit?: number
  linkMeeting?: string | null
  midtransClientKey?: string | null
  midtransIsProduction?: boolean
  user?: {
    nama?: string
    email?: string
    avatarUrl?: string
  }
  ahliGizi: {
    user: { nama: string; avatarUrl: string }
    spesialisasi: string
    fotoUrl?: string
  }
  transaksi?: {
    id: number
    statusBayar: string
    snapToken?: string
  }
  followUp?: Konsultasi['followUp']
}

const mapConsultation = (c: ApiConsultationRow): Konsultasi => ({
  id: `LM-${c.id}`,
  rawId: c.id,
  status: mapBackendStatus(c.status, c.jadwalSesi),
  spesialis: {
    nama: c.ahliGizi.user.nama,
    spesialisasi: c.ahliGizi.spesialisasi,
    foto: c.ahliGizi.fotoUrl || c.ahliGizi.user.avatarUrl,
  },
  pasien: c.user
    ? {
        nama: c.user.nama || 'Pasien NutriGrow',
        email: c.user.email,
        foto: c.user.avatarUrl,
      }
    : undefined,
  tanggal: new Date(c.jadwalSesi).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }),
  waktu: new Date(c.jadwalSesi).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }) + ' WIB',
  metode: c.metode === 'VIDEO_CALL' ? 'Video Call' : 'Text Chat',
  catatan: c.status === 'CANCELLED' ? 'Dibatalkan' : undefined,
  ahliGiziId: c.ahliGiziId,
  rawJadwalSesi: c.jadwalSesi,
  durasiMenit: c.durasiMenit || 30,
  linkMeeting: c.linkMeeting,
  midtransClientKey: c.midtransClientKey,
  midtransIsProduction: c.midtransIsProduction,
  transaksi: c.transaksi ? {
    id: c.transaksi.id,
    statusBayar: c.transaksi.statusBayar,
    snapToken: c.transaksi.snapToken ?? null,
  } : undefined,
  followUp: c.followUp,
});

const STATUS_TABS: StatusType[] = ['Akan Datang', 'Selesai', 'Rescheduled', 'Canceled']

// ─── Month/Day for mini calendar ─────────────────────────────────────────────
const MONTH_NAMES = [
  'Januari','Februari','Maret','April','Mei','Juni',
  'Juli','Agustus','September','Oktober','November','Desember',
]
const DAY_NAMES_SHORT = ['Ming','Sen','Sel','Rab','Kam','Jum','Sab']

// ─── Mini Inline Calendar for Reschedule ─────────────────────────────────────
const MiniCalendar = ({
  selected,
  onSelect,
  workingDays = [],
}: {
  selected: Date | null
  onSelect: (d: Date) => void
  workingDays?: string[]
}) => {
  const today = new Date()
  const [viewYear, setViewYear] = useState(today.getFullYear())
  const [viewMonth, setViewMonth] = useState(today.getMonth())

  const DAY_NAME_MAP: Record<number, string> = {
    0: 'Minggu', 1: 'Senin', 2: 'Selasa', 3: 'Rabu', 4: 'Kamis', 5: 'Jumat', 6: 'Sabtu'
  }

  const firstDay = new Date(viewYear, viewMonth, 1).getDay()
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const daysInPrev = new Date(viewYear, viewMonth, 0).getDate()

  const cells: { day: number; current: boolean }[] = []
  for (let i = firstDay - 1; i >= 0; i--) cells.push({ day: daysInPrev - i, current: false })
  for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d, current: true })
  while (cells.length < 42) cells.push({ day: cells.length - daysInMonth - firstDay + 2, current: false })

  const isPast = (d: number) => {
    const date = new Date(viewYear, viewMonth, d)
    date.setHours(0, 0, 0, 0)
    const todayCopy = new Date()
    todayCopy.setHours(0, 0, 0, 0)

    const maxDate = new Date(todayCopy)
    maxDate.setDate(maxDate.getDate() + 14)

    const dayName = DAY_NAME_MAP[date.getDay()]
    const isWorkingDay = workingDays.length === 0 || workingDays.includes(dayName)

    return date < todayCopy || date > maxDate || !isWorkingDay
  }
  const isSelected = (d: number) =>
    selected !== null && d === selected.getDate() &&
    viewMonth === selected.getMonth() && viewYear === selected.getFullYear()

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <button
          onClick={() => viewMonth === 0 ? (setViewMonth(11), setViewYear(y => y-1)) : setViewMonth(m => m-1)}
          style={{ width: 28, height: 28, border: '1px solid #E7E5E4', borderRadius: 6, background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        ><ChevronLeft size={13} /></button>
        <span style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 13, color: '#1C1917' }}>
          {MONTH_NAMES[viewMonth]} {viewYear}
        </span>
        <button
          onClick={() => viewMonth === 11 ? (setViewMonth(0), setViewYear(y => y+1)) : setViewMonth(m => m+1)}
          style={{ width: 28, height: 28, border: '1px solid #E7E5E4', borderRadius: 6, background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        ><ChevronRight size={13} /></button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, marginBottom: 4 }}>
        {DAY_NAMES_SHORT.map(d => (
          <div key={d} style={{ textAlign: 'center', fontFamily: 'var(--font-heading), sans-serif', fontSize: 10, fontWeight: 600, color: '#78716C', padding: '3px 0' }}>{d}</div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2 }}>
        {cells.map((cell, idx) => {
          const past = cell.current && isPast(cell.day)
          const sel = cell.current && isSelected(cell.day)
          return (
            <button
              key={idx}
              disabled={!cell.current || past}
              onClick={() => cell.current && !past && onSelect(new Date(viewYear, viewMonth, cell.day))}
              style={{
                width: '100%', aspectRatio: '1', borderRadius: 6,
                border: sel ? `2px solid ${NG.primary}` : 'none',
                background: sel ? NG.primary : 'transparent',
                color: sel ? '#fff' : !cell.current || past ? '#D6D3D1' : '#1C1917',
                fontFamily: 'var(--font-heading), sans-serif', fontSize: 12,
                fontWeight: sel ? 700 : 400,
                cursor: !cell.current || past ? 'default' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >{cell.day}</button>
          )
        })}
      </div>
    </div>
  )
}

// ─── Reschedule Modal ─────────────────────────────────────────────────────────
const RescheduleModal = ({
  konsultasi,
  onClose,
  onConfirm,
}: {
  konsultasi: Konsultasi
  onClose: () => void
  onConfirm: (newDate: string, newTime: string) => void
}) => {
  const [pickedDate, setPickedDate] = useState<Date | null>(null)
  const [pickedTime, setPickedTime] = useState<string | null>(null)
  const [workingDays, setWorkingDays] = useState<string[]>([])
  const [availableSlots, setAvailableSlots] = useState<{ time: string; isAvailable: boolean }[]>([])
  const [loading, setLoading] = useState(false)

  const formatDate = (d: Date) => {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  }

  const canConfirm = pickedDate !== null && pickedTime !== null

  // Fetch specialist schedule on mount
  useEffect(() => {
    const fetchSpecialist = async () => {
      try {
        const data = await teleNutritionistService.getSpecialistById(konsultasi.ahliGiziId)
        setWorkingDays(data.jadwal.hari)
      } catch (err) {
        console.error('Failed to fetch specialist schedule:', err)
      }
    }
    fetchSpecialist()
  }, [konsultasi.ahliGiziId])

  // Fetch available slots when date changes
  useEffect(() => {
    if (!pickedDate) return
    const fetchSlots = async () => {
      setLoading(true)
      try {
        const slots = await teleNutritionistService.getAvailability(konsultasi.ahliGiziId, formatDate(pickedDate))
        setAvailableSlots(slots)
      } catch (err) {
        console.error('Failed to fetch availability:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchSlots()
  }, [pickedDate, konsultasi.ahliGiziId])

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 400,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '20px',
      }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 8 }}
        transition={{ duration: 0.28, ease: [0.34, 1.56, 0.64, 1] }}
        style={{
          background: '#fff',
          borderRadius: 20,
          padding: '28px',
          width: '100%',
          maxWidth: 520,
          maxHeight: '90vh',
          overflowY: 'auto',
          boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div>
            <h3 style={{ margin: 0, fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 18, color: '#1C1917' }}>
              Jadwalkan Ulang
            </h3>
            <p style={{ margin: '4px 0 0', fontFamily: 'var(--font-heading), sans-serif', fontSize: 13, color: '#78716C' }}>
              {konsultasi.spesialis.nama}
            </p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 6 }}>
            <X size={20} color='#78716C' />
          </button>
        </div>

        {/* Current schedule info */}
        <div
          style={{
            padding: '12px 14px', borderRadius: 10,
            background: '#FFFBEB', border: '1px solid #FDE68A',
            marginBottom: 20,
          }}
        >
          <p style={{ margin: 0, fontFamily: 'var(--font-heading), sans-serif', fontSize: 12, color: '#92400E' }}>
            <strong>Jadwal saat ini:</strong> {konsultasi.tanggal} · {konsultasi.waktu}
          </p>
        </div>

        {/* Calendar */}
        <div style={{ marginBottom: 20 }}>
          <p style={{ margin: '0 0 10px', fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 14, color: '#1C1917' }}>
            Pilih Tanggal Baru
          </p>
          <MiniCalendar
            selected={pickedDate}
            onSelect={d => { setPickedDate(d); setPickedTime(null) }}
            workingDays={workingDays}
          />
        </div>

        {/* Time Slots */}
        <div style={{ marginBottom: 24 }}>
          <p style={{ margin: '0 0 10px', fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 14, color: '#1C1917' }}>
            Pilih Waktu Baru
          </p>
          {pickedDate ? (
            loading ? (
              <p style={{ textAlign: 'center', fontSize: 13, color: '#78716C', padding: '16px 0' }}>Memuat slot...</p>
            ) : availableSlots.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                {availableSlots.map(({ time, isAvailable }) => {
                  const isActive = pickedTime === time
                  const unavailable = !isAvailable
                  return (
                    <button
                      key={time}
                      disabled={unavailable}
                      onClick={() => setPickedTime(time)}
                      style={{
                        padding: '9px 6px',
                        borderRadius: 8,
                        border: isActive ? `2px solid ${NG.primary}` : `1.5px solid ${unavailable ? '#F0EDE8' : '#E7E5E4'}`,
                        background: isActive ? NG.primary : unavailable ? '#FAFAF9' : '#fff',
                        color: isActive ? '#fff' : unavailable ? '#D6D3D1' : '#1C1917',
                        fontFamily: 'var(--font-heading), sans-serif',
                        fontSize: 12,
                        fontWeight: isActive ? 700 : 500,
                        cursor: unavailable ? 'not-allowed' : 'pointer',
                        transition: 'all 0.15s',
                        textAlign: 'center',
                        textDecoration: unavailable ? 'line-through' : 'none',
                      }}
                      onMouseEnter={e => { if (!isActive && !unavailable) (e.currentTarget as HTMLElement).style.background = NG.lighter }}
                      onMouseLeave={e => { if (!isActive && !unavailable) (e.currentTarget as HTMLElement).style.background = '#fff' }}
                    >
                      {time}
                    </button>
                  )
                })}
              </div>
            ) : (
              <p style={{ margin: 0, fontFamily: 'var(--font-heading), sans-serif', fontSize: 13, color: '#A8A29E', textAlign: 'center', padding: '16px 0' }}>
                Tidak ada slot tersedia
              </p>
            )
          ) : (
            <p style={{ margin: 0, fontFamily: 'var(--font-heading), sans-serif', fontSize: 13, color: '#A8A29E', textAlign: 'center', padding: '16px 0' }}>
              Pilih tanggal dahulu
            </p>
          )}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={onClose}
            style={{
              flex: 1, padding: '12px', background: '#fff',
              border: '1.5px solid #E7E5E4', borderRadius: 10,
              fontFamily: 'var(--font-heading), sans-serif', fontSize: 14,
              fontWeight: 600, color: '#44403C', cursor: 'pointer',
            }}
          >
            Batal
          </button>
          <button
            disabled={!canConfirm}
            onClick={() => canConfirm && onConfirm(formatDate(pickedDate!), pickedTime!)}
            style={{
              flex: 1, padding: '12px',
              background: canConfirm ? `linear-gradient(135deg, ${NG.primary} 0%, ${NG.dark} 100%)` : '#E7E5E4',
              border: 'none', borderRadius: 10,
              fontFamily: 'Montserrat, sans-serif', fontSize: 14,
              fontWeight: 700, color: canConfirm ? '#fff' : '#A8A29E',
              cursor: canConfirm ? 'pointer' : 'not-allowed',
              transition: 'all 0.15s',
            }}
          >
            Konfirmasi
          </button>
        </div>
      </motion.div>
    </div>
  )
}

// ─── Cancel Modal ─────────────────────────────────────────────────────────────
const CancelModal = ({
  konsultasi,
  onClose,
  onConfirm,
}: {
  konsultasi: Konsultasi
  onClose: () => void
  onConfirm: (reason: string) => void
}) => {
  const [reason, setReason] = useState('')
  const REASONS = [
    'Jadwal berubah', 'Merasa sudah lebih baik',
    'Ingin ganti spesialis', 'Alasan keuangan', 'Lainnya',
  ]

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 400,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '20px',
      }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 8 }}
        transition={{ duration: 0.28, ease: [0.34, 1.56, 0.64, 1] }}
        style={{
          background: '#fff',
          borderRadius: 20,
          padding: '28px',
          width: '100%',
          maxWidth: 440,
          boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div>
            <h3 style={{ margin: 0, fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 18, color: '#1C1917' }}>
              Batalkan Konsultasi
            </h3>
            <p style={{ margin: '4px 0 0', fontFamily: 'var(--font-heading), sans-serif', fontSize: 13, color: '#78716C' }}>
              {konsultasi.spesialis.nama}
            </p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 6 }}>
            <X size={20} color='#78716C' />
          </button>
        </div>

        {/* Warning */}
        <div
          style={{
            padding: '12px 14px', borderRadius: 10,
            background: '#FEF2F2', border: '1px solid #FECACA',
            marginBottom: 20,
          }}
        >
          <p style={{ margin: 0, fontFamily: 'var(--font-heading), sans-serif', fontSize: 13, color: '#9F1239', lineHeight: 1.6 }}>
            ⚠️ Pembatalan tidak dapat diurungkan. Silakan periksa kebijakan pengembalian dana kami.
          </p>
        </div>

        {/* Reason selection */}
        <p style={{ margin: '0 0 10px', fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 14, color: '#1C1917' }}>
          Alasan Pembatalan
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 24 }}>
          {REASONS.map(r => (
            <button
              key={r}
              onClick={() => setReason(r)}
              style={{
                padding: '10px 14px', borderRadius: 9,
                border: reason === r ? `1.5px solid #EF4444` : '1.5px solid #E7E5E4',
                background: reason === r ? '#FEF2F2' : '#FAFAF9',
                color: reason === r ? '#9F1239' : '#44403C',
                fontFamily: 'var(--font-heading), sans-serif', fontSize: 13,
                fontWeight: reason === r ? 700 : 500, cursor: 'pointer',
                textAlign: 'left', transition: 'all 0.15s',
              }}
            >
              {r}
            </button>
          ))}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={onClose}
            style={{
              flex: 1, padding: '12px', background: '#fff',
              border: '1.5px solid #E7E5E4', borderRadius: 10,
              fontFamily: 'var(--font-heading), sans-serif', fontSize: 14,
              fontWeight: 600, color: '#44403C', cursor: 'pointer',
            }}
          >
            Kembali
          </button>
          <button
            disabled={!reason}
            onClick={() => reason && onConfirm(reason)}
            style={{
              flex: 1, padding: '12px',
              background: reason ? '#EF4444' : '#E7E5E4',
              border: 'none', borderRadius: 10,
              fontFamily: 'Montserrat, sans-serif', fontSize: 14,
              fontWeight: 700, color: reason ? '#fff' : '#A8A29E',
              cursor: reason ? 'pointer' : 'not-allowed', transition: 'all 0.15s',
            }}
          >
            Ya, Batalkan
          </button>
        </div>
      </motion.div>
    </div>
  )
}

// ─── User Condition Summary Modal (For Ahli Gizi) ───────────────────────────
const UserSummaryModal = ({
  consultationId,
  open,
  onClose,
}: {
  consultationId: number | null
  open: boolean
  onClose: () => void
}) => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<ConsultationUserSummary | null>(null)

  useEffect(() => {
    if (!open || !consultationId) return
    let cancelled = false

    const loadSummary = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await teleNutritionistService.getUserSummary(consultationId)
        if (!cancelled) setSummary(res)
      } catch (err: unknown) {
        const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        if (!cancelled) setError(msg || 'Gagal memuat ringkasan kondisi pasien.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void loadSummary()

    return () => { cancelled = true }
  }, [open, consultationId])

  if (!open) return null

  const anthro = summary?.child_info?.latest_anthropometry
  const riskLevel = summary?.ai_assessment?.risk_level
  const riskBadgeColor = riskLevel === 'HIGH_ALERT' ? { bg: '#FEE2E2', text: '#991B1B', border: '#FCA5A5' }
    : riskLevel === 'WARNING' ? { bg: '#FEF3C7', text: '#92400E', border: '#FCD34D' }
    : { bg: '#DCFCE7', text: '#166534', border: '#86EFAC' }

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(3px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '20px',
      }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        style={{
          background: '#fff', borderRadius: 20, maxWidth: 560, width: '100%',
          maxHeight: '85vh', overflowY: 'auto', padding: '24px',
          boxShadow: '0 20px 60px rgba(0,0,0,0.18)',
        }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileText size={20} color={NG.primary} />
            <h3 style={{ margin: 0, fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 17, color: '#1C1917' }}>
              Ringkasan Kondisi Pasien
            </h3>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#A8A29E' }}
          >
            <X size={18} />
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#94a3b8' }}>
            <div style={{ width: 32, height: 32, border: '3px solid #628141', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 12px' }} />
            <p style={{ margin: 0, fontSize: 13 }}>Memuat data pasien...</p>
          </div>
        ) : error ? (
          <div style={{ padding: 14, background: '#FEF2F2', borderRadius: 12, border: '1px solid #FECACA', color: '#991B1B', fontSize: 13 }}>
            {error}
          </div>
        ) : summary ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Child Info */}
            <div style={{ background: '#F8FAF5', border: `1px solid ${NG.border}`, borderRadius: 14, padding: '14px 16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: NG.dark, textTransform: 'uppercase', letterSpacing: 0.5 }}>Profil Anak</span>
                <span style={{ fontSize: 12, color: '#78716C' }}>{summary.child_info.gender === 'LAKI_LAKI' ? 'Laki-laki' : 'Perempuan'}</span>
              </div>
              <p style={{ margin: '4px 0 2px', fontFamily: 'Montserrat, sans-serif', fontSize: 16, fontWeight: 800, color: '#1C1917' }}>
                {summary.child_name}
              </p>
              <p style={{ margin: 0, fontSize: 12, color: '#78716C' }}>
                Usia: {summary.child_info.age_months != null ? `${summary.child_info.age_months} bulan` : '—'}
              </p>
            </div>

            {/* Antropometri */}
            <div style={{ border: '1px solid #E7E5E4', borderRadius: 14, padding: '14px 16px' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#78716C', textTransform: 'uppercase', letterSpacing: 0.5 }}>Antropometri Terakhir</span>
              {anthro ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginTop: 8 }}>
                  <div style={{ background: '#F5F5F4', borderRadius: 10, padding: 10 }}>
                    <span style={{ fontSize: 11, color: '#78716C' }}>Tinggi Badan</span>
                    <p style={{ margin: '2px 0 0', fontWeight: 800, fontSize: 15, color: '#1C1917' }}>
                      {anthro.height_cm} cm
                      {summary.ai_assessment.z_score_height_for_age != null && (
                        <span style={{ fontSize: 11, fontWeight: 500, color: '#78716C', marginLeft: 4 }}>
                          (Z: {Number(summary.ai_assessment.z_score_height_for_age).toFixed(1)})
                        </span>
                      )}
                    </p>
                  </div>
                  <div style={{ background: '#F5F5F4', borderRadius: 10, padding: 10 }}>
                    <span style={{ fontSize: 11, color: '#78716C' }}>Berat Badan</span>
                    <p style={{ margin: '2px 0 0', fontWeight: 800, fontSize: 15, color: '#1C1917' }}>
                      {anthro.weight_kg} kg
                      {summary.ai_assessment.z_score_weight_for_age != null && (
                        <span style={{ fontSize: 11, fontWeight: 500, color: '#78716C', marginLeft: 4 }}>
                          (Z: {Number(summary.ai_assessment.z_score_weight_for_age).toFixed(1)})
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              ) : (
                <p style={{ margin: '8px 0 0', fontSize: 13, color: '#A8A29E' }}>Belum ada data pengukuran antropometri.</p>
              )}
            </div>

            {/* AI Risk Assessment */}
            <div style={{ border: '1px solid #E7E5E4', borderRadius: 14, padding: '14px 16px' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#78716C', textTransform: 'uppercase', letterSpacing: 0.5 }}>Penilaian Pola Pertumbuhan AI</span>
              <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  style={{
                    padding: '4px 10px', borderRadius: 9999, fontSize: 12, fontWeight: 700,
                    background: riskBadgeColor.bg, color: riskBadgeColor.text, border: `1px solid ${riskBadgeColor.border}`,
                  }}
                >
                  {summary.ai_assessment.risk_label || summary.ai_assessment.risk_level}
                </span>
              </div>
              {summary.ai_assessment.keyword_warnings && summary.ai_assessment.keyword_warnings.length > 0 && (
                <div style={{ marginTop: 10, background: '#FFFBEB', borderRadius: 10, padding: 10, border: '1px solid #FDE68A' }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#92400E' }}>Keyword Warnings:</span>
                  <ul style={{ margin: '4px 0 0', paddingLeft: 16, fontSize: 12, color: '#92400E' }}>
                    {summary.ai_assessment.keyword_warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Health Log */}
            <div style={{ border: '1px solid #E7E5E4', borderRadius: 14, padding: '14px 16px' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#78716C', textTransform: 'uppercase', letterSpacing: 0.5 }}>Riwayat Health Log (7 Hari)</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginTop: 8, fontSize: 13 }}>
                <div>
                  <span style={{ color: '#78716C' }}>Rata-rata Cairan: </span>
                  <span style={{ fontWeight: 700, color: '#1C1917' }}>
                    {summary.recent_health_logs.avg_daily_fluid_glasses != null ? `${summary.recent_health_logs.avg_daily_fluid_glasses} gelas/hari` : '—'}
                  </span>
                </div>
                <div>
                  <span style={{ color: '#78716C' }}>Kepatuhan Suplemen: </span>
                  <span style={{ fontWeight: 700, color: '#1C1917', textTransform: 'capitalize' }}>
                    {summary.recent_health_logs.mpasi_compliance || '—'}
                  </span>
                </div>
              </div>
            </div>

            <p style={{ margin: 0, fontSize: 11, color: '#94A3B8', lineHeight: 1.4, borderTop: '1px solid #F1F5F9', paddingTop: 10 }}>
              * Data ini disediakan sebagai referensi klinis awal untuk sesi konsultasi gizi.
            </p>
          </div>
        ) : null}
      </motion.div>
    </div>
  )
}

// ─── Nutritionist Follow-Up Modal (Input & Edit) ───────────────────────────
const NutritionistFollowUpModal = ({
  consultation,
  open,
  onClose,
  onSuccess,
}: {
  consultation: Konsultasi | null
  open: boolean
  onClose: () => void
  onSuccess: () => void
}) => {
  const [evaluation, setEvaluation] = useState('')
  const [recommendations, setRecommendations] = useState('')
  const [nextDate, setNextDate] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || !consultation) return
    let cancelled = false
    const syncForm = () => {
      if (cancelled) return
      setError(null)
      if (consultation.followUp) {
        setEvaluation(consultation.followUp.nutritionStatusEvaluation || '')
        setRecommendations(consultation.followUp.dietaryRecommendations || '')
        setNextDate(consultation.followUp.nextEvaluationDate ? new Date(consultation.followUp.nextEvaluationDate).toISOString().slice(0, 10) : '')
        setNotes(consultation.followUp.specialNotes || '')
      } else {
        setEvaluation('')
        setRecommendations('')
        const d = new Date()
        d.setDate(d.getDate() + 14)
        setNextDate(d.toISOString().slice(0, 10))
        setNotes('')
      }
    }
    void Promise.resolve().then(syncForm)
    return () => { cancelled = true }
  }, [open, consultation])

  if (!open || !consultation) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!consultation.rawId) return
    if (!evaluation.trim() || !recommendations.trim() || !nextDate) {
      setError('Field Evaluasi, Rekomendasi Diet, dan Jadwal Evaluasi wajib diisi.')
      return
    }

    setSaving(true)
    setError(null)
    try {
      await teleNutritionistService.createFollowUp(consultation.rawId, {
        nutrition_status_evaluation: evaluation.trim(),
        dietary_recommendations: recommendations.trim(),
        next_evaluation_date: nextDate,
        special_notes: notes.trim() || undefined,
      })
      onSuccess()
      onClose()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg || 'Gagal menyimpan catatan follow-up.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(3px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '20px',
      }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        style={{
          background: '#fff', borderRadius: 20, maxWidth: 560, width: '100%',
          maxHeight: '90vh', overflowY: 'auto', padding: '24px',
          boxShadow: '0 20px 60px rgba(0,0,0,0.18)',
        }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ClipboardCheck size={20} color={NG.primary} />
            <h3 style={{ margin: 0, fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 17, color: '#1C1917' }}>
              {consultation.followUp ? 'Perbarui Catatan Follow-up' : 'Form Catatan Follow-up'}
            </h3>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#A8A29E' }}
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div style={{ padding: '10px 14px', background: '#FEF2F2', borderRadius: 10, border: '1px solid #FECACA', color: '#991B1B', fontSize: 13, marginBottom: 14 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#44403C', marginBottom: 6 }}>
              Evaluasi Status Gizi *
            </label>
            <input
              type="text"
              value={evaluation}
              onChange={e => setEvaluation(e.target.value)}
              placeholder="Contoh: Berat badan stabil, pertumbuhan linier optimal"
              style={{
                width: '100%', padding: '10px 14px', borderRadius: 10, border: '1.5px solid #D6D3D1',
                fontSize: 13, fontFamily: 'var(--font-heading), sans-serif', boxSizing: 'border-box',
              }}
              required
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#44403C', marginBottom: 6 }}>
              Rekomendasi Diet & Nutrisi *
            </label>
            <textarea
              rows={4}
              value={recommendations}
              onChange={e => setRecommendations(e.target.value)}
              placeholder="Tuliskan anjuran menu makanan, frekuensi, kecukupan protein hewani, dsb."
              style={{
                width: '100%', padding: '10px 14px', borderRadius: 10, border: '1.5px solid #D6D3D1',
                fontSize: 13, fontFamily: 'var(--font-heading), sans-serif', boxSizing: 'border-box',
              }}
              required
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#44403C', marginBottom: 6 }}>
              Jadwal Evaluasi Berikutnya *
            </label>
            <input
              type="date"
              value={nextDate}
              onChange={e => setNextDate(e.target.value)}
              style={{
                width: '100%', padding: '10px 14px', borderRadius: 10, border: '1.5px solid #D6D3D1',
                fontSize: 13, fontFamily: 'var(--font-heading), sans-serif', boxSizing: 'border-box',
              }}
              required
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#44403C', marginBottom: 6 }}>
              Catatan Khusus (Opsional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Catatan tambahan untuk keluarga atau pantauan klinis khusus."
              style={{
                width: '100%', padding: '10px 14px', borderRadius: 10, border: '1.5px solid #D6D3D1',
                fontSize: 13, fontFamily: 'var(--font-heading), sans-serif', boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                flex: 1, padding: '12px', background: '#F5F5F4', color: '#44403C', border: 'none',
                borderRadius: 10, fontFamily: 'Montserrat, sans-serif', fontSize: 14, fontWeight: 700, cursor: 'pointer',
              }}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                flex: 1, padding: '12px', background: NG.primary, color: '#fff', border: 'none',
                borderRadius: 10, fontFamily: 'Montserrat, sans-serif', fontSize: 14, fontWeight: 700,
                cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? 'Menyimpan...' : 'Simpan Catatan'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  )
}

// ─── User Follow-Up Modal (Viewing follow-up results) ───────────────────────
const UserFollowUpModal = ({
  consultationId,
  open,
  onClose,
}: {
  consultationId: number | null
  open: boolean
  onClose: () => void
}) => {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [followUp, setFollowUp] = useState<UserFollowUp | null>(null)

  useEffect(() => {
    if (!open || !consultationId) return
    let cancelled = false

    const loadFollowUp = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await teleNutritionistService.getUserFollowUp(consultationId)
        if (!cancelled) setFollowUp(res)
      } catch (err: unknown) {
        if (!cancelled) {
          const status = (err as { response?: { status?: number; data?: { message?: string } } })?.response?.status
          const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
          if (status === 404) {
            setFollowUp(null)
          } else {
            setError(msg || 'Gagal memuat catatan follow-up.')
          }
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void loadFollowUp()

    return () => { cancelled = true }
  }, [open, consultationId])

  if (!open) return null

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(3px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '20px',
      }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        style={{
          background: '#fff', borderRadius: 20, maxWidth: 540, width: '100%',
          maxHeight: '85vh', overflowY: 'auto', padding: '24px',
          boxShadow: '0 20px 60px rgba(0,0,0,0.18)',
        }}
        onClick={e => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ClipboardCheck size={20} color={NG.primary} />
            <h3 style={{ margin: 0, fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 17, color: '#1C1917' }}>
              Hasil Follow-up Konsultasi
            </h3>
          </div>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#A8A29E' }}
          >
            <X size={18} />
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: '#94a3b8' }}>
            <div style={{ width: 32, height: 32, border: '3px solid #628141', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 12px' }} />
            <p style={{ margin: 0, fontSize: 13 }}>Memuat catatan tindak lanjut...</p>
          </div>
        ) : error ? (
          <div style={{ padding: 14, background: '#FEF2F2', borderRadius: 12, border: '1px solid #FECACA', color: '#991B1B', fontSize: 13 }}>
            {error}
          </div>
        ) : followUp ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ background: '#F0F7E8', border: `1px solid ${NG.border}`, borderRadius: 14, padding: '12px 16px' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: NG.dark, textTransform: 'uppercase' }}>Ahli Gizi Pembina</span>
              <p style={{ margin: '2px 0 0', fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 15, color: '#1C1917' }}>
                {followUp.nutritionist_name}
              </p>
              <span style={{ fontSize: 12, color: '#78716C' }}>Tanggal Sesi: {followUp.consultation_date}</span>
            </div>

            <div style={{ border: '1px solid #E7E5E4', borderRadius: 14, padding: '14px 16px' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#78716C', textTransform: 'uppercase' }}>Evaluasi Status Gizi</span>
              <p style={{ margin: '6px 0 0', fontSize: 14, color: '#1C1917', fontWeight: 600 }}>
                {followUp.evaluation_summary.status_label}
              </p>
            </div>

            <div style={{ border: '1px solid #E7E5E4', borderRadius: 14, padding: '14px 16px' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#78716C', textTransform: 'uppercase' }}>Rekomendasi Diet & Pola Makan</span>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: '#334155', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
                {followUp.evaluation_summary.recommendations}
              </p>
            </div>

            <div style={{ border: '1px solid #E7E5E4', borderRadius: 14, padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#78716C', textTransform: 'uppercase' }}>Jadwal Evaluasi Berikutnya</span>
                <p style={{ margin: '2px 0 0', fontSize: 14, fontWeight: 700, color: '#1C1917' }}>
                  {new Date(followUp.evaluation_summary.next_evaluation_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
              </div>
              <Calendar size={20} color={NG.primary} />
            </div>

            {followUp.evaluation_summary.special_notes && (
              <div style={{ border: '1px solid #E7E5E4', borderRadius: 14, padding: '14px 16px' }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#78716C', textTransform: 'uppercase' }}>Catatan Khusus</span>
                <p style={{ margin: '6px 0 0', fontSize: 13, color: '#44403C', lineHeight: 1.5 }}>
                  {followUp.evaluation_summary.special_notes}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '30px 10px' }}>
            <ClipboardCheck size={40} color="#94a3b8" style={{ margin: '0 auto 12px' }} />
            <h4 style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 700, color: '#334155' }}>Belum Ada Catatan Follow-up</h4>
            <p style={{ margin: 0, fontSize: 13, color: '#64748b', lineHeight: 1.5 }}>
              Ahli gizi belum menambahkan catatan evaluasi untuk sesi konsultasi ini. Catatan akan tampil otomatis di sini setelah diisi oleh ahli gizi.
            </p>
          </div>
        )}
      </motion.div>
    </div>
  )
}

// ─── Consultation Card ────────────────────────────────────────────────────────
const KonsultasiCard = ({
  konsultasi,
  isMobile,
  isNutritionist,
  onReschedule,
  onCancel,
  onPay,
  onViewSummary,
  onOpenFollowUpForm,
  onViewFollowUp,
}: {
  konsultasi: Konsultasi
  isMobile: boolean
  isNutritionist: boolean
  onReschedule: (k: Konsultasi) => void
  onCancel: (k: Konsultasi) => void
  onPay: (k: Konsultasi) => void
  onViewSummary?: (k: Konsultasi) => void
  onOpenFollowUpForm?: (k: Konsultasi) => void
  onViewFollowUp?: (k: Konsultasi) => void
}) => {
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000)
    return () => clearInterval(timer)
  }, [])

  const statusCfg = STATUS_CONFIG[konsultasi.status]
  const StatusIcon = statusCfg.icon
  const isAkanDatang = konsultasi.status === 'Akan Datang'
  const isPendingPayment = isAkanDatang && konsultasi.transaksi?.statusBayar === 'PENDING'
  const isConfirmed = isAkanDatang && konsultasi.transaksi?.statusBayar === 'SUCCESS'

  // Window calculations
  const startTime = new Date(konsultasi.rawJadwalSesi)
  const endTime = new Date(startTime.getTime() + konsultasi.durasiMenit * 60000)
  const bufferTime = new Date(startTime.getTime() - 10 * 60000) // 10 mins before

  const isTooEarly = now < bufferTime
  const isEnded = now > endTime

  const formatCountdown = (target: Date) => {
    const diff = target.getTime() - now.getTime()
    if (diff <= 0) return ''
    const h = Math.floor(diff / 3600000)
    const m = Math.floor((diff % 3600000) / 60000)
    if (h > 0) return `${h} jam ${m} mnt lagi`
    return `${m} mnt lagi`
  }

  const handleOpenLink = () => {
    if (konsultasi.metode === 'Video Call') {
      const activeLink = konsultasi.linkMeeting || `https://meet.jit.si/NutriGrow-Consultation-${konsultasi.rawId}`;
      window.open(activeLink, '_blank')
    } else {
      const waNumber = '6282110834924' // statis dulu
      const message = `Halo, saya pasien NutriGrow dengan ID Sesi: ${konsultasi.id}. Saya ingin memulai sesi konsultasi Chat.`
      window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`, '_blank')
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      style={{
        background: '#fff',
        border: '1.5px solid #E7E5E4',
        borderRadius: 20,
        overflow: 'hidden',
        boxShadow: '0 2px 12px rgba(0,0,0,0.05)',
        marginBottom: 16,
      }}
    >
      {/* ── Card Header ── */}
      <div
        style={{
          padding: '14px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #F0EDE8',
          gap: 8,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 7,
            padding: '5px 12px',
            borderRadius: 9999,
            background: statusCfg.bg,
            border: `1.5px solid ${statusCfg.border}`,
          }}
        >
          <StatusIcon size={13} color={statusCfg.text} strokeWidth={2.5} />
          <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 700, color: statusCfg.text }}>
            {statusCfg.label}
          </span>
        </div>
        <span style={{ fontFamily: 'var(--font-heading), sans-serif', fontSize: 12, color: '#A8A29E' }}>
          ID: {konsultasi.id}
        </span>
      </div>

      {/* ── Specialist / Patient Info ── */}
      <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ width: 52, height: 52, borderRadius: '50%', overflow: 'hidden', border: `2px solid ${NG.border}`, flexShrink: 0, background: NG.light, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <img
            src={
              (isNutritionist ? konsultasi.pasien?.foto : konsultasi.spesialis.foto) ||
              'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=100&q=80'
            }
            alt={isNutritionist ? (konsultasi.pasien?.nama || 'Pasien') : konsultasi.spesialis.nama}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            onError={e => {
              e.currentTarget.onerror = null
              e.currentTarget.src = 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=100&q=80'
            }}
          />
        </div>
        <div>
          <p style={{ margin: 0, fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 16, color: '#1C1917' }}>
            {isNutritionist ? (konsultasi.pasien?.nama || 'Pasien NutriGrow') : konsultasi.spesialis.nama}
          </p>
          <p style={{ margin: '3px 0 0', fontFamily: 'var(--font-heading), sans-serif', fontSize: 13, color: NG.primary, fontWeight: 600 }}>
            {isNutritionist ? (konsultasi.pasien?.email || 'Pasien Konsultasi') : konsultasi.spesialis.spesialisasi}
          </p>
        </div>
      </div>

      {/* ── Details ── */}
      <div style={{ margin: '0 20px 16px', display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', gap: 10 }}>
        <div style={{ background: '#F5F5F4', borderRadius: 12, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
          <Calendar size={16} color={NG.primary} />
          <div>
            <p style={{ margin: 0, fontSize: 11, color: '#78716C', fontWeight: 600 }}>Tanggal</p>
            <p style={{ margin: '2px 0 0', fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 14 }}>{konsultasi.tanggal}</p>
          </div>
        </div>
        <div style={{ background: '#F5F5F4', borderRadius: 12, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
          <Clock size={16} color={NG.primary} />
          <div>
            <p style={{ margin: 0, fontSize: 11, color: '#78716C', fontWeight: 600 }}>Waktu</p>
            <p style={{ margin: '2px 0 0', fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 14 }}>{konsultasi.waktu}</p>
          </div>
        </div>
        <div style={{ background: '#F5F5F4', borderRadius: 12, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
          {konsultasi.metode === 'Video Call' ? <Video size={16} color={NG.primary} /> : <MessageSquare size={16} color={NG.primary} />}
          <div>
            <p style={{ margin: 0, fontSize: 11, color: '#78716C', fontWeight: 600 }}>Metode</p>
            <p style={{ margin: '2px 0 0', fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: 14 }}>{konsultasi.metode}</p>
          </div>
        </div>
      </div>

      {/* ── Actions ── */}
      {isAkanDatang && (
        <div style={{ padding: '0 20px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Link Sesi Logic */}
          {isConfirmed && !isEnded && (
            <button
              disabled={isTooEarly}
              onClick={handleOpenLink}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px 16px',
                background: isTooEarly ? '#F5F5F4' : `linear-gradient(135deg, ${NG.primary} 0%, ${NG.dark} 100%)`,
                color: isTooEarly ? '#A8A29E' : '#fff', border: 'none', borderRadius: 10,
                fontFamily: 'Montserrat, sans-serif', fontSize: 13, fontWeight: 700,
                cursor: isTooEarly ? 'default' : 'pointer', transition: 'all 0.2s',
                boxShadow: isTooEarly ? 'none' : '0 4px 12px rgba(98,129,65,0.2)',
              }}
            >
              {konsultasi.metode === 'Video Call' ? <Video size={16} /> : <MessageSquare size={16} />}
              {isTooEarly ? `Mulai dalam ${formatCountdown(bufferTime)}` : `Masuk Sesi ${konsultasi.metode === 'Video Call' ? 'Video' : 'Chat'}`}
            </button>
          )}

          {isConfirmed && isEnded && (
            <div style={{ textAlign: 'center', padding: '10px', background: '#F9FAFB', borderRadius: 10 }}>
              <p style={{ margin: 0, fontSize: 13, color: '#9CA3AF', fontWeight: 600 }}>Sesi telah berakhir</p>
            </div>
          )}

          {isPendingPayment && (
            <button
              onClick={() => onPay(konsultasi)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px 16px',
                background: '#FFC107', color: '#1C1917', border: 'none', borderRadius: 10,
                fontFamily: 'Montserrat, sans-serif', fontSize: 13, fontWeight: 700, cursor: 'pointer',
              }}
            >
              <Calendar size={14} /> Bayar Sekarang
            </button>
          )}

          {/* Reschedule & Batalkan — hanya jika belum bayar */}
          {isPendingPayment && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {/* Reschedule */}
            <button
              onClick={() => onReschedule(konsultasi)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                gap: 6, padding: '11px 16px',
                background: '#fff', color: '#78716C', border: '1.5px solid #E7E5E4',
                borderRadius: 10, fontFamily: 'var(--font-heading), sans-serif',
                fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s',
              }}
              onMouseEnter={e => {
                const el = e.currentTarget as HTMLElement
                el.style.borderColor = '#D1D5DB'; el.style.background = '#FAFAF9'
              }}
              onMouseLeave={e => {
                const el = e.currentTarget as HTMLElement
                el.style.borderColor = '#E7E5E4'; el.style.background = '#fff'
              }}
            >
              <RotateCcw size={13} strokeWidth={2.5} />
              Reschedule
            </button>

            <button
              onClick={() => onCancel(konsultasi)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                gap: 6, padding: '11px 16px',
                background: '#fff', color: '#9F1239', border: '1.5px solid #FECACA',
                borderRadius: 10, fontFamily: 'var(--font-heading), sans-serif',
                fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.15s',
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = '#FEF2F2' }}
              onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = '#fff' }}
            >
              <X size={13} strokeWidth={2.5} />
              Batalkan
            </button>
          </div>
          )}
          {/* Untuk Ahli Gizi: Akses Ringkasan Pasien sebelum sesi */}
          {isNutritionist && (
            <button
              onClick={() => onViewSummary?.(konsultasi)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                gap: 6, padding: '10px 14px', background: '#F0F7E8', color: NG.dark,
                border: `1.5px solid ${NG.border}`, borderRadius: 10,
                fontFamily: 'Montserrat, sans-serif', fontSize: 13, fontWeight: 700, cursor: 'pointer',
              }}
            >
              <FileText size={14} />
              Lihat Kondisi Pasien (Summary)
            </button>
          )}
        </div>
      )}

      {/* Selesai / Canceled */}
      {(konsultasi.status === 'Selesai' || konsultasi.status === 'Canceled') && (
        <div style={{ padding: '0 20px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ textAlign: 'center', padding: '12px', background: '#F9FAFB', borderRadius: 12, border: '1px dashed #E5E7EB' }}>
            <p style={{ margin: 0, fontSize: 13, color: '#9CA3AF', fontWeight: 600, fontFamily: 'var(--font-heading), sans-serif' }}>
              {konsultasi.status === 'Selesai' ? 'Sesi ini telah selesai' : 'Sesi ini telah dibatalkan'}
            </p>
          </div>

          {konsultasi.status === 'Selesai' && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {isNutritionist ? (
                <>
                  <button
                    onClick={() => onViewSummary?.(konsultasi)}
                    style={{
                      flex: 1, minWidth: 140, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      gap: 6, padding: '11px 14px', background: '#F0F7E8', color: NG.dark,
                      border: `1.5px solid ${NG.border}`, borderRadius: 10,
                      fontFamily: 'Montserrat, sans-serif', fontSize: 13, fontWeight: 700, cursor: 'pointer',
                    }}
                  >
                    <FileText size={14} />
                    Ringkasan Pasien
                  </button>
                  <button
                    onClick={() => onOpenFollowUpForm?.(konsultasi)}
                    style={{
                      flex: 1, minWidth: 140, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      gap: 6, padding: '11px 14px', background: NG.primary, color: '#fff',
                      border: 'none', borderRadius: 10,
                      fontFamily: 'Montserrat, sans-serif', fontSize: 13, fontWeight: 700, cursor: 'pointer',
                    }}
                  >
                    <ClipboardCheck size={14} />
                    {konsultasi.followUp ? 'Edit Catatan Follow-up' : 'Isi Catatan Follow-up'}
                  </button>
                </>
              ) : (
                <button
                  onClick={() => onViewFollowUp?.(konsultasi)}
                  style={{
                    width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    gap: 6, padding: '11px 16px', background: '#F0FDF4', color: '#166534',
                    border: '1.5px solid #BBF7D0', borderRadius: 10,
                    fontFamily: 'Montserrat, sans-serif', fontSize: 13, fontWeight: 700, cursor: 'pointer',
                  }}
                >
                  <ClipboardCheck size={14} />
                  Lihat Hasil Follow-up
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </motion.div>
  )
}

// ─── Empty State Component ────────────────────────────────────────────────────
const EmptyState = ({
  activeStatus,
  navigate,
  isMobile,
}: {
  activeStatus: StatusType
  navigate: (path: string) => void
  isMobile: boolean
}) => (
  <div
    style={{
      background: '#fff',
      border: '1.5px solid #E7E5E4',
      borderRadius: 20,
      padding: isMobile ? '48px 24px' : '60px 40px',
      textAlign: 'center',
    }}
  >
    <div
      style={{
        width: 64, height: 64, borderRadius: '50%',
        background: NG.light, display: 'flex', alignItems: 'center',
        justifyContent: 'center', margin: '0 auto 16px',
      }}
    >
      <Calendar size={28} color={NG.primary} />
    </div>
    <h3 style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: 700, fontSize: isMobile ? 16 : 18, color: '#1C1917', margin: '0 0 8px' }}>
      Tidak Ada Konsultasi
    </h3>
    <p style={{ fontFamily: 'var(--font-heading), sans-serif', fontSize: 14, color: '#78716C', margin: '0 0 24px' }}>
      Belum ada konsultasi dengan status "{STATUS_CONFIG[activeStatus].label}".
    </p>
    <button
      onClick={() => navigate('/tele-nutritionist')}
      style={{
        padding: '11px 24px', background: NG.primary,
        color: '#fff', border: 'none', borderRadius: 10,
        fontFamily: 'Montserrat, sans-serif', fontSize: 14, fontWeight: 700, cursor: 'pointer',
      }}
    >
      Cari Spesialis
    </button>
  </div>
)

// ─── Konsultasi Saya Page ─────────────────────────────────────────────────────
export default function KonsultasiSaya() {
  const { user } = useAuth()
  const isNutritionist = user?.role === 'AHLI_GIZI'
  const navigate = useNavigate()
  const bp = useBreakpoint()
  const isMobile = bp === 'mobile'
  const isTablet = bp === 'tablet'
  const paddingInline = getPaddingInline(bp)

  const [activeStatus, setActiveStatus] = useState<StatusType>('Akan Datang')
  const [konsultasiList, setKonsultasiList] = useState<Konsultasi[]>([])
  const [loading, setLoading] = useState(true)

  const [rescheduleTarget, setRescheduleTarget] = useState<Konsultasi | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Konsultasi | null>(null)
  const [summaryTarget, setSummaryTarget] = useState<number | null>(null)
  const [followUpEditTarget, setFollowUpEditTarget] = useState<Konsultasi | null>(null)
  const [userFollowUpTarget, setUserFollowUpTarget] = useState<number | null>(null)

  const fetchConsultations = useCallback(async () => {
    try {
      const data = await teleNutritionistService.getMyConsultations()
      setKonsultasiList(data.map((row) => mapConsultation(row as unknown as ApiConsultationRow)))
    } catch (error) {
      console.error('Failed to fetch consultations:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(() => fetchConsultations())
  }, [fetchConsultations])

  const filteredKonsultasi = konsultasiList.filter(k => k.status === activeStatus)

  const handleRescheduleConfirm = async (newDate: string, newTime: string) => {
    if (!rescheduleTarget?.rawId) return
    try {
      const [hh = '09', mm = '00'] = newTime.split(':')
      const iso = new Date(`${newDate}T${hh.padStart(2, '0')}:${mm.padStart(2, '0')}:00+07:00`).toISOString()
      await teleNutritionistService.reschedule(rescheduleTarget.rawId, iso)
      setRescheduleTarget(null)
      await fetchConsultations()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      alert(msg || 'Gagal menjadwalkan ulang.')
    }
  }

  const handlePay = async (konsultasi: Konsultasi) => {
    if (!konsultasi.transaksi?.snapToken) {
      alert('Token pembayaran tidak ditemukan. Silakan hubungi admin.')
      return
    }

    const fallbackKey = (import.meta.env.VITE_MIDTRANS_CLIENT_KEY || '').trim()
    const clientKey = (konsultasi.midtransClientKey || fallbackKey || '').trim()
    if (!clientKey) {
      alert('Konfigurasi Midtrans client key belum tersedia.')
      return
    }
    await loadMidtransSnapScript(clientKey, Boolean(konsultasi.midtransIsProduction))

    if (window.snap) {
      window.snap.pay(konsultasi.transaksi.snapToken, {
        onSuccess: async () => {
          if (konsultasi.rawId) {
            try {
              await teleNutritionistService.confirmPayment(konsultasi.rawId)
            } catch (err) {
              console.error('confirmPayment error:', err)
            }
          }
          await fetchConsultations()
        },
        onPending: () => {
          void fetchConsultations()
        },
        onError: () => alert('Pembayaran gagal.'),
        onClose: () => {
          void fetchConsultations()
        }
      })
    }
  }

  const handleCancelConfirm = async (reason: string) => {
    if (!cancelTarget) return
    try {
      const id = cancelTarget.rawId ?? parseInt(cancelTarget.id.replace('LM-', ''), 10)
      await teleNutritionistService.cancel(id, reason)
      setCancelTarget(null)
      await fetchConsultations()
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      alert(msg || 'Gagal membatalkan konsultasi.')
    }
  }

  const countByStatus = (status: StatusType) => konsultasiList.filter(k => k.status === status).length

  return (
    <>
      <div
        style={{
          minHeight: '70vh',
          background: '#FAFAF9',
          fontFamily: 'var(--font-heading), sans-serif',
        }}
      >
        <div
          style={{
            maxWidth: 1280,
            margin: '0 auto',
            paddingInline,
            paddingTop: isMobile ? 20 : isTablet ? 28 : 36,
            paddingBottom: 80,
            boxSizing: 'border-box',
          }}
        >
          {/* ── Back Button ── */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            style={{ marginBottom: 20 }}
          >
            <button
              onClick={() => navigate('/tele-nutritionist')}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                padding: '8px 18px', background: '#fff',
                border: '1.5px solid #E7E5E4', borderRadius: 9999,
                fontFamily: 'var(--font-heading), sans-serif', fontSize: 13,
                fontWeight: 600, color: '#44403C', cursor: 'pointer', transition: 'all 0.2s',
              }}
              onMouseEnter={e => {
                const el = e.currentTarget as HTMLElement
                el.style.borderColor = NG.primary; el.style.color = NG.primary
              }}
              onMouseLeave={e => {
                const el = e.currentTarget as HTMLElement
                el.style.borderColor = '#E7E5E4'; el.style.color = '#44403C'
              }}
            >
              <ArrowLeft size={14} />
              Kembali
            </button>
          </motion.div>

          {/* ── Page Header ── */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: 'easeOut', delay: 0.05 }}
            style={{ marginBottom: isMobile ? 20 : isTablet ? 24 : 32 }}
          >
            <h1
              style={{
                fontFamily: 'Montserrat, sans-serif', fontWeight: 900,
                fontSize: isMobile ? 24 : isTablet ? 28 : 34,
                color: '#1C1917',
                margin: '0 0 8px', letterSpacing: '-0.5px',
              }}
            >
              Konsultasi Saya
            </h1>
            <p
              style={{
                fontFamily: 'var(--font-heading), sans-serif',
                fontSize: isMobile ? 13 : 15,
                color: '#78716C', margin: 0, lineHeight: 1.6,
              }}
            >
              Kelola jadwal janji temu Anda dan tinjau sesi sebelumnya bersama ahli gizi kami.
            </p>
          </motion.div>

          {loading && (
            <div style={{ padding: '40px 0', textAlign: 'center', color: '#78716C' }}>
              Memuat konsultasi...
            </div>
          )}

          {!loading && (isMobile || isTablet) && (
            <div>
              {/* Dropdown selector */}
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, ease: 'easeOut', delay: 0.08 }}
                style={{ marginBottom: 16 }}
              >
                <div style={{ position: 'relative' }}>
                  <select
                    value={activeStatus}
                    onChange={e => setActiveStatus(e.target.value as StatusType)}
                    style={{
                      width: '100%',
                      padding: '12px 44px 12px 16px',
                      borderRadius: 12,
                      border: `1.5px solid ${STATUS_CONFIG[activeStatus].border}`,
                      background: STATUS_CONFIG[activeStatus].bg,
                      color: STATUS_CONFIG[activeStatus].text,
                      fontFamily: 'var(--font-heading), sans-serif',
                      fontSize: 14,
                      fontWeight: 700,
                      cursor: 'pointer',
                      appearance: 'none',
                      WebkitAppearance: 'none',
                      outline: 'none',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
                    }}
                  >
                    {STATUS_TABS.map(status => {
                      const count = konsultasiList.filter(k => k.status === status).length
                      return (
                        <option key={status} value={status}>
                          {STATUS_CONFIG[status].label}{count > 0 ? ` (${count})` : ''}
                        </option>
                      )
                    })}
                  </select>
                  {/* Chevron icon */}
                  <div style={{
                    position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)',
                    pointerEvents: 'none',
                  }}>
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                      <path d="M4 6l4 4 4-4" stroke={STATUS_CONFIG[activeStatus].text} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                </div>
              </motion.div>

              {/* Cards */}
              <AnimatePresence mode='wait'>
                <motion.div
                  key={activeStatus}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.3, ease: 'easeOut' }}
                >
                  {filteredKonsultasi.length > 0 ? (
                    filteredKonsultasi.map(k => (
                      <KonsultasiCard
                        key={k.id}
                        konsultasi={k}
                        isMobile={isMobile}
                        isNutritionist={isNutritionist}
                        onReschedule={setRescheduleTarget}
                        onCancel={setCancelTarget}
                        onPay={handlePay}
                        onViewSummary={(item) => setSummaryTarget(item.rawId || Number(item.id.replace('LM-', '')))}
                        onOpenFollowUpForm={(item) => setFollowUpEditTarget(item)}
                        onViewFollowUp={(item) => setUserFollowUpTarget(item.rawId || Number(item.id.replace('LM-', '')))}
                      />
                    ))
                  ) : (
                    <EmptyState activeStatus={activeStatus} navigate={navigate} isMobile={isMobile} />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          )}

          {/* ── DESKTOP: Sidebar Tabs + Cards ── */}
          {!loading && !isMobile && !isTablet && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '250px 1fr',
                gap: 28,
                alignItems: 'start',
              }}
            >
              {/* Left Sidebar: Status Tabs */}
              <motion.div
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, ease: 'easeOut', delay: 0.08 }}
                style={{
                  position: 'sticky',
                  top: 24,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  background: '#fff',
                  border: '1.5px solid #E7E5E4',
                  borderRadius: 16,
                  padding: '12px',
                  boxShadow: '0 2px 12px rgba(0,0,0,0.05)',
                }}
              >
                <p style={{
                  margin: '4px 8px 8px',
                  fontFamily: 'Montserrat, sans-serif',
                  fontWeight: 700,
                  fontSize: 11,
                  color: '#A8A29E',
                  letterSpacing: '1px',
                  textTransform: 'uppercase',
                }}>Filter Status</p>
                {STATUS_TABS.map((status) => {
                  const cfg = STATUS_CONFIG[status]
                  const StatusIcon = cfg.icon
                  const isActive = activeStatus === status
                  const count = countByStatus(status)

                  return (
                    <button
                      key={status}
                      onClick={() => setActiveStatus(status)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '10px 12px',
                        borderRadius: 10,
                        border: isActive ? `1.5px solid ${cfg.border}` : '1.5px solid transparent',
                        background: isActive ? cfg.bg : 'transparent',
                        color: isActive ? cfg.text : '#78716C',
                        fontFamily: 'var(--font-heading), sans-serif',
                        fontSize: 13,
                        fontWeight: isActive ? 700 : 500,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        transition: 'all 0.18s',
                        width: '100%',
                        textAlign: 'left',
                      }}
                      onMouseEnter={e => {
                        if (!isActive) {
                          (e.currentTarget as HTMLElement).style.background = '#F5F5F4'
                          ;(e.currentTarget as HTMLElement).style.borderColor = '#E7E5E4'
                        }
                      }}
                      onMouseLeave={e => {
                        if (!isActive) {
                          (e.currentTarget as HTMLElement).style.background = 'transparent'
                          ;(e.currentTarget as HTMLElement).style.borderColor = 'transparent'
                        }
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <StatusIcon size={14} strokeWidth={2} />
                        <span>{cfg.label}</span>
                      </div>
                      {count > 0 && (
                        <span
                          style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            minWidth: 20, height: 20, borderRadius: 9999,
                            background: isActive ? cfg.accent : '#E7E5E4',
                            color: isActive ? '#fff' : '#78716C',
                            fontFamily: 'Montserrat, sans-serif', fontSize: 11, fontWeight: 700,
                            flexShrink: 0,
                          }}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  )
                })}
              </motion.div>

              {/* Right: Cards */}
              <div>
                <AnimatePresence mode='wait'>
                  <motion.div
                    key={activeStatus}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.3, ease: 'easeOut' }}
                  >
                    {filteredKonsultasi.length > 0 ? (
                      filteredKonsultasi.map(k => (
                        <KonsultasiCard
                          key={k.id}
                          konsultasi={k}
                          isMobile={isMobile}
                          isNutritionist={isNutritionist}
                          onReschedule={setRescheduleTarget}
                          onCancel={setCancelTarget}
                          onPay={handlePay}
                          onViewSummary={(item) => setSummaryTarget(item.rawId || Number(item.id.replace('LM-', '')))}
                          onOpenFollowUpForm={(item) => setFollowUpEditTarget(item)}
                          onViewFollowUp={(item) => setUserFollowUpTarget(item.rawId || Number(item.id.replace('LM-', '')))}
                        />
                      ))
                    ) : (
                      <EmptyState activeStatus={activeStatus} navigate={navigate} isMobile={false} />
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Reschedule Modal ── */}
      <AnimatePresence>
        {rescheduleTarget && (
          <RescheduleModal
            key='reschedule'
            konsultasi={rescheduleTarget}
            onClose={() => setRescheduleTarget(null)}
            onConfirm={handleRescheduleConfirm}
          />
        )}
      </AnimatePresence>

      {/* ── Cancel Modal ── */}
      <AnimatePresence>
        {cancelTarget && (
          <CancelModal
            key='cancel'
            konsultasi={cancelTarget}
            onClose={() => setCancelTarget(null)}
            onConfirm={handleCancelConfirm}
          />
        )}
      </AnimatePresence>

      {/* ── User Condition Summary Modal (Ahli Gizi) ── */}
      <AnimatePresence>
        {summaryTarget && (
          <UserSummaryModal
            key='summary'
            consultationId={summaryTarget}
            open={!!summaryTarget}
            onClose={() => setSummaryTarget(null)}
          />
        )}
      </AnimatePresence>

      {/* ── Nutritionist Follow-Up Modal (Input/Edit) ── */}
      <AnimatePresence>
        {followUpEditTarget && (
          <NutritionistFollowUpModal
            key='nutritionist-follow-up'
            consultation={followUpEditTarget}
            open={!!followUpEditTarget}
            onClose={() => setFollowUpEditTarget(null)}
            onSuccess={() => fetchConsultations()}
          />
        )}
      </AnimatePresence>

      {/* ── User Follow-Up Modal (Patient View) ── */}
      <AnimatePresence>
        {userFollowUpTarget && (
          <UserFollowUpModal
            key='user-follow-up'
            consultationId={userFollowUpTarget}
            open={!!userFollowUpTarget}
            onClose={() => setUserFollowUpTarget(null)}
          />
        )}
      </AnimatePresence>
    </>
  )
}