import { Route, Routes } from 'react-router-dom';
import { AppProvider } from '@/context/AppContext';
import { ROUTES } from './routes';
import { Shell } from '@/components/layout/Shell';
import Roles from '@/pages/Roles';
import HomeScreen from '@/pages/citizen/Home';
import MapScreen from '@/pages/citizen/Map';
import PayWait from '@/pages/citizen/PayWait';
import Otp from '@/pages/citizen/Otp';
import Finder from '@/pages/citizen/Finder';
import Owner from '@/pages/citizen/Owner';
import Pass from '@/pages/citizen/Pass';
import Pieces from '@/pages/citizen/Pieces';
import Profile from '@/pages/citizen/Profile';
import ShopHome from '@/pages/shop/ShopHome';
import ShopScan from '@/pages/shop/ShopScan';
import ShopPieces from '@/pages/shop/ShopPieces';
import ShopHistory from '@/pages/shop/ShopHistory';
import ShopA from '@/pages/shop/ShopA';
import ShopB from '@/pages/shop/ShopB';
import ShopOptions from '@/pages/shop/ShopOptions';
import ShopPending from '@/pages/shop/ShopPending';
import ShopApply from '@/pages/shop/ShopApply';
import AdminLogin from '@/pages/admin/AdminLogin';
import ADash from '@/pages/admin/ADash';
import { APay, AProofs } from '@/pages/admin/Queue';
import AMap from '@/pages/admin/AMap';
import APayouts from '@/pages/admin/APayouts';
import ADocuments from '@/pages/admin/ADocuments';
import AdminOptions from '@/pages/admin/AdminOptions';

export default function App() {
  return (
    <AppProvider>
      <Shell>
        <Routes>
          <Route path={ROUTES.roles.path} element={<Roles />} />
          <Route path={ROUTES.home.path} element={<HomeScreen />} />
          <Route path={ROUTES.map.path} element={<MapScreen />} />
          <Route path={ROUTES.payWait.path} element={<PayWait />} />
          <Route path={ROUTES.otp.path} element={<Otp />} />
          <Route path={ROUTES.finder.path} element={<Finder />} />
          <Route path={ROUTES.owner.path} element={<Owner />} />
          <Route path={ROUTES.pass.path} element={<Pass />} />
          <Route path={ROUTES.pieces.path} element={<Pieces />} />
          <Route path={ROUTES.profile.path} element={<Profile />} />
          <Route path={ROUTES.shopHome.path} element={<ShopHome />} />
          <Route path={ROUTES.shopScan.path} element={<ShopScan />} />
          <Route path={ROUTES.shopPieces.path} element={<ShopPieces />} />
          <Route path={ROUTES.shopHistory.path} element={<ShopHistory />} />
          <Route path={ROUTES.shopA.path} element={<ShopA />} />
          <Route path={ROUTES.shopB.path} element={<ShopB />} />
          <Route path={ROUTES.shopOptions.path} element={<ShopOptions />} />
          <Route path={ROUTES.shopPending.path} element={<ShopPending />} />
          <Route path={ROUTES.shopApply.path} element={<ShopApply />} />
          <Route path={ROUTES.adminLogin.path} element={<AdminLogin />} />
          <Route path={ROUTES.a_dash.path} element={<ADash />} />
          <Route path={ROUTES.a_pay.path} element={<APay />} />
          <Route path={ROUTES.a_proofs.path} element={<AProofs />} />
          <Route path={ROUTES.a_map.path} element={<AMap />} />
          <Route path={ROUTES.a_payouts.path} element={<APayouts />} />
          <Route path={ROUTES.a_docs.path} element={<ADocuments />} />
          <Route path={ROUTES.a_options.path} element={<AdminOptions />} />
          <Route path="*" element={<Roles />} />
        </Routes>
      </Shell>
    </AppProvider>
  );
}
