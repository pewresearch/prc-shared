<?php
/**
 * Cache-Control headers for responses the VIP edge may keep.
 *
 * @package PRC\Primitives\Edge_Cache
 */

declare(strict_types=1);

namespace PRC\Primitives\Edge_Cache;

use Automattic\VIP\Cache\Vary_Cache;

/**
 * Shared mechanics for a plugin that lets the VIP page cache keep a response longer than its default.
 *
 * Without a Cache-Control header the VIP edge keeps an anonymous 200 for 30 minutes and serves it
 * stale for 12 hours while it refreshes or when origin fails. `s-maxage` sets the edge TTL and
 * `max-age` the browser TTL. A stale-while-revalidate or stale-if-error value smaller than 12 hours
 * would shorten the stale window, so cache_control() sends neither.
 *
 * The caller decides which responses are cacheable and for how long. This class answers whether the
 * request is the same for every visitor, builds the header value, and sends it.
 */
final class Edge_Cache {

	/**
	 * Whether every visitor gets the same response to a request with these facts.
	 *
	 * Missing facts count as the safe default: a GET from an anonymous visitor.
	 *
	 * @param array{method?: string, logged_in?: bool, preview?: bool, admin?: bool, rest?: bool} $facts Request facts, from current_request().
	 * @return bool
	 */
	public static function is_public( array $facts ): bool {
		return in_array( strtoupper( (string) ( $facts['method'] ?? 'GET' ) ), array( 'GET', 'HEAD' ), true )
			&& empty( $facts['logged_in'] )
			&& empty( $facts['preview'] )
			&& empty( $facts['admin'] )
			&& empty( $facts['rest'] );
	}

	/**
	 * The Cache-Control value for an edge-cacheable response.
	 *
	 * @param int      $browser_ttl      Seconds a browser keeps the response (`max-age`).
	 * @param int      $edge_ttl         Seconds the VIP edge keeps the response (`s-maxage`). Zero sends no header.
	 * @param string[] $sent_headers     Headers already queued, from headers_list().
	 * @param bool     $respect_no_cache True to send nothing when a queued Cache-Control says no-cache, no-store, or private.
	 * @return string|null The value, or null to keep the headers WordPress and other plugins set.
	 */
	public static function cache_control( int $browser_ttl, int $edge_ttl, array $sent_headers, bool $respect_no_cache = true ): ?string {
		if ( $edge_ttl <= 0 ) {
			return null;
		}
		if ( $respect_no_cache && self::has_no_cache_header( $sent_headers ) ) {
			return null;
		}
		return sprintf( 'max-age=%d, s-maxage=%d', max( 0, $browser_ttl ), $edge_ttl );
	}

	/**
	 * Whether a queued Cache-Control header already keeps the response out of caches.
	 *
	 * @param string[] $sent_headers Headers already queued, from headers_list().
	 * @return bool
	 */
	public static function has_no_cache_header( array $sent_headers ): bool {
		foreach ( $sent_headers as $header ) {
			if ( 0 === stripos( (string) $header, 'cache-control:' ) && preg_match( '/no-cache|no-store|private/i', (string) $header ) ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * A TTL from a filter, clamped to zero or more. Zero means "send no header".
	 *
	 * @param string $filter  Filter name.
	 * @param int    $default Seconds when nothing filters it.
	 * @return int
	 */
	public static function ttl( string $filter, int $default ): int {
		return max( 0, (int) apply_filters( $filter, $default ) );
	}

	/**
	 * Facts about the current request for is_public(). Callers add their own keys.
	 *
	 * @return array{method: string, logged_in: bool, preview: bool, admin: bool, rest: bool}
	 */
	public static function current_request(): array {
		return array(
			'method'    => isset( $_SERVER['REQUEST_METHOD'] ) && is_string( $_SERVER['REQUEST_METHOD'] ) ? $_SERVER['REQUEST_METHOD'] : 'GET', // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized -- Compared to a fixed list.
			'logged_in' => is_user_logged_in(),
			'preview'   => is_preview(),
			'admin'     => is_admin(),
			'rest'      => wp_is_serving_rest_request(),
		);
	}

	/**
	 * Whether the visitor is in a VIP cache group, such as a reader account session, or has the VIP nocache cookie.
	 *
	 * The edge keys segmented visitors separately, but a response that depends on the segment
	 * should keep the default TTL.
	 *
	 * @return bool
	 */
	public static function is_segmented_visitor(): bool {
		if ( ! class_exists( Vary_Cache::class ) ) {
			return false;
		}
		if ( method_exists( Vary_Cache::class, 'is_user_in_nocache' ) && Vary_Cache::is_user_in_nocache() ) {
			return true;
		}
		foreach ( array_keys( (array) Vary_Cache::get_groups() ) as $group ) {
			if ( Vary_Cache::is_user_in_group( (string) $group ) ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Replace the Cache-Control header.
	 *
	 * Removes Expires and Pragma, which nocache_headers() sets and which would defeat s-maxage.
	 *
	 * @param string|null $value Header value, or null to change nothing.
	 */
	public static function send( ?string $value ): void {
		if ( null === $value || headers_sent() ) {
			return;
		}
		header_remove( 'Expires' );
		header_remove( 'Pragma' );
		header( 'Cache-Control: ' . $value );
	}
}
