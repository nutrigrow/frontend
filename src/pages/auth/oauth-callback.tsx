import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authService, tokenStorage } from '../../services/api';

const OAuthCallback = () => {
  const [searchParams] = useSearchParams();
  const errorMessage = searchParams.get('message') || searchParams.get('error');
  const accessToken = searchParams.get('accessToken');
  const refreshToken = searchParams.get('refreshToken');
  const [error, setError] = useState<string | null>(() => {
    if (errorMessage) return errorMessage;
    if (!accessToken || !refreshToken) return 'Autentikasi Google dibatalkan atau gagal.';
    return null;
  });

  useEffect(() => {
    if (!accessToken || !refreshToken || errorMessage) {
      return;
    }

    let cancelled = false;

    const finishLogin = async () => {
      tokenStorage.setTokens(accessToken, refreshToken);
      try {
        const user = await authService.getMe();
        if (cancelled) return;
        const target = user?.role?.toUpperCase() === 'ADMIN' ? '/admin' : '/dashboard';
        window.location.replace(target);
      } catch {
        if (cancelled) return;
        tokenStorage.clear();
        setError('Sesi Google gagal dimuat. Silakan coba masuk kembali.');
      }
    };

    void finishLogin();
    return () => {
      cancelled = true;
    };
  }, [accessToken, refreshToken, errorMessage]);

  if (error) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '60vh',
          padding: '24px',
          fontFamily: 'Inter, sans-serif',
          textAlign: 'center',
          gap: '16px',
        }}
      >
        <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#0F172A', margin: 0 }}>
          Login Google Gagal
        </h2>
        <p style={{ fontSize: '14px', color: '#64748B', maxWidth: '420px', margin: 0 }}>
          {error}
        </p>
        <Link
          to="/sign-in"
          style={{
            padding: '10px 20px',
            borderRadius: '8px',
            background: '#628141',
            color: '#FFF',
            fontWeight: 600,
            fontSize: '14px',
            textDecoration: 'none',
          }}
        >
          Kembali ke Masuk
        </Link>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        fontFamily: 'Inter, sans-serif',
        color: '#64748B',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            border: '4px solid var(--color-nutri-green-soft)',
            borderTopColor: 'var(--color-nutri-green)',
            animation: 'spin 1s linear infinite',
          }}
        />
        <h2>Memproses akun Google kamu...</h2>
      </div>
    </div>
  );
};

export default OAuthCallback;
