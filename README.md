# Lattice Type Lab 3D

React + React Router + React Three Fiber (R3F) と Blender の **Lattice Modifier** に着想を得た、立体タイポグラフィ変形・表現検討のためのスタジオツールです。

- 公開URL: https://112ka.github.io/lattice-type/

## 主な機能

- **3D Lattice 補間エンジン** (`src/lattice3d.ts`)
  - `U × V × W`（初期値 `4 × 3 × 2`）の3次元制御点グリッド
  - `Catmull-Rom` / `B-Spline` / `Linear` のテンソル積補間
  - 解像度変更時の自動リサンプリング（現在の変形形状を保持）
  - `Strength` (0.00〜1.60) ブレンド、`Mirror X / Y / Z` 対称編集
- **R3F 3D ビューポート** (`src/components/Viewport3D.tsx`)
  - `Canvas` + `OrbitControls` + `TransformControls`（`@react-three/drei`）
  - `opentype.js` + `THREE.ExtrudeGeometry` による押し出し・ベベル付き立体文字
  - ローカルフォント（`.ttf` / `.otf` / `.woff`）読み込み対応
  - 長辺細分化 (`src/subdivide.ts`) により、大きな曲げ・ねじりでも滑らかに変形
  - マテリアル切替: `Studio` / `Clay` / `Chrome` / `Normal` / `Wireframe`
- **ルーティング (`react-router` / `HashRouter`)**
  - `/` — **Studio**: 3D 編集ワークスペース
  - `/presets` — **Presets**: 3D 変形プリセット一覧・ワンクリック適用
  - `/snapshots` — **Snapshots**: 保存したカメラ視点・変形案の比較・復元・JSON書き出し

## 起動方法

```bash
cd lattice-type
pnpm install
pnpm dev
```

型チェック・ビルド確認:

```bash
pnpm typecheck
pnpm build
```

## ファイル構成

```text
lattice-type/
├── index.html
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
├── vite.config.ts
├── public/fonts/
└── src/
    ├── main.tsx                # React エントリポイント
    ├── App.tsx                 # HashRouter + Routes
    ├── style.css               # スタジオUIスタイル
    ├── lattice3d.ts            # 3D Lattice 補間・リサンプリング・プリセット
    ├── subdivide.ts            # 滑らかな変形のための長辺細分化
    ├── textGeometry.ts         # opentype.js → ExtrudeGeometry 変換
    ├── context/
    │   └── StudioContext.tsx   # アプリ状態・Undo/Redo・スナップショット
    ├── components/
    │   ├── TopBar.tsx          # ヘッダー・ルートナビ
    │   ├── LeftPanel.tsx       # パラメータパネル
    │   └── Viewport3D.tsx      # R3F 3Dビューポート
    └── pages/
        ├── StudioPage.tsx      # /
        ├── PresetsPage.tsx     # /presets
        └── SnapshotsPage.tsx   # /snapshots
```
