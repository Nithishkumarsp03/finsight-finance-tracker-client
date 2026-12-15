import { buildPageMetadata } from '@/utils/routeMetadata';

export const metadata = buildPageMetadata('expenses');

export default function RouteLayout({ children }) {
  return children;
}
