import { buildPageMetadata } from '@/utils/routeMetadata';

export const metadata = buildPageMetadata('settings');

export default function RouteLayout({ children }) {
  return children;
}
