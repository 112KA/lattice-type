import { useNavigate } from 'react-router';
import { useStudio } from '../context/StudioContext.tsx';

export default function SnapshotsPage() {
  const { snapshots, restoreSnapshot, deleteSnapshot, exportJson } = useStudio();
  const navigate = useNavigate();

  return (
    <main className="subpage">
      <div className="subpage-header">
        <div>
          <h2>Snapshots</h2>
          <p className="subpage-desc">
            Studio で保存したカメラ視点・変形案の比較一覧です。クリックで復元します。
          </p>
        </div>
        <button className="ghost-btn" type="button" onClick={exportJson}>
          Export JSON
        </button>
      </div>

      {snapshots.length === 0 ? (
        <div className="empty-panel">
          <p>まだスナップショットがありません。</p>
          <button className="primary-btn" type="button" onClick={() => navigate('/')}>
            Studio で案を保存する
          </button>
        </div>
      ) : (
        <div className="card-grid">
          {snapshots.map((snap, idx) => (
            <article key={snap.id} className="gallery-card snapshot-gallery-card">
              {snap.thumb && (
                <img
                  className="snapshot-thumb"
                  src={snap.thumb}
                  alt={snap.label}
                  onClick={() => {
                    restoreSnapshot(snap);
                    navigate('/');
                  }}
                />
              )}
              <div className="gallery-card-top">
                <span className="gallery-card-title">#{idx + 1} · {snap.interp}</span>
                <span className="badge-mono">
                  {snap.resU}×{snap.resV}×{snap.resW}
                </span>
              </div>
              <div className="snapshot-actions">
                <button
                  className="primary-btn"
                  type="button"
                  onClick={() => {
                    restoreSnapshot(snap);
                    navigate('/');
                  }}
                >
                  Restore
                </button>
                <button
                  className="ghost-btn"
                  type="button"
                  onClick={() => deleteSnapshot(snap.id)}
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
