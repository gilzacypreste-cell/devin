import React from 'react';
import { Route } from 'react-router-dom';
import AdminRoute from './components/AdminRoute';

const AdminDashboard = React.lazy(() => import('./pages/admin/Dashboard'));
const AdminSubscribers = React.lazy(() => import('./pages/admin/Subscribers'));
const AdminFinance = React.lazy(() => import('./pages/admin/Finance'));
const AdminIPTV = React.lazy(() => import('./pages/admin/IPTV'));
const AdminVOD = React.lazy(() => import('./pages/admin/VOD'));
const AdminResellers = React.lazy(() => import('./pages/admin/Resellers'));
const AdminSecurity = React.lazy(() => import('./pages/admin/Security'));
const AdminSettings = React.lazy(() => import('./pages/admin/Settings'));
const AdminCatalogControl = React.lazy(() => import('./pages/admin/CatalogControl'));
const AdminIngestion = React.lazy(() => import('./pages/admin/Ingestion'));
const StreamTester = React.lazy(() => import('./pages/admin/StreamTester'));
const AdminP2PSettings = React.lazy(() => import('./pages/admin/P2PSettings'));

const LazyFallback = () => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0B0F]">
    <div className="w-12 h-12 border-4 border-[#E50914] border-t-transparent rounded-full animate-spin" />
  </div>
);

// Fragment com Route elements — deve ser filho direto de <Routes> (não componente)
export const AdminRoutesFragment = (
  <>
    <Route path="/admin" element={<AdminRoute><React.Suspense fallback={<LazyFallback />}><AdminDashboard /></React.Suspense></AdminRoute>} />
      <Route path="/admin/subscribers" element={<AdminRoute><React.Suspense fallback={<LazyFallback />}><AdminSubscribers /></React.Suspense></AdminRoute>} />
      <Route path="/admin/finance" element={<AdminRoute><React.Suspense fallback={<LazyFallback />}><AdminFinance /></React.Suspense></AdminRoute>} />
      <Route path="/admin/iptv" element={<AdminRoute><React.Suspense fallback={<LazyFallback />}><AdminIPTV /></React.Suspense></AdminRoute>} />
      <Route path="/admin/vod" element={<AdminRoute><React.Suspense fallback={<LazyFallback />}><AdminVOD /></React.Suspense></AdminRoute>} />
      <Route path="/admin/resellers" element={<AdminRoute><React.Suspense fallback={<LazyFallback />}><AdminResellers /></React.Suspense></AdminRoute>} />
      <Route path="/admin/security" element={<AdminRoute><React.Suspense fallback={<LazyFallback />}><AdminSecurity /></React.Suspense></AdminRoute>} />
      <Route path="/admin/settings" element={<AdminRoute><React.Suspense fallback={<LazyFallback />}><AdminSettings /></React.Suspense></AdminRoute>} />
      <Route path="/admin/catalog" element={<AdminRoute><React.Suspense fallback={<LazyFallback />}><AdminCatalogControl /></React.Suspense></AdminRoute>} />
      <Route path="/admin/ingestion" element={<AdminRoute><React.Suspense fallback={<LazyFallback />}><AdminIngestion /></React.Suspense></AdminRoute>} />
      <Route path="/admin/stream-test" element={<AdminRoute><React.Suspense fallback={<LazyFallback />}><StreamTester /></React.Suspense></AdminRoute>} />
      <Route path="/admin/p2p" element={<AdminRoute><React.Suspense fallback={<LazyFallback />}><AdminP2PSettings /></React.Suspense></AdminRoute>} />
  </>
);

export default AdminRoutesFragment;
