import './globals.css';
import { AuthProvider } from '@/context/AuthContext';

export const metadata = {
  title: {
    default: 'FinSight — Personal Finance & Portfolio Tracker',
    template: '%s | FinSight',
  },
  description:
    'Track cash, bank accounts, credit and debit cards, loans, spending plans, and investments with automated Email and SMS sync.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
