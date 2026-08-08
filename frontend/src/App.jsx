import { Routes, Route } from 'react-router-dom';
import Landing from './pages/Landing';
import Login from './pages/Login';
import DashboardLayout from './components/DashboardLayout';
import DashboardHome from './pages/DashboardHome';
import Inventory from './pages/Inventory';
import Maintenance from './pages/Maintenance';
import Cash from './pages/Cash';
import Settings from './pages/Settings';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/dashboard" element={<DashboardLayout />}>
        <Route index element={<DashboardHome />} />
        <Route path="inventory" element={<Inventory />} />
        <Route path="maintenance" element={<Maintenance />} />
        <Route path="cash" element={<Cash />} />
        <Route path="settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}
