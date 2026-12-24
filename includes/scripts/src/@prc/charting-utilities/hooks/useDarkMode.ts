// create a useEffect hook that listens for changes to the media query
// and updates the value of the dark mode state
//
// https://usehooks.com/useDarkMode/
import { useEffect } from 'react';
import useLocalStorage from './useLocalStorage';
import { useColorScheme } from './useColorScheme';

function useDarkMode() {
	// Use our useLocalStorage hook to persist state through a page refresh.
	// Read the recipe for this hook to learn more: usehooks.com/useLocalStorage
	const [, setEnabledState] = useLocalStorage<boolean>(
		'dark-mode-enabled',
		false
	);
	// The site dark-mode toggle wins over the OS preference.
	const enabled = usePrefersDarkMode();
	// Fire off effect that add/removes dark mode class
	useEffect(
		() => {
			const className = 'dark-mode';
			const element = window.document.body;
			if (enabled) {
				element.classList.add(className);
			} else {
				element.classList.remove(className);
			}
		},
		[enabled] // Only re-call effect when value changes
	);
	// Return enabled state and setter
	return [enabled, setEnabledState];
}

function usePrefersDarkMode() {
	return useColorScheme() === 'dark';
}

export default useDarkMode;
export { useDarkMode };
