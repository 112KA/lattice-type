import { useStudio, type MaterialType } from '../context/StudioContext.tsx';
import type { InterpMode } from '../lattice3d.ts';
import type { TextAlign } from '../textGeometry.ts';

export function LeftPanel() {
  const {
    text,
    setText,
    fontUrl,
    selectFontUrl,
    loadLocalFont,
    align,
    setAlign,
    materialType,
    setMaterialType,
    depth,
    setDepth,
    bevel,
    setBevel,
    tracking,
    setTracking,
    leading,
    setLeading,
    fg,
    setFg,
    bg,
    setBg,
    subdivide,
    setSubdivide,
    resU,
    resV,
    resW,
    resampleLattice,
    interp,
    setInterp,
    strength,
    setStrength,
    symX,
    setSymX,
    symY,
    setSymY,
    symZ,
    setSymZ,
    showLattice,
    setShowLattice,
    showGhost,
    setShowGhost,
    showFloor,
    setShowFloor,
  } = useStudio();

  return (
    <aside className="sidebar sidebar-left" aria-label="パラメータ設定">
      <section className="panel-section">
        <div className="section-header">
          <h2>Typography</h2>
        </div>
        <label className="field">
          <span className="field-label">Text</span>
          <textarea
            rows={2}
            spellCheck={false}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">Font</span>
          <select value={fontUrl} onChange={(e) => void selectFontUrl(e.target.value)}>
            <option value="./fonts/DejaVuSans-Bold.ttf">DejaVu Sans Bold</option>
            <option value="./fonts/DejaVuSerif-Bold.ttf">DejaVu Serif Bold</option>
            <option value="./fonts/DejaVuSansMono-Bold.ttf">DejaVu Mono Bold</option>
          </select>
        </label>
        <label className="upload-btn">
          <input
            type="file"
            accept=".ttf,.otf,.woff"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void loadLocalFont(file);
            }}
          />
          <span>Load Local Font (.ttf / .otf)</span>
        </label>
        <div className="field-row">
          <label className="field">
            <span className="field-label">Align</span>
            <select value={align} onChange={(e) => setAlign(e.target.value as TextAlign)}>
              <option value="left">Left</option>
              <option value="center">Center</option>
              <option value="right">Right</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">Material</span>
            <select
              value={materialType}
              onChange={(e) => setMaterialType(e.target.value as MaterialType)}
            >
              <option value="studio">Studio</option>
              <option value="clay">Clay</option>
              <option value="chrome">Chrome</option>
              <option value="normal">Normal</option>
              <option value="wire">Wireframe</option>
            </select>
          </label>
        </div>
        <div className="slider-field">
          <div className="slider-top">
            <span className="field-label">Extrude Depth</span>
            <span className="mono-val">{depth.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="0.08"
            max="1.6"
            step="0.02"
            value={depth}
            onChange={(e) => setDepth(parseFloat(e.target.value))}
          />
        </div>
        <div className="slider-field">
          <div className="slider-top">
            <span className="field-label">Bevel</span>
            <span className="mono-val">{bevel.toFixed(3)}</span>
          </div>
          <input
            type="range"
            min="0"
            max="0.1"
            step="0.005"
            value={bevel}
            onChange={(e) => setBevel(parseFloat(e.target.value))}
          />
        </div>
        <div className="slider-field">
          <div className="slider-top">
            <span className="field-label">Tracking</span>
            <span className="mono-val">{tracking.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="-0.08"
            max="0.3"
            step="0.01"
            value={tracking}
            onChange={(e) => setTracking(parseFloat(e.target.value))}
          />
        </div>
        <div className="slider-field">
          <div className="slider-top">
            <span className="field-label">Line Height</span>
            <span className="mono-val">{leading.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="0.75"
            max="1.7"
            step="0.02"
            value={leading}
            onChange={(e) => setLeading(parseFloat(e.target.value))}
          />
        </div>
        <div className="field-row color-row">
          <label className="color-field">
            <span className="field-label">Ink</span>
            <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} />
          </label>
          <label className="color-field">
            <span className="field-label">Stage</span>
            <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} />
          </label>
          <label className="toggle-chip" title="メッシュの細分化">
            <input
              type="checkbox"
              checked={subdivide}
              onChange={(e) => setSubdivide(e.target.checked)}
            />
            <span>Smooth Mesh</span>
          </label>
        </div>
      </section>

      <section className="panel-section">
        <div className="section-header">
          <h2>Lattice Modifier</h2>
          <span className="badge-mono">
            {resU} × {resV} × {resW}
          </span>
        </div>

        <div className="slider-field">
          <div className="slider-top">
            <span className="field-label">Resolution U (X)</span>
            <span className="mono-val">{resU}</span>
          </div>
          <input
            type="range"
            min="2"
            max="7"
            step="1"
            value={resU}
            onChange={(e) => resampleLattice(parseInt(e.target.value, 10), resV, resW, true)}
          />
        </div>
        <div className="slider-field">
          <div className="slider-top">
            <span className="field-label">Resolution V (Y)</span>
            <span className="mono-val">{resV}</span>
          </div>
          <input
            type="range"
            min="2"
            max="5"
            step="1"
            value={resV}
            onChange={(e) => resampleLattice(resU, parseInt(e.target.value, 10), resW, true)}
          />
        </div>
        <div className="slider-field">
          <div className="slider-top">
            <span className="field-label">Resolution W (Z)</span>
            <span className="mono-val">{resW}</span>
          </div>
          <input
            type="range"
            min="2"
            max="4"
            step="1"
            value={resW}
            onChange={(e) => resampleLattice(resU, resV, parseInt(e.target.value, 10), true)}
          />
        </div>

        <label className="field">
          <span className="field-label">Interpolation</span>
          <select value={interp} onChange={(e) => setInterp(e.target.value as InterpMode)}>
            <option value="catmull">Catmull-Rom (Interpolating)</option>
            <option value="bspline">B-Spline (Smooth)</option>
            <option value="linear">Linear (Angular)</option>
          </select>
        </label>

        <div className="slider-field">
          <div className="slider-top">
            <span className="field-label">Strength</span>
            <span className="mono-val">{strength.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="0"
            max="1.6"
            step="0.02"
            value={strength}
            onChange={(e) => setStrength(parseFloat(e.target.value))}
          />
        </div>

        <div className="field">
          <span className="field-label">Symmetry</span>
          <div className="toggle-group">
            <label className="toggle-chip">
              <input type="checkbox" checked={symX} onChange={(e) => setSymX(e.target.checked)} />
              <span>X</span>
            </label>
            <label className="toggle-chip">
              <input type="checkbox" checked={symY} onChange={(e) => setSymY(e.target.checked)} />
              <span>Y</span>
            </label>
            <label className="toggle-chip">
              <input type="checkbox" checked={symZ} onChange={(e) => setSymZ(e.target.checked)} />
              <span>Z</span>
            </label>
          </div>
        </div>
      </section>

      <section className="panel-section">
        <div className="section-header">
          <h2>Overlays</h2>
        </div>
        <div className="toggle-group wrap">
          <label className="toggle-chip">
            <input
              type="checkbox"
              checked={showLattice}
              onChange={(e) => setShowLattice(e.target.checked)}
            />
            <span>Lattice Cage</span>
          </label>
          <label className="toggle-chip">
            <input
              type="checkbox"
              checked={showGhost}
              onChange={(e) => setShowGhost(e.target.checked)}
            />
            <span>Rest Box</span>
          </label>
          <label className="toggle-chip">
            <input
              type="checkbox"
              checked={showFloor}
              onChange={(e) => setShowFloor(e.target.checked)}
            />
            <span>Floor Grid</span>
          </label>
        </div>
      </section>
    </aside>
  );
}
