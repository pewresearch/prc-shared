<?php
/**
 * Training session payload for a plugin's training script.
 *
 * @package PRC\Primitives\Training
 */

declare(strict_types=1);

namespace PRC\Primitives\Training;

/**
 * A session tells the `@prc/training` script what it needs to run one module on
 * this page: stored progress, where to save it, and resolved media. The script
 * reads it with `useTrainingSession( moduleId )`.
 *
 * The plugin that owns the progress store builds the session. For registered
 * training modules that is prc-wp-admin-training.
 */
class Session {
	public const SCRIPT_HANDLE = 'prc-training';
	public const JS_GLOBAL     = 'prcTrainingSessions';

	public const STATUS_NOT_STARTED = 'not_started';
	public const STATUS_IN_PROGRESS = 'in_progress';
	public const STATUS_COMPLETE    = 'complete';
	public const STATUS_DISMISSED   = 'dismissed';

	/**
	 * Print a session before a script and load the `@prc/training` styles.
	 *
	 * @param string               $handle Registered script handle of the plugin's training script.
	 * @param array<string, mixed> $args   See payload().
	 * @return bool False when the module id is empty or the script is not registered.
	 */
	public static function attach( string $handle, array $args ): bool {
		$payload = self::payload( $args );
		if ( null === $payload || ! wp_script_is( $handle, 'registered' ) ) {
			return false;
		}

		$json = wp_json_encode( $payload, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES );
		if ( false === $json ) {
			return false;
		}

		wp_add_inline_script(
			$handle,
			sprintf(
				'window.%1$s = window.%1$s || {}; window.%1$s[%2$s] = %3$s;',
				self::JS_GLOBAL,
				wp_json_encode( $payload['moduleId'] ),
				$json
			),
			'before'
		);

		if ( wp_style_is( self::SCRIPT_HANDLE, 'registered' ) ) {
			wp_enqueue_style( self::SCRIPT_HANDLE );
		}
		wp_enqueue_style( 'wp-components' );

		return true;
	}

	/**
	 * Build the session payload.
	 *
	 * @param array<string, mixed> $args {
	 *     Session arguments.
	 *
	 *     @type string $module_id    Module id. Required.
	 *     @type string $title        Module title.
	 *     @type int    $version      Module version. Default 1.
	 *     @type bool   $auto_start   True for a first-visit module that runs on page load.
	 *     @type bool   $active       True when this page is the module's sandbox.
	 *     @type bool   $resume_only  True on a reload of the sandbox: a skipped module stays skipped.
	 *     @type array  $progress     Stored progress: `status` and `step`.
	 *     @type string $progress_url REST URL that saves `{ moduleId, status, step }`.
	 *     @type string $complete_url REST URL that marks the module complete.
	 *     @type array  $media        Media entries keyed by name. See Media::resolve_map().
	 *     @type array  $data         Extra data for the plugin's script.
	 * }
	 * @return array<string, mixed>|null Null when the module id is empty.
	 */
	public static function payload( array $args ): ?array {
		$module_id = sanitize_module_id( $args['module_id'] ?? '' );
		if ( '' === $module_id ) {
			return null;
		}

		$media = isset( $args['media'] ) && is_array( $args['media'] ) ? Media::resolve_map( $args['media'] ) : array();
		$data  = isset( $args['data'] ) && is_array( $args['data'] ) ? $args['data'] : array();

		return array(
			'moduleId'    => $module_id,
			'title'       => (string) ( $args['title'] ?? '' ),
			'version'     => max( 1, (int) ( $args['version'] ?? 1 ) ),
			'screen'      => Screen::current(),
			'autoStart'   => ! empty( $args['auto_start'] ),
			'active'      => ! empty( $args['active'] ),
			'resumeOnly'  => ! empty( $args['resume_only'] ),
			'progress'    => self::normalize_progress( $args['progress'] ?? null ),
			'progressUrl' => esc_url_raw( (string) ( $args['progress_url'] ?? '' ) ),
			'completeUrl' => esc_url_raw( (string) ( $args['complete_url'] ?? '' ) ),
			'nonce'       => wp_create_nonce( 'wp_rest' ),
			// Objects, so an empty list is `{}` in JSON.
			'media'       => (object) $media,
			'data'        => (object) $data,
		);
	}

	/**
	 * Allowed progress statuses.
	 *
	 * @return string[]
	 */
	public static function statuses(): array {
		return array(
			self::STATUS_NOT_STARTED,
			self::STATUS_IN_PROGRESS,
			self::STATUS_COMPLETE,
			self::STATUS_DISMISSED,
		);
	}

	/**
	 * Progress as the script reads it: a known status and a step index.
	 *
	 * @param mixed $progress Stored progress.
	 * @return array{status: string, step: int}
	 */
	public static function normalize_progress( $progress ): array {
		$status = is_array( $progress ) ? (string) ( $progress['status'] ?? '' ) : '';
		if ( ! in_array( $status, self::statuses(), true ) ) {
			$status = self::STATUS_NOT_STARTED;
		}

		$step = is_array( $progress ) ? (int) ( $progress['step'] ?? 0 ) : 0;

		return array(
			'status' => $status,
			'step'   => self::STATUS_IN_PROGRESS === $status ? max( 0, $step ) : 0,
		);
	}
}
