import { getSession } from '@/lib/server/session';
import { SendView } from './SendView';

export default async function SendPage() {
  const session = await getSession();
  return <SendView address={session!.address} />;
}
