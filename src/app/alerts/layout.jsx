import { buildPageMetadata } from '@/utils/routeMetadata';

export const metadata = buildPageMetadata('alerts');

export default function RouteLayout({ children }) {
  return children;
}
