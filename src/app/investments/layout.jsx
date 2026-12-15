import { buildPageMetadata } from '@/utils/routeMetadata';

export const metadata = buildPageMetadata('investments');

export default function RouteLayout({ children }) {
  return children;
}
