import { type RouteConfig, index, route } from '@react-router/dev/routes';

export default [
  index('routes/studio.tsx'),
  route('presets', 'routes/presets.tsx'),
  route('snapshots', 'routes/snapshots.tsx'),
  route('demo', '../demo/DemoIndex.tsx'),
  route('demo/elastic-hero', '../demo/ElasticHero.tsx'),
  route('demo/scroll-morph', '../demo/ScrollMorph.tsx'),
  route('demo/xray-edit', '../demo/XRayEdit.tsx'),
  route('demo/route-warp', '../demo/RouteWarp.tsx'),
  route('demo/mini-lab', '../demo/MiniLab.tsx'),
] satisfies RouteConfig;
