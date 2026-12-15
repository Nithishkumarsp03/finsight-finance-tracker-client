import { buildPageMetadata } from '@/utils/routeMetadata';

export const metadata = buildPageMetadata('register');

export default function RouteLayout({ children }) {
  return children;
}
