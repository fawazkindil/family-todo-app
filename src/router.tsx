import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  Link,
} from '@tanstack/react-router';
import { ListChecks } from 'lucide-react';
import { HomePage } from './pages/HomePage';
import { RoomPage } from './pages/RoomPage';

const rootRoute = createRootRoute({
  component: () => (
    <div className="app-shell">
      <header className="site-header">
        <div className="site-header-inner">
          <Link className="brand" to="/" aria-label="Family Todo home">
            <span className="brand-mark"><ListChecks size={20} strokeWidth={2.2}/></span>
            <span>family<span className="brand-accent">todo</span><span className="brand-dot">.</span></span>
          </Link>
          <span className="header-note">A little more together <span aria-hidden="true">✳</span></span>
        </div>
      </header>
      <Outlet/>
      <footer className="site-footer">
        <span>Made for the little things, together.</span>
        <span>FAMILY TODO <span aria-hidden="true">✳</span></span>
      </footer>
    </div>
  ),
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomePage,
});

const roomRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/room/$roomId',
  component: function RoomRoute() {
    const { roomId } = roomRoute.useParams();
    return <RoomPage key={roomId} roomId={roomId}/>;
  },
});

const routeTree = rootRoute.addChildren([indexRoute, roomRoute]);
export const router = createRouter({ routeTree });