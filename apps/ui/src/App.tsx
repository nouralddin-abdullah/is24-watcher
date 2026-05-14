import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";
import { Toaster } from "sonner";
import { Shell } from "./layout/Shell";
import { Dashboard } from "./pages/Dashboard";
import { ProfileEditor } from "./pages/ProfileEditor";
import { History } from "./pages/History";
import { LocationTreeDemo } from "./pages/_LocationTreeDemo";

// Force-remount the editor when the profile id changes so React Router doesn't
// reuse stale form state across /profiles/1 → /profiles/new transitions.
function ProfileEditorRoute() {
  const { id } = useParams<{ id: string }>();
  return <ProfileEditor key={id ?? "new"} />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Toaster position="bottom-right" richColors />
      <Routes>
        <Route path="/_demo/location" element={<LocationTreeDemo />} />
        <Route element={<Shell />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/profiles/new" element={<ProfileEditorRoute />} />
          <Route path="/profiles/:id" element={<ProfileEditorRoute />} />
          <Route path="/history" element={<History />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
