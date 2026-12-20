import { Link } from 'react-router-dom';
import { APP_NAME } from '../config/app';

export function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2 font-extrabold tracking-tight text-white">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-600 to-sky2-500">
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 23V9l14 14V9" />
        </svg>
      </span>
      {APP_NAME}
    </Link>
  );
}
