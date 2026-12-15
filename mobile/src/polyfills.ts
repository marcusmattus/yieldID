// Must load before any crypto: tweetnacl reads crypto.getRandomValues, bs58 and nacl helpers use Buffer.
import 'react-native-get-random-values';
import { Buffer } from 'buffer';

const g = globalThis as unknown as { Buffer?: typeof Buffer };
if (!g.Buffer) g.Buffer = Buffer;
