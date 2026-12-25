import { HashRouter, Route, Routes } from 'react-router';
import { StudioProvider } from './context/StudioContext.tsx';
import { TopBar } from './components/TopBar.tsx';
import { StudioPage } from './pages/StudioPage.tsx';
import { PresetsPage } from './pages/PresetsPage.tsx';
import { SnapshotsPage } from './pages/SnapshotsPage.tsx';

export function App() {
  return (
    <StudioProvider>
      <HashRouter>
        <div className="app-shell">
          <TopBar />
          <Routes>
            <Route path="/" element={<StudioPage />} />
            <Route path="/presets" element={<PresetsPage />} />
            <Route path="/snapshots" element={<SnapshotsPage />} />
          </Routes>
        </div>
      </HashRouter>
    </StudioProvider>
  );
}
