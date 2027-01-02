<?php
/**
 * A range of calendar days for a report.
 *
 * @package PRC\Primitives\Analytics
 */

declare(strict_types=1);

namespace PRC\Primitives\Analytics;

/**
 * Days are `Y-m-d` strings in the site's timezone. Both ends are included.
 */
final class Period {
	/**
	 * Constructor.
	 *
	 * @param string $from First day, Y-m-d.
	 * @param string $to   Last day, Y-m-d.
	 */
	public function __construct(
		public readonly string $from,
		public readonly string $to,
	) {}

	/**
	 * The window a report request asks for.
	 *
	 * @param string $from     Requested first day. Empty or invalid means `$days` ending on `$to`.
	 * @param string $to       Requested last day. Empty or invalid means `$today`.
	 * @param int    $days     Window length when `$from` is not usable.
	 * @param int    $max_days Longest window allowed.
	 * @param string $today    Today, Y-m-d.
	 * @return self
	 */
	public static function window( string $from, string $to, int $days, int $max_days, string $today ): self {
		$to   = self::sanitize_day( $to, $today );
		$from = self::sanitize_day( $from, self::shift_day( $to, -( max( 1, $days ) - 1 ) ) );
		if ( $from > $to ) {
			$from = $to;
		}
		$earliest = self::shift_day( $to, -( max( 1, $max_days ) - 1 ) );
		if ( $from < $earliest ) {
			$from = $earliest;
		}
		return new self( $from, $to );
	}

	/**
	 * A real calendar day in Y-m-d form, or the fallback.
	 *
	 * @param string $value    Candidate day.
	 * @param string $fallback Day to use when the candidate is not a real date.
	 * @return string
	 */
	public static function sanitize_day( string $value, string $fallback ): string {
		if ( 1 === preg_match( '/^(\d{4})-(\d{2})-(\d{2})$/D', $value, $parts ) && checkdate( (int) $parts[2], (int) $parts[3], (int) $parts[1] ) ) {
			return $value;
		}
		return $fallback;
	}

	/**
	 * A day plus or minus a number of days.
	 *
	 * @param string $day   Y-m-d.
	 * @param int    $delta Days to add. Negative goes back.
	 * @return string
	 */
	public static function shift_day( string $day, int $delta ): string {
		return gmdate( 'Y-m-d', strtotime( $day . ' UTC ' . ( $delta >= 0 ? '+' : '' ) . $delta . ' days' ) );
	}
}
