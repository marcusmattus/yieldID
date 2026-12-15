import * as Notifications from 'expo-notifications';
import { fmtBp } from '@shared/rates';
import type { RankedVenue, DataSource } from '@shared/rates';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function enableAlerts(): Promise<boolean> {
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return asked.granted;
}

const DAY = 24 * 60 * 60_000;

/**
 * Local alert when a venue beats the current one by the rule's edge, net of
 * move cost. Only live reads alert: sample data never pings anyone.
 * Returns the time it alerted, or null.
 */
export async function maybeAlert(best: RankedVenue | null, status: DataSource, lastAlertAt: number): Promise<number | null> {
  if (!best || status !== 'live' || Date.now() - lastAlertAt < DAY) return null;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${best.name} beats your venue by ${fmtBp(best.edgeBp)}`,
      body: `Net of move cost over your horizon. Open YieldID to review the ten checks and sign it yourself.`,
      data: { venue: best.id },
    },
    trigger: null,
  });
  return Date.now();
}
