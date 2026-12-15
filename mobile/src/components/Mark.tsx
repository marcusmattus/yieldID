import Svg, { Circle, Path } from 'react-native-svg';
import { color } from '@/lib/theme';

/** The YieldID mark (public/brand/yieldid-mark-dark.svg). */
export function Mark({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityLabel="YieldID">
      <Path d="M9 7 L24 24 L39 7" fill="none" stroke={color.ember} strokeWidth={6} />
      <Path d="M24 24 V43" fill="none" stroke={color.ink} strokeWidth={6} />
      <Circle cx={24} cy={24} r={5.5} fill={color.bg} stroke={color.ember} strokeWidth={3} />
    </Svg>
  );
}
