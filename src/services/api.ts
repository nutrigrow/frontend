import axios from 'axios';

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
if (!API_URL && import.meta.env.DEV) {
  console.warn('VITE_API_URL belum disetel pada environment.');
}

// ─── Axios instance ────────────────────────────────────────────────────────────
export const apiClient = axios.create({
  baseURL: API_URL,
  timeout: 10000,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Token helpers (localStorage) ─────────────────────────────────────────────
export const tokenStorage = {
  getAccess:      ()       => localStorage.getItem('accessToken'),
  getRefresh:     ()       => localStorage.getItem('refreshToken'),
  setTokens:      (access: string, refresh: string) => {
    localStorage.setItem('accessToken',  access);
    localStorage.setItem('refreshToken', refresh);
  },
  clear:          ()       => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
  },
};

// ─── Request interceptor: lampirkan Bearer token ke setiap request ─────────────
apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const AUTH_NO_REFRESH_PATHS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/refresh',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/auth/verify-email',
  '/api/auth/change-password',
  '/api/auth/logout',
];

const PUBLIC_AUTH_ROUTES = ['/sign-in', '/sign-up', '/reset-password', '/verify-email', '/auth/error'];

// ─── Response interceptor: auto-refresh jika access token expired (401) ────────
let isRefreshing = false;
let queue: Array<{ resolve: (token: string) => void; reject: (err: unknown) => void }> = [];

const flushQueue = (err: unknown, token: string | null = null) => {
  queue.forEach(({ resolve, reject }) => {
    if (token) resolve(token);
    else reject(err);
  });
  queue = [];
};

apiClient.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const reqUrl = String(original?.url || '');
    const isAuthEndpoint = AUTH_NO_REFRESH_PATHS.some((path) => reqUrl.includes(path));

    if (error.response?.status === 401 && original && !original._retry && !isAuthEndpoint) {
      original._retry = true;

      const refreshToken = tokenStorage.getRefresh();
      if (!refreshToken) {
        tokenStorage.clear();
        if (!PUBLIC_AUTH_ROUTES.includes(window.location.pathname)) {
          window.location.href = '/sign-in';
        }
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          queue.push({
            resolve: (newToken) => {
              original.headers.Authorization = `Bearer ${newToken}`;
              resolve(apiClient(original));
            },
            reject,
          });
        });
      }

      isRefreshing = true;

      try {
        const { data } = await axios.post(`${API_URL}/api/auth/refresh`, { refreshToken });
        const { accessToken, refreshToken: newRefresh } = data.data.tokens;
        tokenStorage.setTokens(accessToken, newRefresh);

        flushQueue(null, accessToken);

        original.headers.Authorization = `Bearer ${accessToken}`;
        return apiClient(original);
      } catch (refreshError) {
        flushQueue(refreshError, null);
        tokenStorage.clear();
        if (!PUBLIC_AUTH_ROUTES.includes(window.location.pathname)) {
          window.location.href = '/sign-in';
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// ─── Auth Service ──────────────────────────────────────────────────────────────
export const authService = {

  /** Login dengan email & password. Menyimpan token ke localStorage. */
  login: async (email: string, password: string) => {
    const { data } = await apiClient.post('/api/auth/login', { email, password });
    const { accessToken, refreshToken } = data.data.tokens;
    tokenStorage.setTokens(accessToken, refreshToken);
    return data.data.user;
  },

  /** Register user baru. Backend akan kirim email verifikasi, belum buat akun di DB. */
  register: async (nama: string, email: string, password: string) => {
    const { data } = await apiClient.post('/api/auth/register', { nama, email, password });
    return data;
  },

  /** Kirim link reset password ke email. */
  forgotPassword: async (email: string) => {
    const { data } = await apiClient.post('/api/auth/forgot-password', { email });
    return data;
  },

  /** Reset password menggunakan token dari email. */
  resetPassword: async (token: string, password: string) => {
    const { data } = await apiClient.post('/api/auth/reset-password', { token, password });
    return data;
  },

  /** Logout: revoke refresh token di backend + hapus dari localStorage. */
  logout: async () => {
    const refreshToken = tokenStorage.getRefresh();
    try {
      await apiClient.post('/api/auth/logout', { refreshToken });
    } finally {
      tokenStorage.clear();
    }
  },

  /** Ambil data user yang sedang login. */
  getMe: async () => {
    const { data } = await apiClient.get('/api/auth/me');
    return data.data.user;
  },

  /** Redirect ke Google OAuth (backend yang handle). */
  loginWithGoogle: () => {
    window.location.href = `${API_URL}/api/auth/google`;
  },

  /** Cek apakah user sudah login (ada access token). */
  isLoggedIn: () => !!tokenStorage.getAccess(),
};