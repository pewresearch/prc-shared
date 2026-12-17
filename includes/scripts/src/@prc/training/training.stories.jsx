/**
 * WordPress Dependencies
 */
import { Button } from '@wordpress/components';
import { useEffect, useRef, useState } from '@wordpress/element';

/**
 * Internal Dependencies
 */
import { resetAttention } from './attention';
import { HelpTip } from './help-tip';
import { PausedPill } from './paused-pill';
import { resetSessionStores } from './session-store';
import { Spotlight } from './spotlight';
import { TrainingPopover } from './training-popover';
import { TrainingAnchor } from './training-anchor';
import { TrainingTour } from './training-tour';
import { usePopoverAnchor, useTargetBox } from './use-step-target';
import './style.scss';

const DEMO_MODULE = 'storybook/demo';

const DEMO_STEPS = [
	{
		title: 'Welcome',
		description:
			'A step without an anchor or a selector shows in the center of the page.',
	},
	{
		title: 'Name your chart',
		description:
			'This step points at a TrainingAnchor. Type a name. Next moves on without a click.',
		anchor: 'storybook/demo-name',
		side: 'right',
	},
	{
		title: 'Open the options',
		description: 'Click the button, or click Next to click it for you.',
		selector: '[data-demo="options"]',
		advanceOnClick: true,
	},
	{
		title: 'Save',
		description: 'This control is locked while the step shows.',
		selector: '[data-demo="save"]',
		disableActiveInteraction: true,
		side: 'top',
	},
];

function DemoPage() {
	const [clicks, setClicks] = useState(0);
	return (
		<div style={{ display: 'grid', gap: 24, maxWidth: 480, padding: 48 }}>
			<TrainingAnchor
				as="input"
				id="storybook/demo-name"
				placeholder="Chart name"
			/>
			<Button
				__next40pxDefaultSize
				data-demo="options"
				variant="secondary"
				onClick={() => setClicks(clicks + 1)}
			>
				Options (clicked {clicks} times)
			</Button>
			<Button __next40pxDefaultSize data-demo="save" variant="primary">
				Save
			</Button>
		</div>
	);
}

function Highlighted({ blockTarget, children }) {
	const ref = useRef(null);
	const [element, setElement] = useState(null);
	const box = useTargetBox(element);
	const anchor = usePopoverAnchor(element);
	useEffect(() => setElement(ref.current), []);
	return (
		<div style={{ padding: 120 }}>
			<Button __next40pxDefaultSize ref={ref} variant="secondary">
				Highlighted control
			</Button>
			<Spotlight box={box} blockTarget={blockTarget} />
			{children?.(anchor)}
		</div>
	);
}

export default {
	title: 'Training/Primitives',
	parameters: { layout: 'fullscreen' },
};

export const SpotlightOnly = {
	render: () => <Highlighted />,
};

export const SpotlightWithLockedTarget = {
	render: () => <Highlighted blockTarget />,
};

export const Popover = {
	render: () => (
		<Highlighted>
			{(anchor) =>
				anchor ? (
					<TrainingPopover
						anchor={anchor}
						title="Pick a chart type"
						description="Each type has its own settings. You can change the type later."
						position={2}
						total={7}
						onNext={() => {}}
						onBack={() => {}}
						onPause={() => {}}
						onSkip={() => {}}
					/>
				) : null
			}
		</Highlighted>
	),
};

export const CenteredPopover = {
	render: () => (
		<>
			<Spotlight box={null} />
			<TrainingPopover
				title="Build your first chart"
				description="This training takes about three minutes."
				position={1}
				total={7}
				onNext={() => {}}
				onSkip={() => {}}
			/>
		</>
	),
};

export const Paused = {
	render: () => (
		<PausedPill
			title="Build your first chart"
			onResume={() => {}}
			onDismiss={() => {}}
		/>
	),
};

export const Tip = {
	render: () => (
		<div style={{ padding: 48 }}>
			Data table
			<HelpTip
				title="Edit chart data"
				description="Paste rows from a spreadsheet, or type in a cell."
			/>
		</div>
	),
};

export const Tour = {
	render: () => {
		window.prcTrainingSessions = {
			[DEMO_MODULE]: {
				moduleId: DEMO_MODULE,
				title: 'Demo training',
				autoStart: true,
				progress: { status: 'not_started' },
			},
		};
		window.sessionStorage.removeItem(`prc-training-paused:${DEMO_MODULE}`);
		resetSessionStores();
		resetAttention();
		return (
			<>
				<DemoPage />
				<TrainingTour moduleId={DEMO_MODULE} steps={DEMO_STEPS} />
			</>
		);
	},
};

export const TourWithCustomStep = {
	render: () => {
		window.prcTrainingSessions = {
			[DEMO_MODULE]: {
				moduleId: DEMO_MODULE,
				title: 'Demo training',
				autoStart: true,
				progress: { status: 'not_started' },
			},
		};
		window.sessionStorage.removeItem(`prc-training-paused:${DEMO_MODULE}`);
		resetSessionStores();
		resetAttention();
		return (
			<>
				<DemoPage />
				<TrainingTour
					moduleId={DEMO_MODULE}
					steps={DEMO_STEPS}
					renderStep={({
						step,
						anchor,
						position,
						total,
						next,
						skip,
					}) =>
						position === 1 ? (
							<TrainingPopover
								anchor={anchor}
								title={step.title}
								position={position}
								total={total}
								nextLabel="Start"
								onNext={next}
								onSkip={skip}
							>
								<p>
									A plugin can replace the card for any step
									and keep the rest.
								</p>
							</TrainingPopover>
						) : undefined
					}
				/>
			</>
		);
	},
};
