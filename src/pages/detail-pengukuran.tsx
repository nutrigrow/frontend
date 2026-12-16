import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { childrenService, type ApiPercentileItem } from '../services/children.service'

const formatTanggal = (tanggal: string) =>
  new Date(tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' })

const formatUsia = (hari: number) => {
  const bulan = Math.round(hari / 30.44)
  return bulan < 12 ? `${bulan} bulan` : `${Math.floor(bulan / 12)} tahun ${bulan % 12} bulan`
}

// Fix: kartu angka tinggi dan berat, gayanya mengikuti kartu di Growth Tracker
const KartuAngka = ({ label, nilai, satuan, persentil, median }: {
  label: string; nilai: number; satuan: string; persentil: string; median: number | null
}) => (
  <div className="bg-[#f8fafc] rounded-lg border border-slate-100 shadow-sm p-5">
    <p className="m-0 mb-2 font-bold uppercase text-xs tracking-[0.7px] text-slate-500">{label}</p>
    <p className="m-0 mb-3 font-black text-[30px] leading-9 text-slate-900">{nilai} <span className="text-2xl">{satuan}</span></p>
    <p className="m-0 text-xs font-medium text-slate-500">
      Persentil <strong className="text-[#628141]">{persentil}</strong>
      {median !== null && <> · Median WHO {median.toFixed(1)} {satuan}</>}
    </p>
  </div>
)

// Fix: halaman baru untuk melihat satu pengukuran
export default function DetailPengukuran() {
  const { childId, recordId } = useParams()
  const navigate = useNavigate()

  // Fix: state untuk data, loading, error, dialog hapus, dan notifikasi
  const [data, setData] = useState<ApiPercentileItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [muatUlang, setMuatUlang] = useState(0)
  const [hapusTerbuka, setHapusTerbuka] = useState(false)
  const [menghapus, setMenghapus] = useState(false)
  const [terhapus, setTerhapus] = useState(false)
  const [notifikasi, setNotifikasi] = useState<{ berhasil: boolean; teks: string } | null>(null)

  // Fix: ambil data sesuai id di URL, abaikan hasilnya kalau halaman sudah ditutup
  useEffect(() => {
    let cancelled = false
    const ambilData = async () => {
      setLoading(true)
      setError(false)
      try {
        const hasil = await childrenService.getGrowthRecord(Number(childId), Number(recordId))
        if (!cancelled) setData(hasil)
      } catch (err: unknown) {
        if (cancelled) return
        const status = (err as { response?: { status?: number } })?.response?.status
        // Fix: kode 4xx berarti data atau alamatnya tidak ada, selain itu gagal memuat
        if (status && status < 500) setData(null)
        else setError(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void ambilData()
    return () => { cancelled = true }
  }, [childId, recordId, muatUlang])

  // Fix: notifikasi hilang sendiri setelah 3,5 detik
  useEffect(() => {
    if (!notifikasi) return
    const timer = setTimeout(() => setNotifikasi(null), 3500)
    return () => clearTimeout(timer)
  }, [notifikasi])

  // Fix: setelah terhapus, tunggu sebentar lalu kembali ke Growth Tracker
  useEffect(() => {
    if (!terhapus) return
    const timer = setTimeout(() => navigate('/growth-tracker', { replace: true, state: { childId: Number(childId) } }), 1800)
    return () => clearTimeout(timer)
  }, [terhapus, navigate, childId])

  const kembali = () => navigate('/growth-tracker', { state: { childId: Number(childId) } })

  // Fix: hapus data di server, hanya dipanggil dari tombol Ya, Hapus
  const hapus = async () => {
    if (!data || menghapus) return
    setMenghapus(true)
    try {
      await childrenService.deleteGrowthRecord(data.id)
      setData(null)
      setTerhapus(true)
      setNotifikasi({ berhasil: true, teks: 'Data pengukuran berhasil dihapus.' })
    } catch {
      setNotifikasi({ berhasil: false, teks: 'Gagal menghapus data. Silakan coba lagi.' })
    } finally {
      setMenghapus(false)
      setHapusTerbuka(false)
    }
  }

  // Fix: satu tampilan untuk setiap keadaan: loading, error, terhapus, kosong, berhasil
  const isiHalaman = () => {
    if (loading) return (
      <div role="status" className="py-12 text-center text-slate-400">
        <div className="mx-auto mb-3 w-9 h-9 rounded-full border-[3px] border-[#628141] border-t-transparent animate-spin" />
        <p className="m-0 text-[13px]">Memuat detail pengukuran...</p>
      </div>
    )
    if (error) return (
      <div role="alert" className="py-12 text-center">
        <p className="m-0 mb-1 font-bold text-base text-slate-800">Detail pengukuran gagal dimuat</p>
        <p className="m-0 mb-5 text-sm text-slate-500">Periksa koneksi internet, lalu coba lagi.</p>
        <button onClick={() => setMuatUlang(n => n + 1)} className="px-5 py-2.5 rounded-lg border-none bg-[#628141] hover:bg-[#3f6212] transition-colors font-bold text-sm text-white cursor-pointer">Coba lagi</button>
      </div>
    )
    if (terhapus) return <p className="m-0 py-12 text-center text-sm text-slate-500">Kembali ke Pemantau Pertumbuhan...</p>
    if (!data) return (
      <div className="py-12 text-center">
        <p className="m-0 mb-1 font-bold text-base text-slate-800">Data tidak ditemukan</p>
        <p className="m-0 text-sm text-slate-500">Pengukuran ini mungkin sudah dihapus atau alamatnya salah.</p>
      </div>
    )
    return (
      <>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
          <KartuAngka label="Tinggi Badan" nilai={data.tinggiBadan} satuan="cm" persentil={data.persentilTinggi} median={data.medianTinggi} />
          <KartuAngka label="Berat Badan" nilai={data.beratBadan} satuan="kg" persentil={data.persentilBerat} median={data.medianBerat} />
        </div>
        <dl className="m-0 mb-6 text-sm">
          {[
            ['Tanggal pengukuran', formatTanggal(data.tanggalCatat)],
            ['Usia saat diukur', formatUsia(data.usiaHari)],
            ['Skrining pola pertumbuhan (AI)', data.risikoStuntingMl ?? 'Belum tersedia'],
          ].map(([label, isi]) => (
            <div key={label} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3 border-b border-slate-100">
              <dt className="text-slate-500">{label}</dt>
              <dd className="m-0 font-bold text-slate-800">{isi}</dd>
            </div>
          ))}
        </dl>
        <p className="m-0 mb-6 text-[11px] leading-5 text-slate-400">Hasil AI adalah skrining awal, bukan diagnosis medis.</p>
        {/* Fix: tombol Hapus hanya membuka dialog konfirmasi */}
        <div className="flex flex-col sm:flex-row sm:justify-end gap-3">
          <button onClick={() => setHapusTerbuka(true)} className="px-6 py-2.5 rounded-lg border-[1.5px] border-red-200 bg-white hover:bg-red-50 transition-colors font-bold text-sm text-red-500 cursor-pointer">Hapus</button>
        </div>
      </>
    )
  }

  return (
    <div className="w-full min-h-[70vh] bg-slate-50 font-[Montserrat,sans-serif]">
      <div className="mx-auto box-border w-full max-w-[760px] px-4 sm:px-7 py-7 sm:py-10">
        <button onClick={kembali} className="mb-5 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:border-[#628141] hover:text-[#628141] transition-colors font-semibold text-sm text-slate-600 cursor-pointer">Kembali</button>
        <h1 className="m-0 mb-1 font-black text-[28px] sm:text-[36px] leading-10 tracking-[-0.9px] text-slate-900">Detail Pengukuran</h1>
        <p className="m-0 mb-6 text-base text-slate-500">Hasil pengukuran anak pada satu tanggal.</p>
        <div className="bg-white rounded-lg border border-slate-100 shadow-sm p-5 sm:p-[25px]">{isiHalaman()}</div>
      </div>

      {/* Fix: dialog konfirmasi, data baru dihapus setelah Ya, Hapus ditekan */}
      {hapusTerbuka && data && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div role="dialog" aria-modal="true" aria-labelledby="judul-hapus" className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-center">
            <h2 id="judul-hapus" className="m-0 mb-2 font-extrabold text-base text-slate-900">Hapus Data Pengukuran?</h2>
            <p className="m-0 mb-5 text-[13px] leading-relaxed text-slate-500">
              Data tanggal <strong>{formatTanggal(data.tanggalCatat)}</strong> akan dihapus permanen dan tidak dapat dikembalikan.
            </p>
            <div className="flex gap-2.5">
              <button onClick={() => setHapusTerbuka(false)} disabled={menghapus} className="flex-1 py-2.5 rounded-[10px] border-[1.5px] border-slate-200 bg-white font-bold text-[13px] text-slate-600 cursor-pointer">Batal</button>
              <button onClick={hapus} disabled={menghapus} className="flex-1 py-2.5 rounded-[10px] border-none bg-red-500 font-bold text-[13px] text-white cursor-pointer disabled:opacity-70">
                {menghapus ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fix: notifikasi berhasil atau gagal */}
      {notifikasi && (
        <div role="status" className={`fixed top-6 left-1/2 -translate-x-1/2 z-[100] px-5 py-3 rounded-full shadow-lg font-semibold text-sm text-white ${notifikasi.berhasil ? 'bg-[#628141]' : 'bg-red-500'}`}>
          {notifikasi.teks}
        </div>
      )}
    </div>
  )
}
