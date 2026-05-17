import { HashRouter, Routes, Route, Navigate, useParams } from "react-router-dom";
import { Toaster } from "sonner";
import { Shell } from "./layout/Shell";
import { Dashboard } from "./pages/Dashboard";
import { ProfileEditor } from "./pages/ProfileEditor";
import { History } from "./pages/History";
import { Settings } from "./pages/Settings";
import { LocationTreeDemo } from "./pages/_LocationTreeDemo";

// Force-remount the editor when the profile id changes so React Router doesn't
// reuse stale form state across /profiles/1 → /profiles/new transitions.
// Single dynamic route — "new" is a special-case id handled inside ProfileEditor.
function ProfileEditorRoute() {
  const { id } = useParams<{ id: string }>();
  return <ProfileEditor key={id ?? "new"} />;
}

export default function App() {
  return (
    <HashRouter>
      <Toaster position="bottom-right" richColors />
      <Routes>
        <Route path="/_demo/location" element={<LocationTreeDemo />} />
        <Route element={<Shell />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/profiles/:id" element={<ProfileEditorRoute />} />
          <Route path="/history" element={<History />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
