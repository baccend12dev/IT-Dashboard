import { createRootRoute, createRoute, createRouter, Navigate, Outlet } from '@tanstack/react-router';
import { LoginView } from './views/LoginView';
import { DashboardLayout } from './views/DashboardLayout';
import { SystemsOverview } from './views/SystemsOverview';
import { ServersOverview } from './views/ServersOverview';
import { SystemDetail } from './views/SystemDetail';
import { ServerDetail } from './views/ServerDetail';
import { AllDocumentations } from './views/AllDocumentations';
import { AllNotes } from './views/AllNotes';
import { PendingRequests } from './views/PendingRequests';
import { UsersManagement } from './views/UsersManagement';

// 1. Root route
const rootRoute = createRootRoute({
  component: () => <Outlet />,
});

// 2. Index redirect route
const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: () => <Navigate to="/dashboard" replace />,
});

// 3. Login route
const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginView,
});

// 4. Dashboard layout route (Secured shell)
const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard',
  component: DashboardLayout,
});

// 5. Dashboard index route (Lists IT systems / websites)
const dashboardIndexRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/',
  component: SystemsOverview,
});

// 6. Servers route (Lists host nodes)
const serversRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/servers',
  component: ServersOverview,
});

const serverDetailRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/servers/$serverId',
  component: ServerDetail,
});

const documentDetailRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/documentations/$docId',
  component: () => {
    const { docId } = documentDetailRoute.useParams();
    return <AllDocumentations key={docId} initialDocId={Number(docId)} />;
  },
});

// 7. System detail route
const systemDetailRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/systems/$systemId',
  component: SystemDetail,
});

// 8. All documentations explorer
const allDocumentationsRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/documentations',
  component: AllDocumentations,
});

// 9. Global add doc route
const createDocumentationRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/documentations/new',
  component: () => <AllDocumentations startCreating />,
});

// 10. All notes explorer (System + Standalone/General notes)
const allNotesRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/notes',
  component: AllNotes,
});

// 11. Pending feature requests route
const pendingRequestsRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/pending-requests',
  component: PendingRequests,
});

// 12. Users management route (Admin only)
const usersRoute = createRoute({
  getParentRoute: () => dashboardRoute,
  path: '/users',
  component: UsersManagement,
});

// Build route tree
const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  dashboardRoute.addChildren([
    dashboardIndexRoute,
    serversRoute,
    serverDetailRoute,
    documentDetailRoute,
    systemDetailRoute,
    allDocumentationsRoute,
    createDocumentationRoute,
    allNotesRoute,
    pendingRequestsRoute,
    usersRoute,
  ]),
]);

export const router = createRouter({
  routeTree,
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
