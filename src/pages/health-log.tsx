import { useState, useEffect, useRef, useMemo } from 'react'
import { useAuth } from '../context/AuthContext'
import { Plus, X } from 'lucide-react'
import { motion } from 'motion/react'

import {
  healthLogService,
  mapLogToRow,
  MOOD_STR_TO_INT,
  MOOD_INT_TO_KEY,
  CATEGORY_TO_PROFILE,
  toISODate,
  getLocalISODate,
  isoToDDMMYYYY,
  type ContextualInsight,
  type ApiHealthLog,
  type FieldPeriod,
} from '../services/healthLog.service'
import {
  STATUS_COLORS,
  PERIOD_LABELS,
  DEFAULT_PERIOD,
  BREASTFEEDING_MIN_SESSIONS,
  getFluidTargets,
  buildFieldInsights,
  generateContextualInsight,
  useBabyAgeMonths,
  buildFallbackInsight,
  type RoleType,
  type FieldInsights,
} from '../components/health-insight-rules'
import {
  ContextualInsightDetailModal,
  ContextualInsightSection,
  IconClose,
} from '../components/health-insight'
import iconPill from '../assets/icons/icon-pill.svg'
import iconFluid from '../assets/icons/icon-fluid.svg'
import iconMoon from '../assets/icons/icon-moon.svg'
import iconSmile from '../assets/icons/icon-smile.svg'
import iconCycle from '../assets/icons/icon-cycle.svg'
import iconWeight from '../assets/icons/icon-weight.svg'
import iconBreastfeeding from '../assets/icons/icon-breastfeeding.svg'
import iconTrendUp from '../assets/icons/icon-trend-up.svg'
import iconAnemia from '../assets/icons/icon-anemia.svg'
import iconDelete from '../assets/icons/icon-delete.svg'
import iconEdit from '../assets/icons/icon-edit.svg'
import iconCheckSuccess from '../assets/icons/icon-check-success.svg'
import iconError from '../assets/icons/icon-error.svg'
import iconGlass from '../assets/icons/icon-glass.svg'
import iconMoonForm from '../assets/icons/icon-moon-form.svg'
import iconCalendar from '../assets/icons/icon-calendar.svg'
import iconCheckbox from '../assets/icons/icon-checkbox.svg'
import iconCalendarPeriod from '../assets/icons/icon-calendar-period.svg'

// ─── Tipe data halaman ────────────────────────────────────────────────────────
type CategoryType = 'teenage' | 'pregnant' | 'breastfeeding'
type SaveStatus = 'idle' | 'success' | 'error'

type LogRow = {
  id?: number
  day: string
  date: string
  mood: string
  sleep: string
  fluid: string
  supplement: string
  specific: string
}


/** Label tab dan badge per peran. */
const CATEGORY_META: Record<CategoryType, { tab: string; badge: string }> = {
  teenage: { tab: 'Remaja', badge: 'REMAJA PUTRI' },
  pregnant: { tab: 'Ibu Hamil', badge: 'IBU HAMIL' },
  breastfeeding: { tab: 'Menyusui', badge: 'IBU MENYUSUI' },
}


// ─── Ukuran layar: mobile, tablet, atau desktop ───────────────────────────────
const useBreakpoint = () => {
  const [bp, setBp] = useState<'mobile' | 'tablet' | 'desktop'>('desktop')
  useEffect(() => {
    const update = () => { const w = window.innerWidth; setBp(w < 640 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop') }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  return bp
}

// ─── Pilihan mood di form ─────────────────────────────────────────────────────
const MOOD_OPTIONS = [
  { emoji: '😫', label: 'LELAH', value: 'lelah' },
  { emoji: '😔', label: 'SEDIH', value: 'sedih' },
  { emoji: '😐', label: 'BIASA', value: 'biasa' },
  { emoji: '🙂', label: 'NYAMAN', value: 'nyaman' },
  { emoji: '🤩', label: 'BAHAGIA', value: 'bahagia' },
]

// ─── Ikon kartu indikator dan tabel ───────────────────────────────────────────
const PillIconSvg = () => <img src={iconPill} alt="" width={18} height={18} />
const FluidIconSvg = () => <img src={iconFluid} alt="" width={16} height={18} />
const MoonIconSvg = () => <img src={iconMoon} alt="" width={18} height={18} />
const SmileIconSvg = () => <img src={iconSmile} alt="" width={18} height={18} />
const CalendarIconSvg = () => <img src={iconCycle} alt="" width={18} height={18} />
const WeightIconSvg = () => <img src={iconWeight} alt="" width={18} height={18} />
const DropIconSvg = () => <img src={iconBreastfeeding} alt="" width={16} height={18} />
const TrendUpIconSvg = () => <img src={iconTrendUp} alt="" width={12} height={7} />
const AnemiaIconSvg = () => <img src={iconAnemia} alt="" width={18} height={18} />
const IconDelete = () => <img src={iconDelete} alt="" width={14} height={14} />
const IconEdit = () => <img src={iconEdit} alt="" width={14} height={14} />

// ─── Notifikasi hasil simpan ──────────────────────────────────────────────────
const SaveNotification = ({ saveStatus, errorMessage, onClose }: { saveStatus: SaveStatus; errorMessage?: string; onClose: () => void }) => {
  if (saveStatus !== 'success' && saveStatus !== 'error') return null
  const isSuccess = saveStatus === 'success'
  return (
    <div className="flex items-center gap-2 px-3.5 py-2 rounded-full shadow-md flex-shrink-0 whitespace-nowrap" style={{ background: isSuccess ? '#628141' : '#ef4444' }}>
      <div className="w-5 h-5 flex items-center justify-center rounded-full bg-white flex-shrink-0">
        {isSuccess ? <img src={iconCheckSuccess} alt="" width={10} height={8} /> : <img src={iconError} alt="" width={10} height={10} />}
      </div>
      <span className="font-[Montserrat,sans-serif] font-semibold text-[12px] text-white">
        {isSuccess ? 'Data tersimpan!' : (errorMessage || 'Gagal menyimpan!')}
      </span>
      <button onClick={onClose} className="hover:opacity-80 transition-opacity">
        <X size={11} className="text-white" />
      </button>
    </div>
  )
}

// ─── Kerangka kartu indikator + tombol Detail ─────────────────────────────────
const StatCardBase = ({ icon, iconBg, label, children, sub, fieldInsight }: {
  icon: React.ReactNode; iconBg: string; label: string
  children: React.ReactNode; sub: React.ReactNode; fieldInsight?: ContextualInsight
}) => {
  const [modalOpen, setModalOpen] = useState(false)
  const c = STATUS_COLORS[fieldInsight?.status ?? 'info']
  return (
    <>
      <div
        className="rounded-2xl border shadow-sm flex-1 min-w-0 transition-colors"
        style={{ background: c.bg, borderColor: c.border }}
      >
        <div className="flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2 w-full">
            <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: iconBg }}>{icon}</div>
            <span className="text-[9px] font-semibold text-[#a8a29e] tracking-[0.5px] uppercase font-[Inter,sans-serif] flex-1 leading-tight">{label}</span>
            <button
              onClick={() => setModalOpen(true)}
              className="flex items-center gap-1 font-[Montserrat,sans-serif] font-semibold text-[10px] px-2 py-1 rounded-full transition-all hover:opacity-90 active:scale-95 flex-shrink-0"
              style={{ background: c.badgeBg, color: c.badgeText, border: `1px solid ${c.badgeBorder}` }}
            >
              Detail <span className="text-[11px] leading-none">→</span>
            </button>
          </div>
          {children}
          <div className="text-[10px] font-[Inter,sans-serif]" style={{ color: c.badgeText }}>{sub}</div>
        </div>
      </div>
      {modalOpen && (
        <ContextualInsightDetailModal
          insight={fieldInsight ?? buildFallbackInsight(label)}
          onClose={() => setModalOpen(false)}
        />
      )}
    </>
  )
}

// ─── Kartu tiap indikator ─────────────────────────────────────────────────────
type FieldInsightProps = { fieldInsight?: ContextualInsight }

const SupplementCard = ({ label = 'ASUPAN SUPLEMEN', category, value, fieldInsight }: { label?: string; category: CategoryType; value: number | null } & FieldInsightProps) => {
  // CHI-11 (ibu hamil), CHI-13 (ibu menyusui), CHI-12 (remaja putri)
  const targetLabel = category === 'pregnant' ? 'Target: 1 TTD/MMS per hari'
    : category === 'breastfeeding' ? 'Target: 1 TTD per hari' : 'Target: 1 TTD per minggu'
  return (
    <StatCardBase icon={<PillIconSvg />} iconBg="#fef2f2" label={label} fieldInsight={fieldInsight} sub={<>{targetLabel}</>}>
      {value === null ? <span style={{ fontFamily: 'Inter,sans-serif', fontSize: 16, color: '#cbd5e1', fontWeight: 700 }}>Belum ada data</span> : (
        <div className="flex flex-col gap-1">
          <span className="font-black text-[20px] text-[#1c1917] font-[Inter,sans-serif] leading-none">{value}%</span>
          <div className="w-full h-1.5 bg-white/60 rounded-full overflow-hidden">
            <div className="h-full bg-red-400 rounded-full" style={{ width: `${value}%` }} />
          </div>
        </div>
      )}
    </StatCardBase>
  )
}

const FluidStatCard = ({ target, value, fieldInsight }: { target: number; value: number | null } & FieldInsightProps) => {
  return (
    <StatCardBase icon={<FluidIconSvg />} iconBg="#eff6ff" label="CAIRAN" fieldInsight={fieldInsight}
      sub={value !== null ? <>{target - value > 0 ? `${target - value} gelas lagi!` : 'Target tercapai!'}</> : <>Catatan hari ini</>}
    >
      {value === null ? <span style={{ fontFamily: 'Inter,sans-serif', fontSize: 16, color: '#cbd5e1', fontWeight: 700 }}>Belum ada data</span> : (
        <div className="flex flex-col gap-1">
          <div className="flex items-baseline gap-1">
            <span className="font-black text-[20px] text-[#1c1917] font-[Inter,sans-serif] leading-none">{value}/{target}</span>
            <span className="text-sm text-[#78716c] font-[Inter,sans-serif]">Gelas</span>
          </div>
          <div className="flex gap-1">
            {Array.from({ length: target }, (_, i) => (
              <div key={i} className={`flex-1 h-1.5 rounded-full ${i < value ? 'bg-blue-400' : 'bg-white/60'}`} />
            ))}
          </div>
        </div>
      )}
    </StatCardBase>
  )
}

/** Teks kecil di bawah kartu: judul insight atau status catatan hari ini. */
const insightSub = (fieldInsight: ContextualInsight | undefined, value: unknown) =>
  value === null ? <>Catatan hari ini</>
  : fieldInsight ? (
    <span className="flex items-center gap-1">
      {fieldInsight.status === 'safe' && <TrendUpIconSvg />}
      <span>{fieldInsight.title}</span>
    </span>
  ) : <>Tercatat hari ini</>

const RestStatCard = ({ value, fieldInsight }: { category: CategoryType; value: number | null } & FieldInsightProps) => (
  <StatCardBase icon={<MoonIconSvg />} iconBg="#f5f3ff" label="ISTIRAHAT" fieldInsight={fieldInsight} sub={insightSub(fieldInsight, value)}>
    {value === null ? <span style={{ fontFamily: 'Inter,sans-serif', fontSize: 16, color: '#cbd5e1', fontWeight: 700 }}>Belum ada data</span> : (
      <div className="flex items-baseline gap-1">
        <span className="font-black text-[20px] text-[#1c1917] font-[Inter,sans-serif] leading-none">{value}</span>
        <span className="text-sm text-[#78716c] font-[Inter,sans-serif]">jam</span>
      </div>
    )}
  </StatCardBase>
)

const MOOD_INT_LABELS: Record<number, { emoji: string; label: string }> = {
  5: { emoji: '😄', label: 'Bahagia' },
  4: { emoji: '😊', label: 'Nyaman' },
  3: { emoji: '😐', label: 'Biasa' },
  2: { emoji: '😴', label: 'Lelah' },
  1: { emoji: '😢', label: 'Sedih' },
}

const MoodStatCard = ({ value, fieldInsight }: { category: CategoryType; value: number | null } & FieldInsightProps) => {
  const moodInfo = value !== null ? MOOD_INT_LABELS[value] : null
  return (
    <StatCardBase icon={<SmileIconSvg />} iconBg="#f0fdf4" label="SUASANA HATI" fieldInsight={fieldInsight} sub={insightSub(fieldInsight, value)}>
      {value === null ? <span style={{ fontFamily: 'Inter,sans-serif', fontSize: 16, color: '#cbd5e1', fontWeight: 700 }}>Belum ada data</span> : (
        <div className="flex items-baseline gap-1.5">
          <span className="text-xl leading-none">{moodInfo?.emoji}</span>
          <span className="font-black text-[20px] text-[#1c1917] font-[Inter,sans-serif] leading-none capitalize">{moodInfo?.label}</span>
        </div>
      )}
    </StatCardBase>
  )
}

const CycleStatCard = ({ value, fieldInsight }: { value: string | null } & FieldInsightProps) => (
  <StatCardBase icon={<CalendarIconSvg />} iconBg="#fdf2f8" label="PEMANTAU SIKLUS" fieldInsight={fieldInsight} sub={insightSub(fieldInsight, value)}>
    {value === null ? <span style={{ fontFamily: 'Inter,sans-serif', fontSize: 16, color: '#cbd5e1', fontWeight: 700 }}>Belum ada data</span> : (
      <span className="font-black text-[20px] text-[#1c1917] font-[Inter,sans-serif] leading-none">{value}</span>
    )}
  </StatCardBase>
)

const MomWeightCard = ({ value, fieldInsight }: { value: number | null } & FieldInsightProps) => (
  <StatCardBase icon={<WeightIconSvg />} iconBg="#fdf2f8" label="BERAT BADAN IBU" fieldInsight={fieldInsight} sub={insightSub(fieldInsight, value)}>
    {value === null ? <span style={{ fontFamily: 'Inter,sans-serif', fontSize: 16, color: '#cbd5e1', fontWeight: 700 }}>Belum ada data</span> : (
      <div className="flex items-baseline gap-1">
        <span className="font-black text-[20px] text-[#1c1917] font-[Inter,sans-serif] leading-none">{value}</span>
        <span className="text-sm text-[#78716c] font-[Inter,sans-serif]">kg</span>
      </div>
    )}
  </StatCardBase>
)

const BreastfeedingStatCard = ({ value, fieldInsight }: { value: number | null } & FieldInsightProps) => (
  <StatCardBase icon={<DropIconSvg />} iconBg="#fdf2f8" label="MENYUSUI & MEMERAH ASI" fieldInsight={fieldInsight} sub={insightSub(fieldInsight, value)}>
    {value === null ? <span style={{ fontFamily: 'Inter,sans-serif', fontSize: 16, color: '#cbd5e1', fontWeight: 700 }}>Belum ada data</span> : (
      <div className="flex items-baseline gap-1">
        <span className="font-black text-[20px] text-[#1c1917] font-[Inter,sans-serif] leading-none">{value}</span>
        <span className="text-sm text-[#78716c] font-[Inter,sans-serif]">sesi</span>
      </div>
    )}
  </StatCardBase>
)

// ─── Susunan kartu indikator sesuai ukuran layar ──────────────────────────────

const StatsGrid = ({ category, bp, todayLog, fieldInsights, fluidTarget }: {
  category: CategoryType
  bp: 'mobile' | 'tablet' | 'desktop'
  todayLog: ApiHealthLog | null
  fieldInsights: FieldInsights
  fluidTarget: number
}) => {
  const suppLabel = category === 'pregnant' ? 'ASUPAN TTD/MMS' : 'ASUPAN TTD'
  const hasData = todayLog !== null && todayLog.profile_type === CATEGORY_TO_PROFILE[category]
  const todaySuppPct = hasData && todayLog ? (todayLog.took_supplement ? 100 : 0) : null
  const todayGlasses = hasData && todayLog ? todayLog.water_glasses : null
  const todaySleep = hasData && todayLog ? todayLog.sleep_hours : null
  const todayMood = hasData && todayLog ? todayLog.mood : null
  const todayMensStr = hasData && todayLog ? (todayLog.is_menstruating ? 'Sedang haid' : 'Tidak haid') : null
  const todayWeight = hasData && todayLog?.weight_kg != null ? todayLog.weight_kg : null
  const todayNursing = hasData && todayLog?.breastfeeding_count != null ? todayLog.breastfeeding_count : null

  const card5 = category === 'teenage' ? <CycleStatCard value={todayMensStr} fieldInsight={fieldInsights.cycle} />
    : category === 'pregnant' ? <MomWeightCard value={todayWeight} fieldInsight={fieldInsights.weight} />
    : <BreastfeedingStatCard value={todayNursing} fieldInsight={fieldInsights.breastfeeding} />

  if (bp === 'mobile') return (
    <div className="flex flex-col gap-3 w-full">
      <SupplementCard label={suppLabel} category={category} value={todaySuppPct} fieldInsight={fieldInsights.supplement} />
      <FluidStatCard target={fluidTarget} value={todayGlasses} fieldInsight={fieldInsights.hydration} />
      <RestStatCard category={category} value={todaySleep} fieldInsight={fieldInsights.sleep} />
      <MoodStatCard category={category} value={todayMood} fieldInsight={fieldInsights.mood} />
      {card5}
    </div>
  )
  if (bp === 'tablet') return (
    <div className="flex flex-col gap-3 w-full">
      <div className="grid grid-cols-3 gap-3">
        <SupplementCard label={suppLabel} category={category} value={todaySuppPct} fieldInsight={fieldInsights.supplement} />
        <FluidStatCard target={fluidTarget} value={todayGlasses} fieldInsight={fieldInsights.hydration} />
        <RestStatCard category={category} value={todaySleep} fieldInsight={fieldInsights.sleep} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <MoodStatCard category={category} value={todayMood} fieldInsight={fieldInsights.mood} />
        {card5}
      </div>
    </div>
  )
  return (
    <div className="flex gap-4 w-full">
      <SupplementCard label={suppLabel} category={category} value={todaySuppPct} fieldInsight={fieldInsights.supplement} />
      <FluidStatCard target={fluidTarget} value={todayGlasses} fieldInsight={fieldInsights.hydration} />
      <RestStatCard category={category} value={todaySleep} fieldInsight={fieldInsights.sleep} />
      <MoodStatCard category={category} value={todayMood} fieldInsight={fieldInsights.mood} />
      {card5}
    </div>
  )
}

// ─── Tabel riwayat catatan ────────────────────────────────────────────────────
const LogsTable = ({ data, category, isMobile, onEdit, onDelete }: {
  data: LogRow[]; category: CategoryType; isMobile: boolean
  onEdit?: (index: number) => void
  onDelete?: (index: number) => void
}) => {
  const specificHeader = category === 'teenage' ? 'Menstruasi' : category === 'pregnant' ? 'Berat Badan' : 'Menyusui'
  const supplementHeader = category === 'pregnant' ? 'TTD/MMS' : 'TTD'
  const showActions = !!onEdit
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse" style={{ minWidth: showActions ? '620px' : '540px', tableLayout: 'fixed' }}>
        <colgroup>
          <col style={{ width: '44px' }} />
          <col style={{ width: showActions ? '18%' : '22%' }} />
          <col style={{ width: '13%' }} />
          <col style={{ width: '9%' }} />
          <col style={{ width: '11%' }} />
          <col style={{ width: '13%' }} />
          <col style={{ width: showActions ? '14%' : '17%' }} />
          {showActions && <col style={{ width: '88px' }} />}
        </colgroup>
        <thead>
          <tr className="border-b border-slate-100">
            {['Hari', 'Tanggal', 'Suasana Hati', 'Tidur', 'Cairan', supplementHeader, specificHeader, ...(showActions ? ['Aksi'] : [])].map(col => (
              <th key={col} className="font-[Montserrat,sans-serif] font-bold text-[10px] uppercase tracking-[0.5px] text-slate-400 pb-3 whitespace-nowrap text-left px-2 first:pl-0">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i} className="transition-colors hover:bg-slate-50" style={{ borderBottom: i < data.length - 1 ? '1px solid #f8fafc' : 'none' }}>
              <td className="py-2.5 px-2 first:pl-0">
                <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
                  <span className="text-[10px] font-semibold text-[#a8a29e] font-[Inter,sans-serif]">{row.day}</span>
                </div>
              </td>
              <td className={`py-2.5 px-2 font-[Montserrat,sans-serif] font-medium text-slate-700 whitespace-nowrap overflow-hidden ${isMobile ? 'text-xs' : 'text-sm'}`}>{row.date}</td>
              <td className={`py-2.5 px-2 font-[Montserrat,sans-serif] font-semibold text-slate-800 ${isMobile ? 'text-xs' : 'text-sm'}`}>{row.mood}</td>
              <td className={`py-2.5 px-2 font-[Montserrat,sans-serif] font-bold text-slate-900 ${isMobile ? 'text-xs' : 'text-sm'}`}>{row.sleep}</td>
              <td className={`py-2.5 px-2 font-[Montserrat,sans-serif] font-medium text-slate-700 ${isMobile ? 'text-xs' : 'text-sm'}`}>{row.fluid}</td>
              <td className="py-2.5 px-2">
                <span className={`font-[Montserrat,sans-serif] font-semibold text-[10px] rounded-full px-2 py-0.5 whitespace-nowrap ${row.supplement.startsWith('✓') ? 'text-[#628141] bg-[rgba(98,129,65,0.12)]' : 'text-slate-400 bg-slate-100'}`}>
                  {row.supplement}
                </span>
              </td>
              <td className="py-2.5 px-2">
                <span className="font-[Montserrat,sans-serif] font-bold text-[10px] text-[#628141] bg-[rgba(98,129,65,0.1)] py-[3px] px-[8px] rounded-full whitespace-nowrap">
                  {row.specific}
                </span>
              </td>
              {showActions && (
                <td className="py-2.5 px-2">
                  <div className="flex items-center gap-1">
                    <button onClick={() => onEdit && onEdit(i)} title="Edit"
                      className="w-7 h-7 flex items-center justify-center rounded-md text-[#628141] hover:bg-[rgba(98,129,65,0.1)] transition-colors border-none bg-transparent cursor-pointer">
                      <IconEdit />
                    </button>
                    <button onClick={() => onDelete && onDelete(i)} title="Delete"
                      className="w-7 h-7 flex items-center justify-center rounded-md text-red-500 hover:bg-red-50 transition-colors border-none bg-transparent cursor-pointer">
                      <IconDelete />
                    </button>
                  </div>
                </td>
              )}
            </tr>
          ))}
          {data.length === 0 && (
            <tr>
              <td colSpan={showActions ? 8 : 7} className="py-8 text-center font-[Montserrat,sans-serif] text-sm text-slate-400">
                Belum ada data tercatat.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

// ─── Modal seluruh riwayat ────────────────────────────────────────────────────
const AllLogsModal = ({ open, onClose, category, logs, onEdit, onDelete }: {
  open: boolean; onClose: () => void; category: CategoryType
  logs: LogRow[]; onEdit: (i: number) => void; onDelete: (i: number) => void
}) => {
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-slate-100 flex-shrink-0">
          <div className="flex flex-col gap-0.5">
            <span className="font-[Montserrat,sans-serif] font-bold text-xl text-slate-900">Seluruh Catatan Kesehatan</span>
            <span className="font-[Montserrat,sans-serif] text-sm text-slate-500">Riwayat lengkap</span>
          </div>
          <button onClick={onClose} className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors border-none bg-transparent cursor-pointer ml-4"><IconClose /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <LogsTable data={logs} category={category} isMobile={false} onEdit={(i) => { onEdit(i); onClose() }} onDelete={onDelete} />
        </div>
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 flex-shrink-0">
          <span className="font-[Montserrat,sans-serif] text-sm text-slate-400">{logs.length} riwayat</span>
          <button onClick={onClose} className="font-[Montserrat,sans-serif] font-bold text-sm text-white bg-[#628141] hover:bg-[#3f6212] transition-colors px-5 py-2 rounded-lg border-none cursor-pointer">Tutup</button>
        </div>
      </div>
    </div>
  )
}

// ─── Ringkasan 5 catatan terbaru ──────────────────────────────────────────────
const RecentLogsSection = ({ category, bp, logs, onEdit, onDelete }: {
  category: CategoryType; bp: 'mobile' | 'tablet' | 'desktop'
  logs: LogRow[]; onEdit: (i: number) => void; onDelete: (i: number) => void
}) => {
  const [modalOpen, setModalOpen] = useState(false)
  const isMobile = bp === 'mobile'
  const previewData = logs.slice(0, 5)
  return (
    <div id="recent-logs" className={`bg-white rounded-[24px] border border-[#f0f0ee] shadow-sm ${isMobile ? 'px-4 py-4' : 'px-6 py-5'}`}>
      <div className="flex items-center justify-between mb-4">
        <span className="font-bold text-base text-[#292524] font-['Plus_Jakarta_Sans',sans-serif]">Seluruh Catatan Kesehatan</span>
        <button onClick={() => setModalOpen(true)} className="font-[Montserrat,sans-serif] font-semibold text-xs text-[#65a30d] tracking-[0.6px] uppercase hover:text-[#4d7c0f] bg-transparent border-none cursor-pointer p-0 transition-colors">
          LIHAT SEMUA
        </button>
      </div>
      <LogsTable data={previewData} category={category} isMobile={isMobile} onEdit={onEdit} onDelete={onDelete} />
      <AllLogsModal open={modalOpen} onClose={() => setModalOpen(false)} category={category} logs={logs} onEdit={onEdit} onDelete={onDelete} />
    </div>
  )
}

// ─── Form tambah / ubah catatan ───────────────────────────────────────────────
type LogEntryModalProps = {
  open: boolean; onClose: () => void; category: CategoryType
  saveStatus: SaveStatus; onSave: () => void; saving?: boolean
  mood: string; setMood: (v: string) => void
  fluid: string; setFluid: (v: string) => void
  sleep: string; setSleep: (v: string) => void
  logDate: string; setLogDate: (v: string) => void
  ttdTaken: boolean; setTtdTaken: (v: boolean) => void
  isMenstruating: boolean; setIsMenstruating: (v: boolean) => void
  supplementTaken: boolean; setSupplementTaken: (v: boolean) => void
  momWeight: string; setMomWeight: (v: string) => void
  supplementBfTaken: boolean; setSupplementBfTaken: (v: boolean) => void
  nursingCount: string; setNursingCount: (v: string) => void
  fluidError?: string; sleepError?: string; isEditing?: boolean
  errorMessage?: string
}

const LogEntryModal = (props: LogEntryModalProps) => {
  const {
    open, onClose, category, saveStatus, onSave, saving = false,
    mood, setMood, fluid, setFluid, sleep, setSleep, logDate, setLogDate,
    ttdTaken, setTtdTaken, isMenstruating, setIsMenstruating,
    supplementTaken, setSupplementTaken, momWeight, setMomWeight,
    supplementBfTaken, setSupplementBfTaken, nursingCount, setNursingCount,
    fluidError, sleepError, isEditing, errorMessage
  } = props
  const overlayRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])
  if (!open) return null
  const suppChecked = category === 'teenage' ? ttdTaken : category === 'pregnant' ? supplementTaken : supplementBfTaken
  const suppOnChange = category === 'teenage' ? setTtdTaken : category === 'pregnant' ? setSupplementTaken : setSupplementBfTaken
  const leftTitle = category === 'pregnant' ? 'TTD / MMS' : 'Tablet Tambah Darah (TTD)'
  const leftSubtitle = category === 'pregnant' ? 'Sudah minum TTD/MMS hari ini?' : 'Sudah minum TTD hari ini?'
  const nursingNum = parseInt(nursingCount)
  // CHI-07, CHI-20: penanda di bawah anjuran minimal 8 sesi per hari
  const nursingLow = !isNaN(nursingNum) && nursingNum > 0 && nursingNum < BREASTFEEDING_MIN_SESSIONS
  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px] p-3"
      onClick={(e) => { if (e.target === overlayRef.current) onClose() }}
    >
      <style>{`
        .no-spinner::-webkit-outer-spin-button,
        .no-spinner::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        .no-spinner { -moz-appearance: textfield; appearance: textfield; }
      `}</style>
      <div className="bg-white rounded-[22px] w-full max-w-[640px] shadow-2xl relative overflow-hidden flex flex-col" style={{ maxHeight: '92vh' }}>
        <div className="px-5 pt-4 pb-3 border-b border-slate-100 flex-shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-extrabold text-[20px] text-[#1c1917] leading-none font-[Montserrat,sans-serif] tracking-[-0.8px]">
                {isEditing ? 'Update ' : 'Log '}<span className="text-[#4d7c0f]">Entry</span>
              </h2>
              <p className="text-[10px] text-[#4e653d] font-semibold font-[Montserrat,sans-serif] mt-0.5">
                Pantau kesehatanmu untuk cegah anemia dan stunting.
              </p>
            </div>
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 transition-colors flex-shrink-0">
              <X size={14} className="text-slate-500" />
            </button>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <DateInputField label="Log Date" value={logDate} onChange={setLogDate} />
            {(saveStatus === 'success' || saveStatus === 'error') && (
              <SaveNotification saveStatus={saveStatus} errorMessage={errorMessage} onClose={onClose} />
            )}
          </div>
        </div>
        <div className="overflow-y-auto flex-1">
          <div className="px-5 pt-3 pb-5 flex flex-col gap-3">
            <div className="bg-[#f5f5f4] rounded-[16px] p-3 flex flex-col gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full bg-[#ecfccb] flex items-center justify-center flex-shrink-0"><SmileIconSvg /></div>
                <div>
                  <p className="font-bold text-sm text-[#1c1917] font-[Montserrat,sans-serif]">Pemantau Suasana Hati</p>
                  <p className="text-[10px] text-[#42493b] font-[Montserrat,sans-serif]">Bagaimana perasaanmu hari ini?</p>
                </div>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {MOOD_OPTIONS.map((opt) => (
                  <button key={opt.value} onClick={() => setMood(opt.value)}
                    className={`flex flex-col items-center gap-1 p-2 rounded-xl border-2 transition-all ${mood === opt.value ? 'bg-[#f7fee7] border-[#84cc16]' : 'bg-white border-transparent hover:border-slate-200'}`}>
                    <span className="text-lg leading-none">{opt.emoji}</span>
                    <span className="text-[8px] font-semibold text-[#a8a29e] tracking-[0.5px] uppercase font-[Montserrat,sans-serif]">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white rounded-[16px] shadow-[0px_2px_10px_0px_rgba(0,0,0,0.06)] p-3.5 flex flex-col gap-2.5">
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0 pr-2">
                    <p className="font-bold text-sm text-[#191c1a] font-[Montserrat,sans-serif]">{leftTitle}</p>
                    <p className="text-[10px] text-[#42493b] font-[Montserrat,sans-serif] mt-0.5">{leftSubtitle}</p>
                  </div>
                  <div className="w-9 h-9 rounded-full bg-[#d0ebb8] flex items-center justify-center flex-shrink-0"><AnemiaIconSvg /></div>
                </div>
                <div className="bg-[#e6e9e4] rounded-[40px] h-[52px] flex items-center px-4">
                  <Checkbox checked={suppChecked} onChange={suppOnChange} label="Sudah Konsumsi" />
                </div>
              </div>
              <div className="bg-white rounded-[16px] shadow-[0px_2px_10px_0px_rgba(0,0,0,0.06)] p-3.5 flex flex-col gap-2.5">
                {category === 'teenage' && (
                  <>
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0 pr-2">
                        <p className="font-bold text-sm text-[#191c1a] font-[Montserrat,sans-serif]">Pemantau Siklus</p>
                        <p className="text-[10px] text-[#42493b] font-[Montserrat,sans-serif] mt-0.5">Sedang haid hari ini?</p>
                      </div>
                      <div className="w-9 h-9 rounded-full bg-[rgba(178,83,142,0.15)] flex items-center justify-center flex-shrink-0"><CalendarIconSvg /></div>
                    </div>
                    <div className="bg-[#e6e9e4] rounded-[40px] h-[52px] flex items-center px-4">
                      <Checkbox checked={isMenstruating} onChange={setIsMenstruating} label="Menstruasi" />
                    </div>
                  </>
                )}
                {category === 'pregnant' && (
                  <>
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0 pr-2">
                        <p className="font-bold text-sm text-[#191c1a] font-[Montserrat,sans-serif]">Berat Badan Ibu</p>
                        <p className="text-[10px] text-[#42493b] font-[Montserrat,sans-serif] mt-0.5">Catat berat badan terkini</p>
                      </div>
                      <div className="w-9 h-9 rounded-full bg-[rgba(178,83,142,0.15)] flex items-center justify-center flex-shrink-0"><WeightIconSvg /></div>
                    </div>
                    <div
                      className="relative h-[52px] rounded-[40px] flex items-center px-4 overflow-hidden transition-colors"
                      style={{ background: '#e6e9e4', border: '1.5px solid transparent' }}
                    >
                      <input type="number" value={momWeight} onChange={e => setMomWeight(e.target.value)} placeholder="0" min={0} max={200}
                        className="no-spinner flex-1 bg-transparent outline-none font-['Lexend',sans-serif] font-bold text-[20px] text-[#6b7280] leading-none w-full" />
                      <span className="absolute right-5 font-bold text-sm text-[#42493b] font-[Montserrat,sans-serif]">kg</span>
                    </div>
                  </>
                )}
                {category === 'breastfeeding' && (
                  <>
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0 pr-2">
                        <p className="font-bold text-sm text-[#191c1a] font-[Montserrat,sans-serif]">Menyusui &amp; Memerah ASI</p>
                        <p className="text-[10px] text-[#42493b] font-[Montserrat,sans-serif] mt-0.5">Berapa kali menyusui atau memerah hari ini?</p>
                      </div>
                      <div className="w-9 h-9 rounded-full bg-[rgba(178,83,142,0.15)] flex items-center justify-center flex-shrink-0"><DropIconSvg /></div>
                    </div>
                    <div
                      className="relative h-[52px] rounded-[40px] flex items-center px-4 overflow-hidden transition-colors"
                      style={{ background: nursingLow ? '#FFF8E1' : '#e6e9e4', border: `1.5px solid ${nursingLow ? '#FFE082' : 'transparent'}` }}
                    >
                      <input type="number" value={nursingCount} onChange={e => setNursingCount(e.target.value)} placeholder="0" min={0} max={30}
                        className="no-spinner flex-1 bg-transparent outline-none font-['Lexend',sans-serif] font-bold text-[20px] text-[#6b7280] leading-none w-full" />
                      <span className="absolute right-5 font-bold text-sm text-[#42493b] font-[Montserrat,sans-serif]">sesi</span>
                    </div>
                    {nursingLow && (
                      <p className="text-[11px] font-semibold text-amber-700 font-[Montserrat,sans-serif] pl-1">
                        ⚠ Di bawah anjuran Buku KIA (8–12 kali/hari). Susui atau perah ASI lebih sering.
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white rounded-[16px] shadow-[0px_2px_10px_0px_rgba(0,0,0,0.06)] p-3.5 flex flex-col gap-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-[#d0ebb8] flex items-center justify-center flex-shrink-0">
                    <img src={iconGlass} alt="" width={14} height={14} />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-[#191c1a] font-[Montserrat,sans-serif]">Asupan Cairan</p>
                    <p className="text-[10px] text-[#42493b] font-[Montserrat,sans-serif]">Jumlah gelas (250ml)</p>
                  </div>
                </div>
                <div className={`relative h-[52px] rounded-[40px] flex items-center px-4 overflow-hidden ${fluidError ? 'bg-[#fde8e8]' : 'bg-[#e6e9e4]'}`}>
                  <input type="number" value={fluid} onChange={e => setFluid(e.target.value)} placeholder="0" min={0} max={20}
                    className="no-spinner flex-1 bg-transparent outline-none font-['Lexend',sans-serif] font-bold text-[20px] text-[#6b7280] leading-none w-full" />
                  <span className="absolute right-5 font-bold text-sm text-[#42493b] font-[Montserrat,sans-serif]">Gelas</span>
                </div>
                {fluidError && <span className="text-red-500 font-[Montserrat,sans-serif] text-[11px] font-semibold pl-1">{fluidError}</span>}
              </div>
              <div className="bg-white rounded-[16px] shadow-[0px_2px_10px_0px_rgba(0,0,0,0.06)] p-3.5 flex flex-col gap-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-[#d0ebb8] flex items-center justify-center flex-shrink-0">
                    <img src={iconMoonForm} alt="" width={14} height={14} />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-[#191c1a] font-[Montserrat,sans-serif]">Rest &amp; Sleep</p>
                    <p className="text-[10px] text-[#42493b] font-[Montserrat,sans-serif]">Durasi tidur (jam)</p>
                  </div>
                </div>
                <div className={`relative h-[52px] rounded-[40px] flex items-center px-4 overflow-hidden ${sleepError ? 'bg-[#fde8e8]' : 'bg-[#e6e9e4]'}`}>
                  <input type="number" value={sleep} onChange={e => setSleep(e.target.value)} placeholder="0" min={0} max={24} step={0.5}
                    className="no-spinner flex-1 bg-transparent outline-none font-['Lexend',sans-serif] font-bold text-[20px] text-[#6b7280] leading-none w-full" />
                  <span className="absolute right-5 font-bold text-sm text-[#42493b] font-[Montserrat,sans-serif]">Jam</span>
                </div>
                {sleepError && <span className="text-red-500 font-[Montserrat,sans-serif] text-[11px] font-semibold pl-1">{sleepError}</span>}
              </div>
            </div>
            <div className="flex items-center gap-3 pt-1">
              <button
                onClick={onSave}
                disabled={saving}
                className="flex-1 h-[46px] rounded-full bg-[#4d7c0f] hover:bg-[#3f6212] transition-colors font-[Montserrat,sans-serif] font-black text-sm text-white tracking-widest shadow-md disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {saving ? 'MENYIMPAN...' : (isEditing ? 'PERBARUI CATATAN' : 'SIMPAN CATATAN')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Pemilih tanggal ──────────────────────────────────────────────────────────
const CalendarPicker = ({ value, onChange, onClose }: { value: string; onChange: (v: string) => void; onClose: () => void }) => {
  const parseDate = (str: string) => {
    const parts = str.split('/')
    if (parts.length === 3) {
      const d = parseInt(parts[0]), m = parseInt(parts[1]) - 1, y = parseInt(parts[2])
      const dt = new Date(y, m, d)
      if (!isNaN(dt.getTime())) return dt
    }
    return new Date()
  }
  const initial = parseDate(value)
  const [viewYear, setViewYear] = useState(initial.getFullYear())
  const [viewMonth, setViewMonth] = useState(initial.getMonth())
  const [selected, setSelected] = useState<Date>(initial)
  const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
  const firstDay = new Date(viewYear, viewMonth, 1).getDay()
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
  const prevMonth = () => { if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1) } else setViewMonth(m => m - 1) }
  const nextMonth = () => { if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1) } else setViewMonth(m => m + 1) }
  const handleSelect = (day: number) => {
    const dt = new Date(viewYear, viewMonth, day)
    setSelected(dt)
    const d = String(dt.getDate()).padStart(2, '0')
    const m = String(dt.getMonth() + 1).padStart(2, '0')
    const y = dt.getFullYear()
    onChange(`${d}/${m}/${y}`)
    onClose()
  }
  const isSelected = (day: number) =>
    selected.getDate() === day && selected.getMonth() === viewMonth && selected.getFullYear() === viewYear
  const cells: (number | null)[] = [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)]
  return (
    <div className="absolute z-[200] top-full left-0 mt-2 bg-white rounded-xl shadow-2xl border border-slate-100 p-4 select-none" style={{ width: '272px' }}>
      <div className="flex items-center justify-between mb-3">
        <button onClick={prevMonth} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-600 font-bold">‹</button>
        <span className="font-bold text-sm text-slate-800 font-[Montserrat,sans-serif]">{monthNames[viewMonth]} {viewYear}</span>
        <button onClick={nextMonth} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-600 font-bold">›</button>
      </div>
      <div className="grid grid-cols-7 mb-1">
        {dayNames.map(d => (<div key={d} className="text-center text-xs font-bold text-slate-400 py-1">{d}</div>))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((day, i) => (
          <div key={i} className="flex items-center justify-center">
            {day ? (() => {
              const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
              const isFuture = iso > getLocalISODate()
              return (
                <button
                  disabled={isFuture}
                  onClick={() => handleSelect(day)}
                  className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors ${isSelected(day)
                    ? 'bg-[#628141] text-white' : isFuture
                      ? 'text-slate-300 cursor-not-allowed' : 'text-slate-700 hover:bg-[#f0f7e8] hover:text-[#628141]'
                  }`}
                >
                  {day}
                </button>
              )
            })() : <span />}
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Input tanggal dengan kalender ────────────────────────────────────────────
const DateInputField = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])
  return (
    <div ref={ref} className="relative inline-block">
      <p className="font-bold text-xs text-[#191c1a] font-[Montserrat,sans-serif] mb-1">{label}</p>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 bg-[#f0f4ed] border border-[#c8dab8] rounded-full px-3.5 py-1.5 hover:bg-[#e4ecda] transition-colors"
      >
        <img src={iconCalendar} alt="" className="flex-shrink-0" width={14} height={14} />
        <span className="font-bold text-sm text-[#628141] font-[Montserrat,sans-serif] whitespace-nowrap">
          {value || 'DD/MM/YYYY'}
        </span>
      </button>
      {open && <CalendarPicker value={value} onChange={v => { onChange(v); setOpen(false) }} onClose={() => setOpen(false)} />}
    </div>
  )
}

// ─── Kotak centang ────────────────────────────────────────────────────────────
const Checkbox = ({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) => (
  <label className="flex items-center gap-3 cursor-pointer select-none group">
    <span
      onClick={() => onChange(!checked)}
      className={`w-5 h-5 flex-shrink-0 rounded-[5px] border-2 flex items-center justify-center transition-all
        ${checked ? 'bg-[#65a30d] border-[#65a30d]' : 'bg-white border-slate-300 group-hover:border-[#65a30d]'}`}
    >
      {checked && <img src={iconCheckbox} alt="" width={10} height={8} />}
    </span>
    <span className="font-bold text-sm text-[#191c1a] font-[Montserrat,sans-serif]" onClick={() => onChange(!checked)}>{label}</span>
  </label>
)

// ─── Extracted Static Subcomponents ─────────────────────────────────────────
const CategoryTabs = ({
  activeCategory,
  onSelect,
}: {
  activeCategory: CategoryType
  onSelect: (cat: CategoryType) => void
}) => (
  <div className="flex items-center gap-1 p-[4px] rounded-full relative" style={{ background: '#f5f5f4', border: '1px solid #e7e5e4', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.05)' }}>
    {(['teenage', 'pregnant', 'breastfeeding'] as CategoryType[]).map(cat => (
      <button
        key={cat}
        onClick={() => onSelect(cat)}
        className="px-3 py-1.5 rounded-full text-xs font-semibold font-[Inter,sans-serif] relative transition-colors duration-200"
        style={{
          background: 'transparent',
          color: activeCategory === cat ? '#65a30d' : '#78716c',
          border: 'none',
          cursor: 'pointer',
        }}
      >
        <span className="relative z-10">{CATEGORY_META[cat].tab}</span>
        {activeCategory === cat && (
          <motion.span
            layoutId="activeCategoryTab"
            className="absolute inset-0 bg-white rounded-full shadow-sm"
            style={{ zIndex: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          />
        )}
      </button>
    ))}
  </div>
)

const LogDataButton = ({
  onClick,
  fullWidth = false,
}: {
  onClick: () => void
  fullWidth?: boolean
}) => (
  <button
    onClick={onClick}
    className={`flex items-center justify-center gap-2 bg-[#65a30d] hover:bg-[#4d7c0f] transition-colors text-white font-semibold text-sm px-5 py-2.5 rounded-full shadow-[0px_6px_12px_-2px_rgba(54,83,20,0.25)] font-[Inter,sans-serif] whitespace-nowrap ${fullWidth ? 'w-full' : ''}`}
  >
    <Plus size={13} />
    Log Data
  </button>
)

// ─── Halaman utama Health Log ─────────────────────────────────────────────────
export default function HealthLog() {
  const bp = useBreakpoint()
  const { user } = useAuth()
  const userName = user?.nama?.split(' ')[0] ?? 'Kamu'

  const [allLogs, setAllLogs] = useState<ApiHealthLog[]>([])
  const [activeCategory, setActiveCategory] = useState<CategoryType>('teenage')
  const [pendingCategory, setPendingCategory] = useState<CategoryType | null>(null)

  const handleCategoryChange = (cat: CategoryType) => {
    if (cat === activeCategory) return
    const currentLogs = allLogs.filter(l => l.profile_type === CATEGORY_TO_PROFILE[activeCategory])
    if (currentLogs.length > 0) { setPendingCategory(cat) } else { setActiveCategory(cat) }
  }

  // Data modal, dan periode analisis
  const [logsLoading, setLogsLoading] = useState(true)
  const [todayLog, setTodayLog] = useState<ApiHealthLog | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [saveErrorMessage, setSaveErrorMessage] = useState('')
  const [editIndex, setEditIndex] = useState<number | null>(null)
  const [fieldPeriod, setFieldPeriod] = useState<FieldPeriod>(DEFAULT_PERIOD)
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')

  const [deleteIndex, setDeleteIndex] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Isi form Log Entry
  const [mood, setMood] = useState('biasa')
  const [fluid, setFluid] = useState('')
  const [sleep, setSleep] = useState('')
  const todayStr = isoToDDMMYYYY(getLocalISODate())
  const [logDate, setLogDate] = useState(todayStr)
  const [ttdTaken, setTtdTaken] = useState(false)
  const [isMenstruating, setIsMenstruating] = useState(false)
  const [supplementTaken, setSupplementTaken] = useState(false)
  const [momWeight, setMomWeight] = useState('')
  const [supplementBfTaken, setSupplementBfTaken] = useState(false)
  const [nursingCount, setNursingCount] = useState('')

  const [fluidError, setFluidError] = useState<string | undefined>()
  const [sleepError, setSleepError] = useState<string | undefined>()

  // Ambil semua catatan saat halaman dibuka; tab peran ikut catatan terbaru
  useEffect(() => {
    let cancelled = false
    const loadLogs = async () => {
      try {
        const apiLogs = await healthLogService.getAllLogs()
        if (cancelled) return
        // PERBAIKAN UTAMA: Selalu urutkan descending berdasarkan format ISO (YYYY-MM-DD)
        const sorted = [...apiLogs].sort((a, b) => b.date.localeCompare(a.date))
        setAllLogs(sorted)

        const todayIso = getLocalISODate()
        const todayEntry = sorted.find(l => l.date === todayIso)
        setTodayLog(todayEntry ?? null)

        if (sorted.length > 0) {
          const latestProfile = sorted[0].profile_type
          if (latestProfile === 'teen') setActiveCategory('teenage')
          else if (latestProfile === 'pregnant') setActiveCategory('pregnant')
          else if (latestProfile === 'breastfeeding') setActiveCategory('breastfeeding')
        }
      } catch (err: unknown) {
        if (cancelled) return
        const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
        setNotice({ type: 'error', text: msg || 'Gagal memuat catatan kesehatan. Muat ulang halaman untuk mencoba lagi.' })
      } finally {
        if (!cancelled) setLogsLoading(false)
      }
    }
    void loadLogs()
    return () => { cancelled = true }
  }, [])

  const showNotice = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text })
    setTimeout(() => setNotice(null), 3500)
  }

  const activeRole: RoleType = CATEGORY_TO_PROFILE[activeCategory] as RoleType

  // CHI-05: usia bayi dari Growth Tracker; null = data anak belum ada → target bawaan 12 gelas
  const babyAgeMonths = useBabyAgeMonths(activeRole === 'breastfeeding')
  const activeFluidTarget = getFluidTargets(activeRole, babyAgeMonths).target
  
  // Catatan, baris tabel, dan ID untuk peran aktif
  const activeCategoryLogs = useMemo(
    () => allLogs.filter(l => l.profile_type === CATEGORY_TO_PROFILE[activeCategory]),
    [allLogs, activeCategory]
  )
  
  const activeCategoryRows = useMemo(
    () => activeCategoryLogs.map(mapLogToRow),
    [activeCategoryLogs]
  )
  
  const activeCategoryIds = useMemo(
    () => activeCategoryLogs.map(l => l.id),
    [activeCategoryLogs]
  )

  // Insight per indikator (CHI-11 s.d. CHI-20) untuk peran aktif
  const fieldInsights: FieldInsights = useMemo(
    () => buildFieldInsights(activeCategoryLogs, activeRole, fieldPeriod, babyAgeMonths, customStart, customEnd),
    [activeCategoryLogs, activeRole, fieldPeriod, babyAgeMonths, customStart, customEnd]
  )

  // Insight gabungan (CHI-21 s.d. CHI-24) memakai periode yang sama
  const contextualInsight = useMemo(() => {
    if (allLogs.length === 0) return null
    return generateContextualInsight(allLogs, fieldPeriod, babyAgeMonths, customStart, customEnd)
  }, [allLogs, fieldPeriod, babyAgeMonths, customStart, customEnd])

  const contextualInsights = contextualInsight ? [contextualInsight] : []

  // Validasi lalu simpan catatan (tambah atau ubah)
  const validateAndSave = async () => {
    let hasError = false
    if (!fluid.trim() || isNaN(Number(fluid)) || Number(fluid) < 0) {
      setFluidError('Masukkan jumlah gelas yang valid (contoh: 6).')
      hasError = true
    } else if (Number(fluid) > 20) {
      setFluidError('Jumlah cairan maksimal 20 gelas.')
      hasError = true
    } else { setFluidError(undefined) }
    if (!sleep.trim() || isNaN(Number(sleep)) || Number(sleep) < 0) {
      setSleepError('Masukkan durasi tidur yang valid (contoh: 7.5).')
      hasError = true
    } else if (Number(sleep) > 24) {
      setSleepError('Durasi tidur maksimal 24 jam.')
      hasError = true
    } else { setSleepError(undefined) }
    if (hasError) return

    const dateMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(logDate.trim())
    if (!dateMatch) {
      setSaveErrorMessage('Format tanggal tidak valid (DD/MM/YYYY).')
      setSaveStatus('error')
      setTimeout(() => { setSaveStatus('idle'); setSaveErrorMessage('') }, 3500)
      return
    }
    const profile = CATEGORY_TO_PROFILE[activeCategory]
    const moodInt = MOOD_STR_TO_INT[mood] ?? 3
    const isoDate = toISODate(logDate.trim())
    const [, dStr, mStr, yStr] = dateMatch
    const dd = Number(dStr), mm = Number(mStr), yyyy = Number(yStr)
    const probe = new Date(Date.UTC(yyyy, mm - 1, dd))
    const isRealDate =
      probe.getUTCFullYear() === yyyy &&
      probe.getUTCMonth() === mm - 1 &&
      probe.getUTCDate() === dd
    if (!isRealDate) {
      setSaveErrorMessage('Tanggal tidak valid.')
      setSaveStatus('error')
      setTimeout(() => { setSaveStatus('idle'); setSaveErrorMessage('') }, 3500)
      return
    }
    if (isoDate > getLocalISODate()) {
      setSaveErrorMessage('Tanggal catatan kesehatan tidak boleh di masa depan.')
      setSaveStatus('error')
      setTimeout(() => { setSaveStatus('idle'); setSaveErrorMessage('') }, 3500)
      return
    }
    if (activeCategory === 'pregnant') {
      const w = parseFloat(momWeight)
      if (!momWeight.trim() || isNaN(w) || w <= 0 || w > 200) {
        setSaveErrorMessage('Masukkan berat badan yang valid (contoh: 58.5).')
        setSaveStatus('error')
        setTimeout(() => { setSaveStatus('idle'); setSaveErrorMessage('') }, 3500)
        return
      }
    }
    if (activeCategory === 'breastfeeding') {
      const c = parseInt(nursingCount, 10)
      if (!nursingCount.trim() || isNaN(c) || c < 0 || !Number.isInteger(Number(nursingCount)) || c > 30) {
        setSaveErrorMessage('Masukkan frekuensi menyusui berupa bilangan bulat (contoh: 8).')
        setSaveStatus('error')
        setTimeout(() => { setSaveStatus('idle'); setSaveErrorMessage('') }, 3500)
        return
      }
    }
    const took = activeCategory === 'teenage' ? ttdTaken
      : activeCategory === 'pregnant' ? supplementTaken
        : supplementBfTaken

    const payload: Parameters<typeof healthLogService.createOrUpdate>[0] = {
      date: isoDate,
      profile_type: profile,
      water_glasses: Number(fluid),
      sleep_hours: Number(sleep),
      took_supplement: took,
      mood: moodInt,
      ...(activeCategory === 'teenage' && { is_menstruating: isMenstruating }),
      ...(activeCategory === 'pregnant' && momWeight ? { weight_kg: parseFloat(momWeight) } : {}),
      ...(activeCategory === 'breastfeeding' && nursingCount ? { breastfeeding_count: parseInt(nursingCount, 10) } : {}),
      is_edit: editIndex !== null,
    }

    if (saving) return
    setSaving(true)
    try {
      const saved = await healthLogService.createOrUpdate(payload)
      
      setAllLogs(prev => {
        const filtered = prev.filter(l => l.id !== saved.id)
        return [saved, ...filtered].sort((a, b) => b.date.localeCompare(a.date))
      })
      
      const todayIso = getLocalISODate()
      if (saved.date === todayIso) { setTodayLog(saved) }
      setSaveStatus('success')
      setTimeout(() => { setSaveStatus('idle'); setModalOpen(false); setEditIndex(null) }, 2000)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Gagal menyimpan!'
      setSaveErrorMessage(msg)
      setSaveStatus('error')
      setTimeout(() => {
        setSaveStatus('idle')
        setSaveErrorMessage('')
      }, 3500)
    } finally {
      setSaving(false)
    }
  }

  // Isi form dengan catatan yang dipilih untuk diubah
  const handleEdit = (index: number) => {
    const row = activeCategoryRows[index]
    const raw = activeCategoryLogs[index]
    if (!row) return
    if (raw) {
      setMood(MOOD_INT_TO_KEY[raw.mood] ?? 'biasa')
      setFluid(String(raw.water_glasses ?? ''))
      setSleep(String(raw.sleep_hours ?? ''))
      const isoPart = raw.date.split('T')[0]
      const [y, m, d] = isoPart.split('-')
      if (y && m && d) {
        setLogDate(`${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`)
      } else {
        setLogDate(isoToDDMMYYYY(getLocalISODate()))
      }
      if (activeCategory === 'teenage') {
        setTtdTaken(Boolean(raw.took_supplement))
        setIsMenstruating(Boolean(raw.is_menstruating))
      } else if (activeCategory === 'pregnant') {
        setSupplementTaken(Boolean(raw.took_supplement))
        setMomWeight(raw.weight_kg != null ? String(raw.weight_kg) : '')
      } else {
        setSupplementBfTaken(Boolean(raw.took_supplement))
        setNursingCount(raw.breastfeeding_count != null ? String(raw.breastfeeding_count) : '')
      }
    } else {
      const moodOpt = MOOD_OPTIONS.find(m => m.label.toLowerCase() === row.mood.toLowerCase())
      setMood(moodOpt?.value ?? 'biasa')
      setFluid(row.fluid.replace(' Gelas', '').trim())
      setSleep(row.sleep.replace(' jam', '').replace('h', '').trim())
      setLogDate(isoToDDMMYYYY(getLocalISODate()))
      if (activeCategory === 'teenage') setTtdTaken(row.supplement.startsWith('✓'))
      else if (activeCategory === 'pregnant') setSupplementTaken(row.supplement.startsWith('✓'))
      else setSupplementBfTaken(row.supplement.startsWith('✓'))
      if (activeCategory === 'teenage') setIsMenstruating(row.specific === 'Sedang Haid')
      else if (activeCategory === 'pregnant') setMomWeight(row.specific.replace('BB: ', '').replace(' Kg', '').trim())
      else setNursingCount(row.specific.replace('Menyusui: ', '').replace(' Sesi', '').trim())
    }
    setFluidError(undefined); setSleepError(undefined)
    setSaveStatus('idle'); setEditIndex(index); setModalOpen(true)
  }

  const handleDelete = (index: number) => { setDeleteIndex(index) }

  // Hapus catatan setelah dikonfirmasi
  const confirmDelete = async () => {
    if (deleteIndex === null || deleting) return
    const index = deleteIndex
    const id = activeCategoryIds[index]
    if (id === undefined) {
      setDeleteIndex(null)
      showNotice('error', 'Catatan tidak dapat dihapus karena ID tidak ditemukan.')
      return
    }
    setDeleting(true)
    try {
      await healthLogService.deleteLog(id)

      const remainingLogs = allLogs.filter(l => l.id !== id)
      setAllLogs(remainingLogs)

      if (editIndex === index) setEditIndex(null)
      else if (editIndex !== null && index < editIndex) setEditIndex(editIndex - 1)
      const todayIso = getLocalISODate()
      setTodayLog(remainingLogs.find(l => l.date === todayIso) ?? null)
      showNotice('success', 'Catatan berhasil dihapus.')
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      showNotice('error', msg || 'Gagal menghapus catatan. Silakan coba lagi.')
    } finally {
      setDeleting(false)
      setDeleteIndex(null)
    }
  }

  // Buka form kosong untuk catatan baru
  const handleOpenModal = () => {
    setMood('biasa'); setFluid(''); setSleep(''); setLogDate(isoToDDMMYYYY(getLocalISODate()))
    setTtdTaken(false); setIsMenstruating(false)
    setSupplementTaken(false); setMomWeight('')
    setSupplementBfTaken(false); setNursingCount('')
    setFluidError(undefined); setSleepError(undefined)
    setSaveErrorMessage('')
    setSaveStatus('idle'); setEditIndex(null); setModalOpen(true)
  }

  const isMobile = bp === 'mobile'
  const isTablet = bp === 'tablet'
  const meta = CATEGORY_META[activeCategory]
  return (
    <div className="w-full bg-[#f8f8f6] font-[Montserrat,sans-serif]">
      <div className={`w-full mx-auto ${isMobile ? 'px-4 py-5' : isTablet ? 'px-6 py-6' : 'px-10 py-7 max-w-[1280px]'}`}>
        {/* ── Sapaan, tab peran, dan tombol Log Data ── */}
        {isMobile ? (
          <div className="flex flex-col gap-3.5 mb-5">
            <div className="flex flex-col gap-1">
              <h1 className="font-extrabold text-[24px] text-[#1c1917] leading-none font-[Montserrat,sans-serif]">Halo, <span className="text-[#65a30d]">{userName}</span> 👋</h1>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold tracking-[0.5px] uppercase font-[Inter,sans-serif]" style={{ background: '#ecfccb', color: '#65a30d' }}>{meta.badge}</span>
                <span className="text-xs text-[#78716c] font-[Inter,sans-serif]">• Pantau jurnal kesehatanmu.</span>
              </div>
            </div>
            <div className="flex items-center gap-1 p-[4px] rounded-full w-full relative" style={{ background: '#f5f5f4', border: '1px solid #e7e5e4', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.05)' }}>
              {(['teenage', 'pregnant', 'breastfeeding'] as CategoryType[]).map(cat => (
                <button key={cat} onClick={() => handleCategoryChange(cat)}
                  className="flex-1 py-1.5 rounded-full text-[10px] font-semibold font-[Inter,sans-serif] relative transition-colors duration-200"
                  style={{ background: 'transparent', color: activeCategory === cat ? '#65a30d' : '#78716c', border: 'none', cursor: 'pointer' }}
                >
                  <span className="relative z-10">{CATEGORY_META[cat].tab}</span>
                  {activeCategory === cat && (
                    <motion.span layoutId="activeCategoryTabMobile" className="absolute inset-0 bg-white rounded-full shadow-sm" style={{ zIndex: 0 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }} />
                  )}
                </button>
              ))}
            </div>
            <LogDataButton onClick={handleOpenModal} fullWidth />
          </div>
        ) : isTablet ? (
          <div className="flex items-start justify-between gap-4 mb-5">
            <div className="flex flex-col gap-1">
              <h1 className="font-extrabold text-[26px] text-[#1c1917] leading-none font-[Montserrat,sans-serif]">Halo, <span className="text-[#65a30d]">{userName}</span> 👋</h1>
              <div className="flex items-center gap-2 flex-wrap mt-0.5">
                <span className="inline-flex items-center px-3 py-0.5 rounded-full text-[10px] font-semibold tracking-[0.5px] uppercase font-[Inter,sans-serif]" style={{ background: '#ecfccb', color: '#65a30d' }}>{meta.badge}</span>
                <span className="text-sm text-[#78716c] font-[Inter,sans-serif]">• Pantau jurnal kesehatanmu.</span>
              </div>
            </div>
            <div className="flex flex-col items-end gap-2 flex-shrink-0">
              <CategoryTabs activeCategory={activeCategory} onSelect={handleCategoryChange} />
              <LogDataButton onClick={handleOpenModal} />
            </div>
          </div>
        ) : (
          <div className="flex w-full items-center justify-between gap-4 mb-6">
            <div className="flex flex-col gap-1.5">
              <h1 className="font-extrabold text-[28px] text-[#1c1917] leading-none font-[Montserrat,sans-serif]">Halo, <span className="text-[#65a30d]">{userName}</span> 👋</h1>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center px-3 py-0.5 rounded-full text-[11px] font-semibold tracking-[0.55px] uppercase font-[Inter,sans-serif]" style={{ background: '#ecfccb', color: '#65a30d' }}>{meta.badge}</span>
                <span className="text-sm text-[#78716c] font-[Inter,sans-serif]">• Pantau jurnal kesehatanmu.</span>
              </div>
            </div>
            <div className="flex items-center gap-3 flex-nowrap flex-shrink-0">
              <CategoryTabs activeCategory={activeCategory} onSelect={handleCategoryChange} />
              <LogDataButton onClick={handleOpenModal} />
            </div>
          </div>
        )}

        {/* ── Pemilih periode analisis (CHI-10) ── */}
        <div className="mb-5 bg-white rounded-2xl border border-[#f0f0ee] shadow-sm px-4 py-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#ecfccb] flex items-center justify-center flex-shrink-0">
              <img src={iconCalendarPeriod} alt="" width={16} height={16} />
            </div>
            <div className="flex flex-col">
              <span className="font-[Montserrat,sans-serif] text-[13px] font-bold text-slate-800 leading-tight">Periode Analisis</span>
              <span className="font-[Inter,sans-serif] text-[10px] text-slate-400 leading-tight">Pilih rentang waktu untuk melihat insight</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Pilihan periode tetap */}
            <div className="flex items-center gap-1 p-[3px] rounded-full bg-slate-100 border border-slate-200">
              {(['week', '15days', 'month', 'all'] as FieldPeriod[]).map(opt => (
                <button
                  key={opt}
                  onClick={() => { setFieldPeriod(opt); setCustomStart(''); setCustomEnd('') }}
                  className={`font-[Montserrat,sans-serif] text-[11px] font-bold px-3.5 py-1.5 rounded-full transition-all duration-200 ${
                    fieldPeriod === opt ? 'bg-white text-[#4d7c0f] shadow-sm' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {PERIOD_LABELS[opt]}
                </button>
              ))}
            </div>

            {/* Rentang tanggal kustom */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setFieldPeriod('custom')}
                className={`font-[Montserrat,sans-serif] text-[11px] font-bold px-3.5 py-1.5 rounded-full transition-all duration-200 border ${
                  fieldPeriod === 'custom' ? 'bg-[#4d7c0f] text-white border-[#4d7c0f] shadow-sm'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Kustom
              </button>

              {fieldPeriod === 'custom' && (
                <div className="flex items-center gap-1.5 animate-in fade-in slide-in-from-right-2 duration-200">
                  <input
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="font-[Montserrat,sans-serif] text-[11px] px-3 py-1.5 rounded-full border border-slate-200 bg-white text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#65a30d]/20 focus:border-[#65a30d] transition-all"
                  />
                  <span className="font-[Montserrat,sans-serif] text-[11px] text-slate-400 font-medium">s/d</span>
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="font-[Montserrat,sans-serif] text-[11px] px-3 py-1.5 rounded-full border border-slate-200 bg-white text-slate-600 focus:outline-none focus:ring-2 focus:ring-[#65a30d]/20 focus:border-[#65a30d] transition-all"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Kartu indikator (CHI-11 s.d. CHI-20) ── */}
        <div className="mb-5"><StatsGrid category={activeCategory} bp={bp} todayLog={todayLog} fieldInsights={fieldInsights} fluidTarget={activeFluidTarget} /></div>

        {/* ── Insight gabungan (CHI-21 s.d. CHI-24) ── */}
        {contextualInsights.length > 0 && (
          <div className="mb-5">
            <ContextualInsightSection
              insights={contextualInsights}
              period={fieldPeriod}
              customStart={customStart}
              customEnd={customEnd}
              onLogClick={handleOpenModal}
              allLogs={allLogs}
            />
          </div>
        )}

        {/* ── Riwayat catatan ── */}
        {logsLoading ? (
          <div style={{ textAlign: 'center', padding: '40px 0', fontFamily: 'Montserrat,sans-serif', color: '#78716c' }}>
            <div style={{ width: 32, height: 32, border: '3px solid #65a30d', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 12px' }} />
            <p style={{ fontSize: 13, margin: 0 }}>Memuat log kesehatan...</p>
          </div>
        ) : (
          <RecentLogsSection category={activeCategory} bp={bp} logs={activeCategoryRows} onEdit={handleEdit} onDelete={handleDelete} />
        )}
      </div>

      {/* ── Form catatan ── */}
      <LogEntryModal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditIndex(null) }}
        category={activeCategory}
        saveStatus={saveStatus}
        saving={saving}
        errorMessage={saveErrorMessage}
        onSave={validateAndSave}
        mood={mood} setMood={setMood}
        fluid={fluid} setFluid={(v) => { setFluid(v); if (fluidError) setFluidError(undefined) }}
        sleep={sleep} setSleep={(v) => { setSleep(v); if (sleepError) setSleepError(undefined) }}
        logDate={logDate} setLogDate={setLogDate}
        ttdTaken={ttdTaken} setTtdTaken={setTtdTaken}
        isMenstruating={isMenstruating} setIsMenstruating={setIsMenstruating}
        supplementTaken={supplementTaken} setSupplementTaken={setSupplementTaken}
        momWeight={momWeight} setMomWeight={setMomWeight}
        supplementBfTaken={supplementBfTaken} setSupplementBfTaken={setSupplementBfTaken}
        nursingCount={nursingCount} setNursingCount={setNursingCount}
        fluidError={fluidError}
        sleepError={sleepError}
        isEditing={editIndex !== null}
      />

      {/* ── Konfirmasi hapus ── */}
      {deleteIndex !== null && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          style={{ background: 'rgba(28,25,23,0.55)', backdropFilter: 'blur(4px)' }}
          onClick={() => { if (!deleting) setDeleteIndex(null) }}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6"
            style={{ border: '1px solid #e7e5e4' }}
            onClick={e => e.stopPropagation()}
          >
            <h3 style={{ fontFamily: 'Montserrat,sans-serif', fontWeight: 800, fontSize: 16, color: '#1c1917', textAlign: 'center', margin: '0 0 8px' }}>
              Hapus Catatan?
            </h3>
            <p style={{ fontFamily: 'Inter,sans-serif', fontSize: 13, color: '#78716c', textAlign: 'center', margin: '0 0 20px', lineHeight: 1.6 }}>
              Catatan tanggal <strong>{activeCategoryRows[deleteIndex]?.date}</strong> akan dihapus permanen dan tidak dapat dikembalikan.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                disabled={deleting}
                onClick={() => setDeleteIndex(null)}
                style={{ flex: 1, fontFamily: 'Inter,sans-serif', fontWeight: 600, fontSize: 13, padding: '10px 0', borderRadius: 10, border: '1.5px solid #e7e5e4', background: '#fff', color: '#78716c', cursor: deleting ? 'not-allowed' : 'pointer' }}
              >
                Batal
              </button>
              <button
                disabled={deleting}
                onClick={confirmDelete}
                style={{ flex: 1, fontFamily: 'Inter,sans-serif', fontWeight: 700, fontSize: 13, padding: '10px 0', borderRadius: 10, border: 'none', background: '#ef4444', color: '#fff', cursor: deleting ? 'not-allowed' : 'pointer', opacity: deleting ? 0.7 : 1 }}
              >
                {deleting ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Notifikasi hapus ── */}
      {notice && (
        <div
          role="status"
          className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] flex items-center gap-2 px-4 py-2.5 rounded-full shadow-lg transition-all duration-300"
          style={{ background: notice.type === 'success' ? '#628141' : '#ef4444' }}
        >
          <span className="font-[Montserrat,sans-serif] font-semibold text-[12px] text-white">{notice.text}</span>
          <button onClick={() => setNotice(null)} className="hover:opacity-80 transition-opacity p-0.5">
            <X size={12} className="text-white" />
          </button>
        </div>
      )}

      {/* ── Konfirmasi pindah peran ── */}
      {pendingCategory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(28,25,23,0.55)', backdropFilter: 'blur(4px)' }}
          onClick={() => setPendingCategory(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6"
            style={{ border: '1px solid #e7e5e4' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ fontSize: 36, textAlign: 'center', marginBottom: 12 }}>
              {pendingCategory === 'pregnant' ? '🤰' : pendingCategory === 'breastfeeding' ? '🤱' : '👧'}
            </div>
            <h3 style={{ fontFamily: 'Montserrat,sans-serif', fontWeight: 800, fontSize: 16, color: '#1c1917', textAlign: 'center', margin: '0 0 8px' }}>
              Pindah Fase?
            </h3>
            <p style={{ fontFamily: 'Inter,sans-serif', fontSize: 13, color: '#78716c', textAlign: 'center', margin: '0 0 20px', lineHeight: 1.6 }}>
              Kamu sedang di fase <strong>{CATEGORY_META[activeCategory].badge}</strong>.
              Apakah kamu ingin berpindah ke fase <strong>{CATEGORY_META[pendingCategory as CategoryType].badge}</strong>?
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => setPendingCategory(null)}
                style={{ flex: 1, fontFamily: 'Inter,sans-serif', fontWeight: 600, fontSize: 13, padding: '10px 0', borderRadius: 10, border: '1.5px solid #e7e5e4', background: '#fff', color: '#78716c', cursor: 'pointer' }}
              >
                Tetap di sini
              </button>
              <button
                onClick={() => { setActiveCategory(pendingCategory); setPendingCategory(null) }}
                style={{ flex: 1, fontFamily: 'Inter,sans-serif', fontWeight: 700, fontSize: 13, padding: '10px 0', borderRadius: 10, border: 'none', background: '#65a30d', color: '#fff', cursor: 'pointer' }}
              >
                Ya, Pindah
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}