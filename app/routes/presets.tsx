import { useNavigate } from 'react-router';
import { PRESETS, useStudio } from '../context/StudioContext.tsx';

export default function PresetsPage() {
  const { applyPreset, resU, resV, resW } = useStudio();
  const navigate = useNavigate();

  return (
    <main className="subpage">
      <div className="subpage-header">
        <div>
          <h2>3D Deform Presets</h2>
          <p className="subpage-desc">
            現在の解像度（{resU} × {resV} × {resW}）にプリセットを適用して Studio へ戻ります。
          </p>
        </div>
      </div>

      <div className="card-grid">
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="gallery-card"
            onClick={() => {
              applyPreset(preset.id);
              navigate('/');
            }}
          >
            <div className="gallery-card-top">
              <span className="gallery-card-title">{preset.label}</span>
              <span className="badge-mono">{preset.id}</span>
            </div>
            <p className="gallery-card-desc">{preset.desc}</p>
            <span className="gallery-card-cta">Apply &amp; Open Studio →</span>
          </button>
        ))}
      </div>
    </main>
  );
}
