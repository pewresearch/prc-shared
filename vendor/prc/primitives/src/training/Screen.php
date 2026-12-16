<?php
/**
 * Current wp-admin screen matching.
 *
 * @package PRC\Primitives\Training
 */

declare(strict_types=1);

namespace PRC\Primitives\Training;

/**
 * Resolve the current admin screen and match it against ScreenMatch values.
 *
 * A ScreenMatch is one of:
 * - `array( 'kind' => 'postTypeEditor', 'postType' => 'chart' )`
 * - `array( 'kind' => 'pageSlug', 'pageSlug' => 'prc-wp-admin-dataview-post' )`
 * - `array( 'kind' => 'dashboard' )`
 * - `array( 'kind' => 'anyAdmin' )`
 *
 * The `@prc/training` script uses the same shapes for step `screens`.
 */
class Screen {
	/**
	 * Current screen as a ScreenMatch. `array( 'kind' => 'admin' )` when no other kind fits.
	 *
	 * @return array<string, string>
	 */
	public static function current(): array {
		if ( function_exists( 'get_current_screen' ) ) {
			$screen = get_current_screen();
			if ( is_object( $screen ) && isset( $screen->base ) ) {
				if ( in_array( $screen->base, array( 'post', 'post-new' ), true ) ) {
					$post_type = isset( $screen->post_type ) ? sanitize_key( (string) $screen->post_type ) : '';
					if ( '' !== $post_type ) {
						return array(
							'kind'     => 'postTypeEditor',
							'postType' => $post_type,
						);
					}
				}

				if ( 'dashboard' === $screen->base ) {
					return array(
						'kind' => 'dashboard',
					);
				}
			}
		}

		return self::from_request();
	}

	/**
	 * Whether a single matcher equals the current screen.
	 *
	 * @param array<string, string>      $match   ScreenMatch.
	 * @param array<string, string>|null $current Current screen.
	 */
	public static function matches( array $match, ?array $current ): bool {
		if ( null === $current ) {
			return false;
		}

		$kind = $match['kind'] ?? '';
		if ( 'anyAdmin' === $kind ) {
			return true;
		}

		if ( $kind !== ( $current['kind'] ?? '' ) ) {
			return false;
		}

		if ( 'pageSlug' === $kind ) {
			return ( $match['pageSlug'] ?? '' ) === ( $current['pageSlug'] ?? '' );
		}

		if ( 'postTypeEditor' === $kind ) {
			return ( $match['postType'] ?? '' ) === ( $current['postType'] ?? '' );
		}

		return 'dashboard' === $kind;
	}

	/**
	 * Whether any matcher in a list equals the current screen.
	 *
	 * @param array<int, mixed>          $matches ScreenMatch list.
	 * @param array<string, string>|null $current Current screen.
	 */
	public static function any_match( array $matches, ?array $current ): bool {
		foreach ( $matches as $match ) {
			if ( is_array( $match ) && self::matches( $match, $current ) ) {
				return true;
			}
		}

		return false;
	}

	/**
	 * Keep the valid entries of a ScreenMatch list, with sanitized values.
	 *
	 * @param mixed $matches Raw list.
	 * @return array<int, array<string, string>>
	 */
	public static function sanitize_list( $matches ): array {
		$clean = array();
		foreach ( is_array( $matches ) ? $matches : array() as $match ) {
			if ( ! is_array( $match ) ) {
				continue;
			}
			$kind = (string) ( $match['kind'] ?? '' );
			if ( 'postTypeEditor' === $kind ) {
				$post_type = sanitize_key( (string) ( $match['postType'] ?? '' ) );
				if ( '' !== $post_type ) {
					$clean[] = array(
						'kind'     => $kind,
						'postType' => $post_type,
					);
				}
			} elseif ( 'pageSlug' === $kind ) {
				$page = sanitize_key( (string) ( $match['pageSlug'] ?? '' ) );
				if ( '' !== $page ) {
					$clean[] = array(
						'kind'     => $kind,
						'pageSlug' => $page,
					);
				}
			} elseif ( 'dashboard' === $kind || 'anyAdmin' === $kind ) {
				$clean[] = array( 'kind' => $kind );
			}
		}

		return $clean;
	}

	/**
	 * `pageSlug` from the request when the screen is not a post editor or the dashboard.
	 *
	 * @return array<string, string>
	 */
	private static function from_request(): array {
		if ( isset( $_GET['page'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			$page = sanitize_key( wp_unslash( (string) $_GET['page'] ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
			if ( '' !== $page ) {
				return array(
					'kind'     => 'pageSlug',
					'pageSlug' => $page,
				);
			}
		}

		return array(
			'kind' => 'admin',
		);
	}
}
