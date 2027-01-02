<?php
/**
 * Fractions and averages for reports.
 *
 * @package PRC\Primitives\Analytics
 */

declare(strict_types=1);

namespace PRC\Primitives\Analytics;

/**
 * Every result is rounded to four places. Null means there is nothing to report,
 * which is not the same as zero.
 */
final class Rate {
	private const PRECISION = 4;

	/**
	 * A fraction, or null when the denominator is zero.
	 *
	 * @param int $numerator   Numerator.
	 * @param int $denominator Denominator.
	 * @return float|null
	 */
	public static function of( int $numerator, int $denominator ): ?float {
		return $denominator > 0 ? round( $numerator / $denominator, self::PRECISION ) : null;
	}

	/**
	 * A stored rate held between 0 and 1, or null when it is not a number.
	 *
	 * @param mixed $value Stored rate.
	 * @return float|null
	 */
	public static function clamp( mixed $value ): ?float {
		if ( ! is_numeric( $value ) ) {
			return null;
		}
		return round( max( 0.0, min( 1.0, (float) $value ) ), self::PRECISION );
	}

	/**
	 * The mean of the numeric values, or null when there are none. Not rounded.
	 *
	 * @param array $values Values; missing ones are skipped, not read as zero.
	 * @return float|null
	 */
	public static function average( array $values ): ?float {
		$numbers = array_map( 'floatval', array_filter( $values, 'is_numeric' ) );
		return $numbers ? array_sum( $numbers ) / count( $numbers ) : null;
	}
}
