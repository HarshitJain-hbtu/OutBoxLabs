import { useSearchParams } from 'react-router-dom';
import { getGoogleLoginUrl } from '../api/auth';
import { Button } from '../components/ui/Button';

const ERROR_MESSAGES: Record<string, string> = {
  oauth_missing_params: 'Google sign-in did not return the required authorization details.',
  access_denied: 'Google sign-in was cancelled.',
};

export function Login() {
  const [searchParams] = useSearchParams();
  const rawError = searchParams.get('error');
  const errorMessage = rawError ? ERROR_MESSAGES[rawError] ?? rawError : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF8F4] p-6">
      <div className="w-full max-w-sm rounded-[10px] border border-[#E6E1D8] bg-white p-8 text-center">
        <h1 className="font-serif-display text-3xl font-semibold text-[#1F1D1A]">Outbox</h1>
        <p className="mt-2 text-sm text-[#6B665E]">
          Calm, reliable email scheduling with rate-limit protection.
        </p>
        <p className="mt-1 text-xs text-[#9A948A]">Built by Harshit</p>
        {errorMessage && (
          <p className="mt-4 rounded-[8px] border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {errorMessage}
          </p>
        )}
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
