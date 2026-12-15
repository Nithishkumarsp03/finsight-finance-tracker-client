import Link from 'next/link';

export const metadata = {
  title: 'Page Not Found',
  description: 'The requested page does not exist in FinSight.',
};

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="glass-modal p-8 max-w-md w-full text-center space-y-4">
        <p className="text-xs text-zinc-500">404 · Not Found</p>
        <h1 className="text-2xl font-bold text-white">Page Not Found</h1>
        <p className="text-sm text-zinc-400">
          The page you are looking for does not exist in your FinSight workspace.
        </p>
        <Link href="/dashboard" className="inline-block px-5 py-2.5 text-xs btn-primary">
          Back to Overview
        </Link>
      </div>
    </div>
  );
}
