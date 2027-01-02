<?php
/**
 * The registered audience source.
 *
 * @package PRC\Primitives\Analytics
 */

declare(strict_types=1);

namespace PRC\Primitives\Analytics;

/**
 * Finds the audience source.
 */
final class Audience {
	public const FILTER = 'prc_analytics_audience_source';

	/**
	 * Capability a person needs to see anything a report makes from reader
	 * facts. User Accounts grants it as Account Access.
	 */
	public const CAPABILITY = 'prc_account_access';

	/**
	 * The audience source, or null when no plugin provides one on this site.
	 * Null means "reader data is unavailable", never "no readers".
	 */
	public static function source(): ?Audience_Source {
		$source = apply_filters( self::FILTER, null );

		return $source instanceof Audience_Source ? $source : null;
	}
}
