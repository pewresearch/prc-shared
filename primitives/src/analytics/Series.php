<?php
/**
 * Daily and monthly count series.
 *
 * @package PRC\Primitives\Analytics
 */

declare(strict_types=1);

namespace PRC\Primitives\Analytics;

/**
 * The stats panels read two maps:
 *
 * - `log`: year => month (`MM`) => count.
 * - `daily`: year => month (`MM`) => day (`DD`) => count.
 */
final class Series {
	/**
	 * Every year from the first one through the current one.
	 *
	 * @param int $first_year   First year with data.
	 * @param int $current_year This year.
	 * @return int[]
	 */
	public static function years( int $first_year, int $current_year ): array {
		return range( $first_year, max( $first_year, $current_year ) );
	}

	/**
	 * Build both maps from per-day counts.
	 *
	 * @param array<string, int|string> $days `Y-m-d` => count.
	 * @return array{log: array<int, array<string, int>>, daily: array<int, array<string, array<string, int>>>}
	 */
	public static function from_days( array $days ): array {
		$series = array(
			'log'   => array(),
			'daily' => array(),
		);
		ksort( $days );
		foreach ( $days as $day => $count ) {
			if ( 1 !== preg_match( '/^(\d{4})-(\d{2})-(\d{2})$/D', (string) $day, $parts ) ) {
				continue;
			}
			list( , $year, $month, $date ) = $parts;

			$series['log'][ $year ][ $month ]            = ( $series['log'][ $year ][ $month ] ?? 0 ) + (int) $count;
			$series['daily'][ $year ][ $month ][ $date ] = (int) $count;
		}
		return $series;
	}

	/**
	 * Add two count trees leaf by leaf.
	 *
	 * @param array $base Counts, nested to any depth.
	 * @param array $more Counts to add.
	 * @return array
	 */
	public static function add( array $base, array $more ): array {
		foreach ( $more as $key => $value ) {
			if ( is_array( $value ) ) {
				$base[ $key ] = self::add( is_array( $base[ $key ] ?? null ) ? $base[ $key ] : array(), $value );
				continue;
			}
			$base[ $key ] = (int) ( $base[ $key ] ?? 0 ) + (int) $value;
		}
		return $base;
	}

	/**
	 * Split one month's daily counts into before a date, and on or after it.
	 *
	 * @param array  $daily    The `daily` map.
	 * @param string $datetime A date or datetime that starts `Y-m-d`, in the site's timezone.
	 *                         Read as calendar parts, so no timezone conversion applies.
	 * @return array<string, array{before: int, after: int, upload_day: string}> Keyed by `Y-m`. Empty when that month has no days.
	 */
	public static function split_month( array $daily, string $datetime ): array {
		if ( ! preg_match( '/^(\d{4})-(\d{2})-(\d{2})/', $datetime, $matches ) ) {
			return array();
		}
		list( , $year, $month, $split_day ) = $matches;

		$days = $daily[ $year ][ $month ] ?? null;
		if ( ! is_array( $days ) || empty( $days ) ) {
			return array();
		}

		$before = 0;
		$after  = 0;
		foreach ( $days as $day => $count ) {
			if ( str_pad( (string) $day, 2, '0', STR_PAD_LEFT ) < $split_day ) {
				$before += (int) $count;
			} else {
				$after += (int) $count;
			}
		}

		return array(
			$year . '-' . $month => array(
				'before'     => $before,
				'after'      => $after,
				'upload_day' => $split_day,
			),
		);
	}
}
