import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { color } from '@/lib/theme';

/**
 * Phantom redirects to yieldid://phantom/<action>. The wallet module reads the
 * URL through its Linking listener; this route only returns to where the person was.
 */
export default function PhantomReturn() {
  useEffect(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);
  return <View style={{ flex: 1, backgroundColor: color.bg }} />;
}
