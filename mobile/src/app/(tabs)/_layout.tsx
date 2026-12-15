import { Redirect, Tabs } from 'expo-router';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useSession } from '@/lib/session';
import { color } from '@/lib/theme';

function Icon({ name, c }: { name: 'home' | 'earn' | 'add' | 'activity' | 'more'; c: string }) {
  const p = { stroke: c, strokeWidth: 2, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      {name === 'home' && <Path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" {...p} />}
      {name === 'earn' && <Path d="M4 19V9m6 10V5m6 14v-7m4 7H2" {...p} />}
      {name === 'add' && (
        <>
          <Circle cx={12} cy={12} r={9} {...p} />
          <Path d="M12 8v8M8 12h8" {...p} />
        </>
      )}
      {name === 'activity' && <Path d="M3 12h4l3-8 4 16 3-8h4" {...p} />}
      {name === 'more' && <Rect x={4} y={4} width={16} height={16} rx={4} {...p} />}
    </Svg>
  );
}

export default function TabsLayout() {
  const { link } = useSession();
  if (!link) return <Redirect href="/welcome" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: color.sunken, borderTopColor: color.border },
        tabBarActiveTintColor: color.ember,
        tabBarInactiveTintColor: color.muted,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color: c }) => <Icon name="home" c={String(c)} /> }} />
      <Tabs.Screen name="earn" options={{ title: 'Earn', tabBarIcon: ({ color: c }) => <Icon name="earn" c={String(c)} /> }} />
      <Tabs.Screen name="add" options={{ title: 'Add crypto', tabBarIcon: ({ color: c }) => <Icon name="add" c={String(c)} /> }} />
      <Tabs.Screen name="activity" options={{ title: 'Activity', tabBarIcon: ({ color: c }) => <Icon name="activity" c={String(c)} /> }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: ({ color: c }) => <Icon name="more" c={String(c)} /> }} />
    </Tabs>
  );
}
