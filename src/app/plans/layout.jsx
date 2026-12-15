import { buildPageMetadata } from '@/utils/routeMetadata';

export const metadata = buildPageMetadata('plans');

export default function RouteLayout({ children }) {
  return children;
}
