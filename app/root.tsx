import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  isRouteErrorResponse,
} from 'react-router';
import type { ReactNode } from 'react';
import type { Route } from './+types/root';
import { StudioProvider } from './context/StudioContext.tsx';
import { TopBar } from './components/TopBar.tsx';
import './style.css';

const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%231b1c1f'/%3E%3Cpath d='M8 10L24 7L22 24L9 22Z' fill='none' stroke='%23f08030' stroke-width='2.5'/%3E%3Ccircle cx='8' cy='10' r='2.5' fill='%23f08030'/%3E%3Ccircle cx='24' cy='7' r='2.5' fill='%23f08030'/%3E%3Ccircle cx='22' cy='24' r='2.5' fill='%23f08030'/%3E%3Ccircle cx='9' cy='22' r='2.5' fill='%23f08030'/%3E%3C/svg%3E";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="ja">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Lattice Type Lab 3D — R3F Typography Deformation Studio</title>
        <meta
          name="description"
          content="React Router (Framework mode) + React Three Fiber による 3D Lattice タイポグラフィ変形スタジオ。"
        />
        <link rel="icon" type="image/svg+xml" href={FAVICON} />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return (
    <StudioProvider>
      <div className="app-shell">
        <TopBar />
        <Outlet />
      </div>
    </StudioProvider>
  );
}

export function HydrateFallback() {
  return (
    <div className="loading-overlay">
      Loading Lattice Type Lab 3D…
    </div>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = 'Error';
  let details = '予期しないエラーが発生しました。';

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? '404' : String(error.status);
    details =
      error.status === 404
        ? 'ページが見つかりませんでした。'
        : error.statusText || details;
  } else if (error instanceof Error) {
    details = error.message;
  }

  return (
    <main className="subpage">
      <div className="empty-panel">
        <h2>{message}</h2>
        <p>{details}</p>
      </div>
    </main>
  );
}
