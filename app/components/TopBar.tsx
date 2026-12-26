import { NavLink, useLocation } from 'react-router';
import { useStudio } from '../context/StudioContext.tsx';

export function TopBar() {
  const {
    mode,
    setMode,
    canUndo,
    canRedo,
    undo,
    redo,
    resetLattice,
    saveSnapshot,
    exportPng,
    snapshots,
    viewportActionsRef,
  } = useStudio();
  const location = useLocation();
  const isStudio = location.pathname === '/';

  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <h1>
            Lattice Type Lab <span className="brand-tag">R3F</span>
          </h1>
        </div>
        <nav className="route-nav" aria-label="ページ切替">
          <NavLink to="/" end className={({ isActive }) => `nav-tab${isActive ? ' active' : ''}`}>
            Studio
          </NavLink>
          <NavLink
            to="/presets"
            className={({ isActive }) => `nav-tab${isActive ? ' active' : ''}`}
          >
            Presets
          </NavLink>
          <NavLink
            to="/snapshots"
            className={({ isActive }) => `nav-tab${isActive ? ' active' : ''}`}
          >
            Snapshots{snapshots.length > 0 ? ` (${snapshots.length})` : ''}
          </NavLink>
          <NavLink to="/demo" className={({ isActive }) => `nav-tab${isActive ? ' active' : ''}`}>
            Demos
          </NavLink>
        </nav>
      </div>

      {isStudio && (
        <div className="topbar-center">
          <div className="segmented" role="group" aria-label="表示モード">
            <button
              className={`seg-btn${mode === 'edit' ? ' active' : ''}`}
              type="button"
              onClick={() => setMode('edit')}
              title="Edit Mode: 制御点を編集 (Tab)"
            >
              Edit
            </button>
            <button
              className={`seg-btn${mode === 'preview' ? ' active' : ''}`}
              type="button"
              onClick={() => setMode('preview')}
              title="Preview Mode: 仕上がり確認 (Tab)"
            >
              Preview
            </button>
          </div>
          <div className="divider-v" />
          <div className="action-group">
            <button
              className="icon-btn"
              type="button"
              title="元に戻す (Ctrl+Z)"
              disabled={!canUndo}
              onClick={undo}
            >
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 14L4 9l5-5" />
                <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
              </svg>
            </button>
            <button
              className="icon-btn"
              type="button"
              title="やり直し (Ctrl+Shift+Z)"
              disabled={!canRedo}
              onClick={redo}
            >
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M15 14l5-5-5-5" />
                <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
              </svg>
            </button>
            <button
              className="ghost-btn"
              type="button"
              title="カメラリセット (R)"
              onClick={() => viewportActionsRef.current?.resetCamera()}
            >
              Camera
            </button>
            <button
              className="ghost-btn"
              type="button"
              title="制御点をリセット (Alt+G)"
              onClick={resetLattice}
            >
              Reset
            </button>
          </div>
        </div>
      )}

      <div className="topbar-right">
        {isStudio && (
          <>
            <button className="ghost-btn" type="button" onClick={saveSnapshot}>
              + Snapshot
            </button>
            <button className="primary-btn" type="button" onClick={exportPng}>
              Export PNG
            </button>
          </>
        )}
      </div>
    </header>
  );
}
