import { AppRouter } from '@/features/router';

/** One route serves every address (see features/router.tsx), so navigating never waits on the server. */
export default function Page() { return <AppRouter />; }
