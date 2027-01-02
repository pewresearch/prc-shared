<?php
/**
 * Group counts of readers that are safe to show.
 *
 * @package PRC\Primitives\Analytics
 */

declare(strict_types=1);

namespace PRC\Primitives\Analytics;

/**
 * Totals about a set of readers, with groups too small to show left out. A
 * report stores and sends only this, never the readers behind it.
 */
final class Breakdown {
	/**
	 * Fewest readers a shown group holds.
	 */
	public const MINIMUM = 10;

	/**
	 * Drop the groups under the minimum. When that is one group only, drop the
	 * next smallest too, so the total minus the shown groups does not give the
	 * hidden count away.
	 *
	 * @param array<int|string, int> $counts  Group => readers.
	 * @param int                    $minimum Fewest readers a shown group holds.
	 * @return array{groups: array<int|string, int>, hidden: int} Shown groups, largest first, and how many are hidden.
	 */
	public static function hide_small( array $counts, int $minimum = self::MINIMUM ): array {
		arsort( $counts );
		$groups = array_filter( $counts, static fn( int $count ): bool => $count >= $minimum );
		if ( 1 === count( $counts ) - count( $groups ) ) {
			array_pop( $groups );
		}

		return array(
			'groups' => $groups,
			'hidden' => count( $counts ) - count( $groups ),
		);
	}

	/**
	 * Count readers by segment, verified email, sign-up source, and sign-up
	 * month. Small groups are hidden in each field. A larger group is hidden too
	 * until the readers in no shown group are none or at least the minimum,
	 * because the total minus what is shown gives that number away. A reader in
	 * two segments counts in both. The `segments` key '' is readers with no
	 * segment.
	 *
	 * @param Audience_Source $source Reader facts.
	 * @param string[]        $uids   Firebase uids. Repeats count once.
	 * @return array{readers: int, fields: array<string, array{rows: list<array{key: string, label: string, readers: int}>, hidden: int}>}|\WP_Error `readers` counts the uids that have a profile.
	 */
	public static function of_readers( Audience_Source $source, array $uids ) {
		$people = $source->people( array_values( array_unique( array_filter( $uids ) ) ) );
		if ( is_wp_error( $people ) ) {
			return $people;
		}
		$segments = $source->segments();
		if ( is_wp_error( $segments ) ) {
			return $segments;
		}

		$counts     = array_fill_keys( array( 'segments', 'emailVerified', 'createdVia', 'createdMonth' ), array() );
		$reader_has = $counts;
		foreach ( $people as $person ) {
			$values = array(
				'segments'      => array() === $person['segments'] ? array( '' ) : array_unique( $person['segments'] ),
				'emailVerified' => array( $person['email_verified'] ? 'yes' : 'no' ),
				'createdVia'    => array( '' === $person['created_via'] ? 'unknown' : $person['created_via'] ),
				'createdMonth'  => array( '' === $person['created_month'] ? 'unknown' : $person['created_month'] ),
			);
			foreach ( $values as $field => $keys ) {
				$reader_has[ $field ][] = array_flip( $keys );
				foreach ( $keys as $key ) {
					$counts[ $field ][ $key ] = ( $counts[ $field ][ $key ] ?? 0 ) + 1;
				}
			}
		}

		$fields = array();
		foreach ( $counts as $field => $groups ) {
			$shown = self::hide_small( $groups );
			while ( $shown['groups'] ) {
				$left = 0;
				foreach ( $reader_has[ $field ] as $keys ) {
					$left += array_intersect_key( $keys, $shown['groups'] ) ? 0 : 1;
				}
				if ( 0 === $left || $left >= self::MINIMUM ) {
					break;
				}
				array_pop( $shown['groups'] );
				++$shown['hidden'];
			}
			$rows = array();
			foreach ( $shown['groups'] as $key => $readers ) {
				$key    = (string) $key;
				$rows[] = array(
					'key'     => $key,
					'label'   => 'segments' === $field ? (string) ( $segments[ $key ]['title'] ?? $key ) : $key,
					'readers' => $readers,
				);
			}
			$fields[ $field ] = array(
				'rows'   => $rows,
				'hidden' => $shown['hidden'],
			);
		}

		return array(
			'readers' => count( $people ),
			'fields'  => $fields,
		);
	}
}
