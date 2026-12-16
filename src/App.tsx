import { Suspense, lazy, useEffect, type ReactNode } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'motion/react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { MonitoringProvider } from './context/MonitoringContext';
import AnimatedPage from './components/AnimatedPage';
import ErrorBoundary from './components/ErrorBoundary';
import Header from './components/header';
import Footer from './components/footer';
import MonitoringToast from './components/monitoring-toast';
import ScrollToTop from './components/scroll-to-top';
import { AdminRoute, ProtectedRoute, PublicOnlyRoute } from './components/ProtectedRoute';

const AboutUs = lazy(() => import('./pages/about-us'));
const NotFound = lazy(() => import('./pages/not-found'));
const SignIn = lazy(() => import('./pages/auth/sign-in'));
const SignUp = lazy(() => import('./pages/auth/sign-up'));
const ResetPassword = lazy(() => import('./pages/auth/reset-password'));
const VerifyEmail = lazy(() => import('./pages/auth/verify-email'));
const OAuthCallback = lazy(() => import('./pages/auth/oauth-callback'));

const Dashboard = lazy(() => import('./pages/dashboard'));
const GrowthTracker = lazy(() => import('./pages/growth-tracker'));
// Fix: menambah halaman baru Detail Pengukuran
const DetailPengukuran = lazy(() => import('./pages/detail-pengukuran'));
const HealthLog = lazy(() => import('./pages/health-log'));
const Profile = lazy(() => import('./pages/profile'));

const NutriShop = lazy(() => import('./pages/nutrishop'));
const ProductDetail = lazy(() => import('./pages/product-detail'));
const Cart = lazy(() => import('./pages/cart'));
const Checkout = lazy(() => import('./pages/checkout'));
const OrderDetail = lazy(() => import('./pages/order-detail'));

const Artikel = lazy(() => import('./pages/artikel'));
const BacaArtikel = lazy(() => import('./pages/baca-artikel'));

const TeleNutritionist = lazy(() => import('./pages/tele-nutritionist'));
const DetailSpesialis = lazy(() => import('./pages/detail-spesialis'));
const BookingKonsultasi = lazy(() => import('./pages/booking-konsultasi'));
const KonsultasiSaya = lazy(() => import('./pages/konsultasi-saya'));

const AdminDashboard = lazy(() => import('./pages/admin/dashboard'));
const TransaksiTeleNutri = lazy(() => import('./pages/admin/tele'));
const TransaksiNutriShop = lazy(() => import('./pages/admin/nutrishop'));
const UserManagement = lazy(() => import('./pages/admin/user-management'));
const ProductManagement = lazy(() => import('./pages/admin/product-management'));
const NutritionistManagement = lazy(() => import('./pages/admin/nutritionist-management'));
const ArticleManagement = lazy(() => import('./pages/admin/article-management'));

const RouteLoader = () => (
  <div className="min-h-[50vh] flex items-center justify-center">
    <div
      style={{
        width: 32,
        height: 32,
        borderRadius: '50%',
        border: '3px solid var(--color-nutri-green-soft)',
        borderTopColor: 'var(--color-nutri-green)',
        animation: 'spin 0.8s linear infinite',
      }}
    />
  </div>
);

// ─── Layout Wrapper ──────────────────────────────────────────────────────────
function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isLoggedIn } = useAuth();
  const isAdminRoute = location.pathname.startsWith('/admin');

  useEffect(() => {
    // Redirect logged-in admin immediately to the admin console if they try to access any regular/public route.
    if (
      isLoggedIn &&
      user?.role?.toUpperCase() === 'ADMIN' &&
      !isAdminRoute &&
      location.pathname !== '/auth/callback'
    ) {
      navigate('/admin', { replace: true });
    }
  }, [isLoggedIn, user, isAdminRoute, location.pathname, navigate]);

  // Helper to wrap route element with page transition animations
  const animated = (element: ReactNode) => <AnimatedPage>{element}</AnimatedPage>;

  return (
    <div className={isAdminRoute ? '' : 'min-h-screen bg-white flex flex-col'}>
      {/* Header global TIDAK tampil di halaman admin */}
      {!isAdminRoute && <Header />}
      {!isAdminRoute && <MonitoringToast />}

      <div className={isAdminRoute ? '' : 'flex-grow'}>
        <ErrorBoundary>
          <Suspense fallback={<RouteLoader />}>
            <AnimatePresence mode="wait">
              <Routes location={location} key={location.pathname}>
                {/* ── Public ── */}
                <Route path="/" element={animated(<AboutUs />)} />
                <Route path="/verify-email" element={animated(<VerifyEmail />)} />
                <Route path="/auth/callback" element={animated(<OAuthCallback />)} />
                <Route path="/auth/error" element={animated(<OAuthCallback />)} />
                <Route path="/nutrishop" element={animated(<NutriShop />)} />
                <Route path="/product/:id" element={animated(<ProductDetail />)} />
                <Route path="/checkout" element={animated(<ProtectedRoute><Checkout /></ProtectedRoute>)} />
                <Route path="/artikel" element={animated(<Artikel />)} />
                <Route path="/baca-artikel/:id" element={animated(<BacaArtikel />)} />

                {/* ── Auth only ── */}
                <Route path="/sign-in" element={animated(<PublicOnlyRoute><SignIn /></PublicOnlyRoute>)} />
                <Route path="/sign-up" element={animated(<PublicOnlyRoute><SignUp /></PublicOnlyRoute>)} />
                <Route path="/reset-password" element={animated(<PublicOnlyRoute><ResetPassword /></PublicOnlyRoute>)} />

                {/* ── Protected ── */}
                <Route path="/dashboard" element={animated(<ProtectedRoute><Dashboard /></ProtectedRoute>)} />
                <Route path="/growth-tracker" element={animated(<ProtectedRoute><GrowthTracker /></ProtectedRoute>)} />
                {/* Fix: alamat halaman detail untuk satu baris pengukuran */}
                <Route path="/growth-tracker/:childId/pengukuran/:recordId" element={animated(<ProtectedRoute><DetailPengukuran /></ProtectedRoute>)} />
                <Route path="/health-log" element={animated(<ProtectedRoute><HealthLog /></ProtectedRoute>)} />
                <Route path="/profile" element={animated(<ProtectedRoute><Profile /></ProtectedRoute>)} />
                <Route path="/cart" element={animated(<ProtectedRoute><Cart /></ProtectedRoute>)} />
                <Route path="/orders" element={animated(<ProtectedRoute><OrderDetail /></ProtectedRoute>)} />
                <Route path="/order/:id" element={animated(<ProtectedRoute><OrderDetail /></ProtectedRoute>)} />
                <Route path="/tele-nutritionist" element={animated(<TeleNutritionist />)} />
                <Route path="/detail-spesialis/:id" element={animated(<DetailSpesialis />)} />
                <Route path="/booking-konsultasi/:id" element={animated(<ProtectedRoute><BookingKonsultasi /></ProtectedRoute>)} />
                <Route path="/konsultasi-saya" element={animated(<ProtectedRoute><KonsultasiSaya /></ProtectedRoute>)} />

                {/* ── Admin ── */}
                <Route path="/admin" element={animated(<AdminRoute><AdminDashboard /></AdminRoute>)} />
                <Route path="/admin/tele" element={animated(<AdminRoute><TransaksiTeleNutri /></AdminRoute>)} />
                <Route path="/admin/nutrishop" element={animated(<AdminRoute><TransaksiNutriShop /></AdminRoute>)} />
                <Route path="/admin/users" element={animated(<AdminRoute><UserManagement /></AdminRoute>)} />
                <Route path="/admin/products" element={animated(<AdminRoute><ProductManagement /></AdminRoute>)} />
                <Route path="/admin/nutritionists" element={animated(<AdminRoute><NutritionistManagement /></AdminRoute>)} />
                <Route path="/admin/articles" element={animated(<AdminRoute><ArticleManagement /></AdminRoute>)} />

                {/* ── Fallback ── */}
                <Route path="*" element={animated(<NotFound />)} />
              </Routes>
            </AnimatePresence>
          </Suspense>
        </ErrorBoundary>
      </div>

      {/* Footer global TIDAK tampil di halaman admin */}
      {!isAdminRoute && <Footer />}
    </div>
  );
}

// ─── Main App Component ───────────────────────────────────────────────────────
function App() {
  return (
    <Router>
      <ScrollToTop />
      <AuthProvider>
        <MonitoringProvider>
          <AppLayout />
        </MonitoringProvider>
      </AuthProvider>
    </Router>
  );
}

export default App;
