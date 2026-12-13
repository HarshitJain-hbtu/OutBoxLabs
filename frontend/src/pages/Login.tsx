import { getGoogleLoginUrl } from '../api/auth';
import { Button } from '../components/ui/Button';

export function Login() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF8F4] p-6">
      <div className="w-full max-w-sm rounded-[10px] border border-[#E6E1D8] bg-white p-8 text-center">
        <h1 className="font-serif-display text-3xl font-semibold text-[#1F1D1A]">Outbox</h1>
        <p className="mt-2 text-sm text-[#6B665E]">
          Calm, reliable email scheduling with rate-limit protection.
        </p>
        <p className="mt-1 text-xs text-[#9A948A]">Built by Harshit</p>
        <div className="mt-6">
          <a href={getGoogleLoginUrl()} className="block">
            <Button className="w-full" type="button">
              Continue with Google
            </Button>
          </a>
        </div>
      </div>
    </main>
  );
}
