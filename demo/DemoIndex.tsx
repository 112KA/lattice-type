import { Link } from 'react-router';

export interface DemoMeta {
  path: string;
  code: string;
  title: string;
  concept: string;
  desc: string;
}

export const DEMOS: DemoMeta[] = [
  {
    path: '/demo/elastic-hero',
    code: 'A',
    title: 'Elastic Hero',
    concept: '第一印象・触り心地',
    desc: 'カーソル / タッチに近い制御点が吸い寄せられ、離すとバネ減衰で戻る弾性ヒーロー。',
  },
  {
    path: '/demo/scroll-morph',
    code: 'B',
    title: 'Scroll Morph',
    concept: 'ストーリー展開',
    desc: 'スクロール進捗に合わせて Flat → Bend Z → Twist → Wave → Arch を連続補間。',
  },
  {
    path: '/demo/xray-edit',
    code: 'C',
    title: 'X-Ray / Edit',
    concept: 'クラフト感・技術訴求',
    desc: '普段はクリーンな Preview。ホバーまたはトグルでオレンジ色ケージと Wireframe / Clay が出現。',
  },
  {
    path: '/demo/route-warp',
    code: 'D',
    title: 'Route Warp',
    concept: 'サイト全体の一貫性',
    desc: 'ページ切替（Home / Works / About）時に Shear & Taper で奥へ歪みながら文字がバトンタッチ。',
  },
  {
    path: '/demo/mini-lab',
    code: 'E',
    title: 'Mini Lab',
    concept: '余韻・シェア',
    desc: '訪問者がテキスト・プリセット・強度を触って PNG 保存できるフッター埋め込み型ミニエディタ。',
  },
];

export default function DemoIndex() {
  return (
    <main className="subpage">
      <div className="subpage-header">
        <div>
          <h2>Portfolio Prototypes</h2>
          <p className="subpage-desc">
            Lattice Type Lab 3D をポートフォリオ演出に応用する 5 案のプロトタイプ一覧（
            <code>demo/</code>）。
          </p>
        </div>
        <Link to="/" className="ghost-btn" style={{ textDecoration: 'none' }}>
          ← Studio
        </Link>
      </div>

      <div className="card-grid">
        {DEMOS.map((demo) => (
          <Link
            key={demo.path}
            to={demo.path}
            className="gallery-card"
            style={{ textDecoration: 'none' }}
          >
            <div className="gallery-card-top">
              <span className="gallery-card-title">{demo.title}</span>
              <span className="badge-mono">Case {demo.code}</span>
            </div>
            <p className="demo-concept">{demo.concept}</p>
            <p className="gallery-card-desc">{demo.desc}</p>
            <span className="gallery-card-cta">Open Prototype →</span>
          </Link>
        ))}
      </div>
    </main>
  );
}
