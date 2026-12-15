import { buildPageMetadata } from '@/utils/routeMetadata';

export const metadata = buildPageMetadata('imports');

export default function RouteLayout({ children }) {
  return children;
}
