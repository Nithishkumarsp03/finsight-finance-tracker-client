import { buildPageMetadata } from '@/utils/routeMetadata';

export const metadata = buildPageMetadata('watchtower');

export default function RouteLayout({ children }) {
  return children;
}
