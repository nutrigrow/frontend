import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import axios from 'axios';
import { AdminLayout } from './admin-layout';
import { adminService } from '../../services/admin.service';

type FormValues = {
  nama: string;
  email: string;
  gelar: string;
  spesialisasi: string;
  noTelepon: string;
  bio: string;
};

type ServerFieldError = { field: string; message: string };

const LEAVE_MESSAGE = 'Perubahan belum disimpan. Yakin mau keluar dari halaman ini?';

export default function NutritionistEdit() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<FormValues>();

  // ==== Ambil data lama, lalu isi ke form ====
  useEffect(() => {
    let active = true;

    adminService
      .getNutritionists({ limit: 100 })
      .then((res) => {
        if (!active) return;
        const found = res.nutritionists.find((n) => n.id === Number(id));
        if (!found) {
          setLoadError('Ahli gizi tidak ditemukan.');
          return;
        }
        reset({
          nama: found.nama,
          email: found.email,
          gelar: found.gelar ?? '',
          spesialisasi: found.spesialisasi ?? '',
          noTelepon: found.noTelepon ?? '',
          bio: found.bio ?? '',
        });
      })
      .catch(() => {
        if (active) setLoadError('Gagal memuat data ahli gizi.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, reset]);

  // ===== Peringatan saat tutup tab/refresh =====
  useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  // ===== Peringatan saat klik link lain (menu sidebar admin, dll) =====
  useEffect(() => {
    if (!isDirty) return;

    const handleClick = (e: MouseEvent) => {
      const link = (e.target as HTMLElement).closest('a');
      if (!link) return;
      if (!window.confirm(LEAVE_MESSAGE)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, [isDirty]);

  // ===== Tombol Batal =====
  const handleCancel = () => {
    if (isDirty && !window.confirm(LEAVE_MESSAGE)) return;
    navigate('/admin/nutritionists');
  };

  // ===== Simpan + tampilkan error dari server =====
  const onSubmit = async (values: FormValues) => {
    setServerError('');
    try {
      await adminService.updateNutritionist(Number(id), values);
      reset(values); 
      navigate('/admin/nutritionists');
    } catch (err) {
      if (!axios.isAxiosError(err)) {
        setServerError('Terjadi kesalahan. Coba lagi.');
        return;
      }

      const status = err.response?.status;
      const data = err.response?.data as { message?: string; errors?: ServerFieldError[] };

      if (status === 400 && data?.errors?.length) {
        // pasang setiap error ke field-nya
        data.errors.forEach((item) => {
          setError(item.field as keyof FormValues, { message: item.message });
        });
      } else if (status === 409) {
        // email sudah dipakai akun lain
        setError('email', { message: data?.message ?? 'Email sudah terdaftar' });
      } else {
        setServerError(data?.message ?? 'Gagal menyimpan. Coba lagi.');
      }
    }
  };

  return (
    <AdminLayout>
      <div className="mx-auto max-w-xl p-6">
        <Link to="/admin/nutritionists" className="text-sm text-gray-500 hover:underline">
          ← Kembali ke daftar
        </Link>
        <h1 className="mb-4 mt-2 text-2xl font-bold">Edit Ahli Gizi</h1>

        {loading && <p>Memuat data...</p>}
        {loadError && <p className="text-red-600">{loadError}</p>}

        {!loading && !loadError && (
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4">
            {serverError && <p className="rounded bg-red-50 p-3 text-red-600">{serverError}</p>}
            {isDirty && <p className="text-sm text-amber-600">Ada perubahan yang belum disimpan.</p>}

            <label>
              Nama
              <input {...register('nama')} className="mt-1 w-full rounded border p-2" />
              {errors.nama && <p className="text-sm text-red-600">{errors.nama.message}</p>}
            </label>

            <label>
              Email
              <input type="email" {...register('email')} className="mt-1 w-full rounded border p-2" />
              {errors.email && <p className="text-sm text-red-600">{errors.email.message}</p>}
            </label>

            <label>
              Gelar
              <input {...register('gelar')} className="mt-1 w-full rounded border p-2" />
              {errors.gelar && <p className="text-sm text-red-600">{errors.gelar.message}</p>}
            </label>

            <label>
              Spesialisasi
              <input {...register('spesialisasi')} className="mt-1 w-full rounded border p-2" />
              {errors.spesialisasi && <p className="text-sm text-red-600">{errors.spesialisasi.message}</p>}
            </label>

            <label>
              No. Telepon
              <input {...register('noTelepon')} className="mt-1 w-full rounded border p-2" />
              {errors.noTelepon && <p className="text-sm text-red-600">{errors.noTelepon.message}</p>}
            </label>

            <label>
              Bio
              <textarea {...register('bio')} rows={4} className="mt-1 w-full rounded border p-2" />
              {errors.bio && <p className="text-sm text-red-600">{errors.bio.message}</p>}
            </label>

            <div className="flex gap-2">
              <button type="button" onClick={handleCancel} className="rounded-lg border px-4 py-2">
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !isDirty}
                className="rounded-lg bg-green-600 px-4 py-2 text-white disabled:opacity-50"
              >
                {isSubmitting ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        )}
      </div>
    </AdminLayout>
  );
}