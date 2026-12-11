import RadarApp from '@/components/RadarApp';

// Read the env var at request time so the demo badge matches the deployment.
export const dynamic = 'force-dynamic';

export default function Page() {
  return <RadarApp demo={!process.env.COINGECKO_API_KEY?.trim()} />;
}
