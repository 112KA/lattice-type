import { type RouteConfig, index, route } from '@react-router/dev/routes';

export default [
  index('routes/studio.tsx'),
  route('presets', 'routes/presets.tsx'),
  route('snapshots', 'routes/snapshots.tsx'),
] satisfies RouteConfig;
