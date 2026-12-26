# Lattice Type Lab 3D

React Router (**Framework mode / SPA**) + React Three Fiber (R3F) + TypeScript で構築した、Blender の **Lattice Modifier** に着想を得た立体タイポグラフィ変形スタジオです。

- 公開URL: https://112ka.github.io/lattice-type/

## 主な機能

- **3D Lattice 補間エンジン** (`app/lattice3d.ts`)
  - `U × V × W`（初期値 `4 × 3 × 2`）の3次元制御点グリッド
  - `Catmull-Rom` / `B-Spline` / `Linear` のテンソル積補間
  - 解像度変更時の自動リサンプリング（現在の変形形状を保持）
  - `Strength` (0.00〜1.60) ブレンド、`Mirror X / Y / Z` 対称編集
- **R3F 3D ビューポート** (`app/components/Viewport3D.tsx`)
  - `Canvas` + `OrbitControls` + `TransformControls`（`@react-three/drei`）
  - `opentype.js` + `THREE.ExtrudeGeometry` による押し出し・ベベル付き立体文字
  - ローカルフォント（`.ttf` / `.otf` / `.woff`）読み込み対応
  - 長辺細分化 (`app/subdivide.ts`) により、大きな曲げ・ねじりでも滑らかに変形
  - マテリアル切替: `Studio` / `Clay` / `Chrome` / `Normal` / `Wireframe`
- **ルーティング (`react-router` Framework mode / `ssr: false`)**
  - `/lattice-type/` — **Studio** (`app/routes/studio.tsx`)
  - `/lattice-type/presets` — **Presets** (`app/routes/presets.tsx`)
  - `/lattice-type/snapshots` — **Snapshots** (`app/routes/snapshots.tsx`)

## 起動・チェック・ビルド (Vite+)

```bash
cd lattice-type
pnpm install
pnpm dev              # React Router 開発サーバー
pnpm exec vp check    # Oxfmt + Oxlint 一括チェック
pnpm exec vp lint     # Oxlint
pnpm exec vp fmt      # Oxfmt
pnpm typecheck        # react-router typegen && tsc --noEmit
pnpm build            # 型チェック + 本番 SPA ビルド
```

## ファイル構成

```text
lattice-type/
├── package.json
├── pnpm-lock.yaml
├── react-router.config.ts
├── tsconfig.json
├── vite.config.ts
├── public/fonts/
└── app/
    ├── root.tsx                # Layout / StudioProvider / ErrorBoundary
    ├── routes.ts               # ルート定義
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
    └── routes/
        ├── studio.tsx          # index
        ├── presets.tsx         # /presets
        └── snapshots.tsx       # /snapshots
```
