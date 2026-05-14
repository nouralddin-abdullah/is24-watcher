import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Shell } from "./layout/Shell";
import { Dashboard } from "./pages/Dashboard";
import { ProfileEditor } from "./pages/ProfileEditor";
import { History } from "./pages/History";
import { LocationTreeDemo } from "./pages/_LocationTreeDemo";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/_demo/location" element={<LocationTreeDemo />} />
        <Route element={<Shell />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/profiles/new" element={<ProfileEditor />} />
          <Route path="/profiles/:id" element={<ProfileEditor />} />
          <Route path="/history" element={<History />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
