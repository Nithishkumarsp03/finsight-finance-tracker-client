import { buildPageMetadata } from '@/utils/routeMetadata';

export const metadata = buildPageMetadata('dashboard');

export default function RouteLayout({ children }) {
  return children;
}
