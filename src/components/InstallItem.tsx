import type { ReactElement } from 'react';
import { useInstall } from '../app/install';
import { Item } from './ui/Group';

/** A row for More → App. Nothing shows once the app is installed, or where the browser can't install it. */
export function InstallItem(): ReactElement | null {
  const { way, install } = useInstall();
  if (!way) return null;
  return (
    <Item
      label="Add to home screen"
      detail={way === 'apple' ? 'In Safari, tap Share, then “Add to Home Screen”. This stops the phone clearing your entries.' : 'It opens like an app and keeps your entries safer.'}
      tone={way === 'button' ? 'accent' : 'default'}
      onClick={way === 'button' ? () => void install() : undefined}
    />
  );
}
