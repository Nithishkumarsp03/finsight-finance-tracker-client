import { buildPageMetadata } from '@/utils/routeMetadata';

export const metadata = buildPageMetadata('accounts');

export default function RouteLayout({ children }) {
  return children;
}
