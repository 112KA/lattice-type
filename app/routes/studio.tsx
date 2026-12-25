import { Link } from 'react-router';
import { LeftPanel } from '../components/LeftPanel.tsx';
import { Viewport3D } from '../components/Viewport3D.tsx';
import { PRESETS, useStudio } from '../context/StudioContext.tsx';

export default function StudioPage() {
  const { applyPreset, snapshots, restoreSnapshot, deleteSnapshot, exportJson } = useStudio();

  return (
    <div className="workspace">
      <LeftPanel />

      <main className="viewport-area">
        <Viewport3D />
      </main>

      <aside className="sidebar sidebar-right" aria-label="プリセットとスナップショット">
        <section className="panel-section">
          <div className="section-header">
            <h2>3D Deform Presets</h2>
            <Link to="/presets" className="text-link">
              All
            </Link>
          </div>
          <div className="preset-grid">
            {PRESETS.map((preset) => (
              <button
                key={preset.id}
                className={`preset-btn${preset.id === 'identity' ? ' preset-wide' : ''}`}
                type="button"
                onClick={() => applyPreset(preset.id)}
              >
                {preset.id === 'identity' ? 'Flat (Reset)' : preset.label}
              </button>
            ))}
          </div>
        </section>

        <section className="panel-section snapshots-section">
          <div className="section-header">
            <h2>Snapshots</h2>
            <button className="text-link" type="button" onClick={exportJson}>
              JSON
            </button>
          </div>
          <div className="snapshot-list">
            {snapshots.length === 0 ? (
              <p className="empty-hint">
                「+ Snapshot」でカメラ視点・変形案を保存し、クリックで切り替え比較できます。
              </p>
            ) : (
              snapshots.map((snap, idx) => (
                <div
                  key={snap.id}
                  className="snapshot-card"
                  onClick={() => restoreSnapshot(snap)}
                >
                  {snap.thumb && (
                    <img className="snapshot-thumb" src={snap.thumb} alt={snap.label} />
                  )}
                  <div className="snapshot-meta">
                    <span>
                      #{idx + 1} · {snap.resU}×{snap.resV}×{snap.resW}
                    </span>
                    <button
                      className="snapshot-del"
                      type="button"
                      title="削除"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteSnapshot(snap.id);
                      }}
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="panel-section">
          <div className="section-header">
            <h2>Shortcuts</h2>
          </div>
          <dl className="shortcut-list">
            <div>
              <dt>Tab</dt>
              <dd>Edit / Preview 切替</dd>
            </div>
            <div>
              <dt>A</dt>
              <dd>全制御点を選択 / 解除</dd>
            </div>
            <div>
              <dt>R</dt>
              <dd>カメラをリセット</dd>
            </div>
            <div>
              <dt>Alt + G</dt>
              <dd>制御点をフラットに戻す</dd>
            </div>
            <div>
              <dt>Ctrl + Z</dt>
              <dd>Undo / Ctrl+Shift+Z Redo</dd>
            </div>
          </dl>
        </section>
      </aside>
    </div>
  );
}
