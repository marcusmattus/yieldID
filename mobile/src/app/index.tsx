import { Redirect } from 'expo-router';
import { useSession } from '@/lib/session';

export default function Index() {
  const { link } = useSession();
  return <Redirect href={link ? '/(tabs)' : '/welcome'} />;
}
