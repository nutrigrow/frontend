import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  CHI_RULES,
  SOURCES,
  type ContextualInsight,
  type ApiHealthLog,
  type FieldPeriod,
  type RuleId,
} from '../services/healthLog.service'
import {
  STATUS_COLORS,
  PERIOD_LABELS,
  NEGATIVE_MOOD_MAX,
  filterLogsByPeriod,
  periodEndISO,
  average,
  round1,
  getSupplementCompliance,
  type RoleType,
} from './health-insight-rules'
import iconClose from '../assets/icons/icon-close.svg'

// ═══ TAMPILAN INSIGHT: modal Detail dan kartu insight gabungan ═══

/** Ikon tutup modal (dipakai juga di health-log.tsx). */
export const IconClose = () => <img src={iconClose} alt="" width={16} height={16} />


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