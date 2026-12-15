import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { apiClient } from '../../services/api';

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState(() =>
    token ? 'Memverifikasi email...' : 'Token tidak ditemukan.'
  );
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const verify = async () => {
      try {
        await apiClient.get(`/api/auth/verify-email?token=${encodeURIComponent(token)}`);
        if (cancelled) return;
        setStatus('Email berhasil diverifikasi! Mengalihkan ke login...');
        timer = setTimeout(() => navigate('/sign-in'), 3000);
      } catch (err: unknown) {
        if (cancelled) return;
        const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
        setStatus(msg || 'Verifikasi gagal.');
      }
    };

    void verify();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [token, navigate]);

  return (
    <div style={{ padding: '100px 24px', textAlign: 'center', fontFamily: 'Inter, sans-serif' }}>
      <h1>{status}</h1>
    </div>
  );
};

export default VerifyEmail;
