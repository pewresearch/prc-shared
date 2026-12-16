<?php
/**
 * Training functions for consumer plugins.
 *
 * @package PRC\Primitives\Training
 */

declare(strict_types=1);

namespace PRC\Primitives\Training;

/**
 * Register the media hooks. PRC Shared calls it when it loads. Later calls do nothing.
 */
function boot(): void {
	Media::boot();
}

/**
 * Sanitize a namespaced training module id.
 *
 * Like sanitize_key(), but keeps `/` so ids can stay namespaced
 * (e.g. `prc-wp-admin-dataview/first-visit`).
 *
 * @param mixed $value Raw id.
 */
function sanitize_module_id( $value ): string {
	return (string) preg_replace( '/[^a-z0-9_\-\/]/', '', strtolower( (string) $value ) );
}

/**
 * Id of the site that owns training media.
 */
function primary_site_id(): int {
	if ( defined( 'PRC_PRIMARY_SITE_ID' ) ) {
		return (int) PRC_PRIMARY_SITE_ID;
	}

	return function_exists( 'get_main_site_id' ) ? (int) get_main_site_id() : 1;
}

/**
 * Whether this request runs on the site that owns training media.
 */
function is_primary_site(): bool {
	if ( ! is_multisite() ) {
		return true;
	}

	return get_current_blog_id() === primary_site_id();
}

/**
 * Attach a training session to a script handle. See Session::attach().
 *
 * @param string               $handle Script handle of the plugin's training script.
 * @param array<string, mixed> $args   Session arguments.
 */
function attach_session( string $handle, array $args ): bool {
	return Session::attach( $handle, $args );
}
