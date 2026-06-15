import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { LiveProvider, useLive } from "./state/LiveContext";
import Dashboard from "./pages/Dashboard";
import Shops from "./pages/Shops";
import ShopDetail from "./pages/ShopDetail";
import LiveMonitor from "./pages/LiveMonitor";
import Rules from "./pages/Rules";
import Analytics from "./pages/Analytics";

function Shell() {
  const { connected } = useLive();
  return (
    <Routes>
      <Route element={<Layout connected={connected} />}>
        <Route index element={<Dashboard />} />
        <Route path="shops" element={<Shops />} />
        <Route path="shops/:id" element={<ShopDetail />} />
        <Route path="live" element={<LiveMonitor />} />
        <Route path="rules" element={<Rules />} />
        <Route path="analytics" element={<Analytics />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <LiveProvider>
      <Shell />
    </LiveProvider>
  );
}
