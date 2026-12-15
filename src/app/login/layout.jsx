import { buildPageMetadata } from '@/utils/routeMetadata';

export const metadata = buildPageMetadata('login');

export default function RouteLayout({ children }) {
  return children;
}
