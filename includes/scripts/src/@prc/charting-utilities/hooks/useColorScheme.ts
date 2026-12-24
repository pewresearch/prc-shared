import { useSyncExternalStore } from 'react';
import {
	getColorScheme,
	subscribeToColorScheme,
	type ColorScheme,
} from '../utilities/colorScheme';

const subscribe = (onChange: () => void) => subscribeToColorScheme(onChange);
const getSnapshot = () => getColorScheme();
const getServerSnapshot = (): ColorScheme => 'light';

/**
 * The page's effective color scheme, following both the OS and the
 * dark-mode-toggle block.
 */
export function useColorScheme(): ColorScheme {
	return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
