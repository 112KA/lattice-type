# Lattice Type Lab 3D

Three.js と Blender の **Lattice Modifier** に着想を得た、立体タイポグラフィ変形・表現検討のためのスタジオツールです。

## 主な機能

- **3D Lattice 補間エンジン** (`src/lattice3d.js`)
  - `U × V × W`（初期値 `4 × 3 × 2`）の3次元制御点グリッド
  - `B-Spline` / `Catmull-Rom` / `Linear` のテンソル積補間
  - 解像度変更時の自動リサンプリング（現在の変形形状を保持）
  - `Strength` (0.00〜1.60) ブレンド、`Mirror X / Y / Z` 対称編集
  - プリセット: `Twist` / `Wave` / `Bend Z` / `Arch` / `Bulge` / `Taper` / `Shear` / `Jitter` / `Flat`
- **3D テキスト生成 & 自動細分化** (`src/textGeometry.js`, `src/subdivide.js`)
  - `opentype.js` + `THREE.ExtrudeGeometry` による押し出し・ベベル付き立体文字
  - ローカルフォント（`.ttf` / `.otf` / `.woff`）読み込み対応
  - 長辺細分化 (`subdivideLongEdges`) により、Twist や Bend でも面が破綻せず滑らかに変形
- **3D ビューポート & 編集** (`src/main.js`)
  - `OrbitControls` でカメラ自由回転、`TransformControls` の3軸ギズモで制御点移動
  - マテリアル切替: `Studio` / `Clay` / `Chrome` / `Normal` / `Wireframe`
  - スナップショット保存（カメラ視点・変形案ごと復元可能）、PNG / JSON 書き出し

## 起動方法

```bash
cd lattice-type
npm install
npm run dev
```

ビルド確認:

```bash
npm run build
```

## ファイル構成

```text
lattice-type/
├── index.html
├── package.json
├── public/fonts/           # 同梱 DejaVu フォント (Bold Sans/Serif/Mono)
└── src/
    ├── style.css           # スタジオUIスタイル
    ├── lattice3d.js        # 3D Lattice 補間・リサンプリング・プリセット
    ├── subdivide.js        # 滑らかな変形のための長辺細分化
    ├── textGeometry.js     # opentype.js → Three.js ExtrudeGeometry 変換
    └── main.js             # Three.js シーン・ギズモ・UI・スナップショット
```
