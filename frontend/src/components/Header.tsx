import { User } from '../api/types';
import { Avatar } from './ui/Avatar';
import { Button } from './ui/Button';

interface HeaderProps {
  user: User;
  onLogout: () => void;
}

export function Header({ user, onLogout }: HeaderProps) {
  return (
    <header className="border-b border-[#E6E1D8] bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
        <div className="flex items-center gap-3">
          <span className="font-serif-display text-xl font-semibold tracking-tight text-[#1F1D1A]">
            Outbox
          </span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <Avatar src={user.avatar} name={user.name} />
            <div className="hidden text-left sm:block">
              <p className="text-sm font-medium leading-tight text-[#1F1D1A]">{user.name}</p>
              <p className="text-xs text-[#6B665E]">{user.email}</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" onClick={onLogout}>
            Logout
          </Button>
        </div>
      </div>
    </header>
  );
}
