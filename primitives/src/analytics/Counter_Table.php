<?php
/**
 * A table of daily counters.
 *
 * @package PRC\Primitives\Analytics
 */

declare(strict_types=1);

namespace PRC\Primitives\Analytics;

use InvalidArgumentException;

/**
 * One row per unique set of key columns, with a count that writes add to.
 *
 * The key columns form the primary key and include `day`, a site-local date, so
 * many writers add to one row and the table stays small. The table name uses the
 * site prefix, so each site keeps its own counters. Rows hold counts only.
 *
 * The plugin that owns the table decides when to create it (`admin_init`) and
 * how long to keep rows.
 */
final class Counter_Table {
	// The table is the counter's own, so queries are direct and uncached by design.
	// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.DirectDatabaseQuery.SchemaChange, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.PreparedSQL.NotPrepared

	private const DAY = 'day';

	/**
	 * Constructor.
	 *
	 * @param string                $name         Table name without the site prefix.
	 * @param array<string, string> $keys         Column name => SQL definition, in primary-key order. Must include `day`.
	 * @param string                $count_column Column that holds the count.
	 * @param string                $version      Raise it when the columns change, so `dbDelta()` runs again.
	 * @throws InvalidArgumentException When there is no `day` key column.
	 */
	public function __construct(
		private readonly string $name,
		private readonly array $keys,
		private readonly string $count_column = 'hits',
		private readonly string $version = '1',
	) {
		if ( ! isset( $keys[ self::DAY ] ) ) {
			throw new InvalidArgumentException( 'A counter table needs a `day` key column.' );
		}
	}

	/**
	 * The table name with the current site's prefix.
	 */
	public function table_name(): string {
		global $wpdb;
		return $wpdb->prefix . $this->name;
	}

	/**
	 * Whether the current site has the table.
	 */
	public function table_exists(): bool {
		global $wpdb;
		$table = $this->table_name();
		return $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $table ) ) === $table;
	}

	/**
	 * Create or upgrade the table when this site's schema version is not current.
	 *
	 * The version option alone cannot tell that the table is gone: a database
	 * sync can copy the option without the table. A failed write calls this
	 * with `$force` to run the install anyway.
	 *
	 * @param bool $force Run the install even when the version option is current.
	 */
	public function maybe_upgrade_table( bool $force = false ): void {
		$option = $this->name . '_schema_version';
		if ( ! $force && (string) get_option( $option, '' ) === $this->version ) {
			return;
		}

		$this->create_table();

		if ( $this->table_exists() ) {
			update_option( $option, $this->version, false );
		}
	}

	/**
	 * Add to counters, creating the rows that do not exist yet.
	 *
	 * @param array<int, array<string, mixed>> $rows Each row has every key column except `day`, which defaults to today,
	 *                                               and the count column, which defaults to 1.
	 * @return bool True when every row was written.
	 */
	public function add( array $rows ): bool {
		if ( empty( $rows ) ) {
			return true;
		}

		if ( false !== $this->upsert( $rows ) ) {
			return true;
		}

		// The version option can say the schema is current while the table is
		// missing (for example after a database sync). Any other failure is not
		// repaired by dbDelta, and writes come from reader requests, so schema
		// work then would add load to a database that is already in trouble.
		if ( $this->table_exists() ) {
			return false;
		}

		$this->maybe_upgrade_table( true );

		return false !== $this->upsert( $rows );
	}

	/**
	 * Summed counts, grouped by some of the key columns.
	 *
	 * @param string[]             $group_by Key columns to group by.
	 * @param array<string, mixed> $where    Key column => value to match.
	 * @param string|null          $from     First day, Y-m-d. Null for no lower bound.
	 * @param string|null          $to       Last day, Y-m-d. Null for no upper bound.
	 * @return array<int, array<string, string>> Rows with the grouped columns and `total`.
	 */
	public function totals( array $group_by, array $where = array(), ?string $from = null, ?string $to = null ): array {
		global $wpdb;

		$columns = implode( ', ', array_map( array( $this, 'key_column' ), $group_by ) );
		$bounds  = array();
		$values  = array();
		foreach ( $where as $column => $value ) {
			$bounds[] = $this->key_column( $column ) . ' = ' . $this->format( $column );
			$values[] = $value;
		}
		if ( null !== $from ) {
			$bounds[] = self::DAY . ' >= %s';
			$values[] = $from;
		}
		if ( null !== $to ) {
			$bounds[] = self::DAY . ' <= %s';
			$values[] = $to;
		}

		$sql = "SELECT {$columns}, SUM({$this->count_column}) AS total FROM {$this->table_name()}"
			. ( $bounds ? ' WHERE ' . implode( ' AND ', $bounds ) : '' )
			. " GROUP BY {$columns}";

		$rows = $wpdb->get_results( $values ? $wpdb->prepare( $sql, ...$values ) : $sql, ARRAY_A );

		return is_array( $rows ) ? $rows : array();
	}

	/**
	 * Delete the counters that match every given key value.
	 *
	 * @param array<string, mixed> $where Key column => value. Nothing is deleted when empty.
	 * @return int Rows deleted.
	 */
	public function delete( array $where ): int {
		global $wpdb;

		if ( empty( $where ) || ! $this->table_exists() ) {
			return 0;
		}

		$bounds = array();
		foreach ( array_keys( $where ) as $column ) {
			$bounds[] = $this->key_column( $column ) . ' = ' . $this->format( $column );
		}

		return (int) $wpdb->query(
			$wpdb->prepare(
				"DELETE FROM {$this->table_name()} WHERE " . implode( ' AND ', $bounds ),
				...array_values( $where )
			)
		);
	}

	/**
	 * Delete counters older than a day.
	 *
	 * @param string $day Rows with a day before this one (Y-m-d) are deleted.
	 * @return int Rows deleted.
	 */
	public function purge_before( string $day ): int {
		global $wpdb;

		return (int) $wpdb->query(
			$wpdb->prepare( "DELETE FROM {$this->table_name()} WHERE " . self::DAY . ' < %s', $day )
		);
	}

	/**
	 * Run one multi-row upsert.
	 *
	 * @param array<int, array<string, mixed>> $rows Rows to add.
	 * @return int|false Rows affected, or false on failure.
	 */
	private function upsert( array $rows ): int|false {
		global $wpdb;

		$columns      = array_keys( $this->keys );
		$formats      = array_map( array( $this, 'format' ), $columns );
		$columns[]    = $this->count_column;
		$formats[]    = '%d';
		$row_format   = '(' . implode( ',', $formats ) . ')';
		$defaults     = array(
			self::DAY           => current_time( 'Y-m-d' ),
			$this->count_column => 1,
		);
		$placeholders = array();
		$values       = array();
		foreach ( $rows as $row ) {
			$row           += $defaults;
			$placeholders[] = $row_format;
			foreach ( $columns as $column ) {
				$values[] = $row[ $column ];
			}
		}

		$count = $this->count_column;
		$sql   = 'INSERT INTO ' . $this->table_name() . ' (' . implode( ', ', $columns ) . ') VALUES '
			. implode( ',', $placeholders )
			. " ON DUPLICATE KEY UPDATE {$count} = {$count} + VALUES({$count})";

		$result = $wpdb->query( $wpdb->prepare( $sql, $values ) );

		return false === $result ? false : (int) $result;
	}

	/**
	 * Create (or upgrade) the table with dbDelta.
	 */
	private function create_table(): void {
		global $wpdb;

		$lines = array();
		foreach ( $this->keys as $column => $definition ) {
			$lines[] = "{$column} {$definition}";
		}
		$lines[] = "{$this->count_column} INT UNSIGNED NOT NULL DEFAULT 0";
		$lines[] = 'PRIMARY KEY  (' . implode( ',', array_keys( $this->keys ) ) . ')';
		$lines[] = 'KEY idx_day (' . self::DAY . ')';

		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		dbDelta( "CREATE TABLE {$this->table_name()} (\n" . implode( ",\n", $lines ) . "\n) {$wpdb->get_charset_collate()};" );
	}

	/**
	 * A key column name, so no caller can put other SQL where a column goes.
	 *
	 * @param string $column Column name.
	 * @throws InvalidArgumentException When it is not a key column.
	 */
	private function key_column( string $column ): string {
		if ( ! isset( $this->keys[ $column ] ) ) {
			throw new InvalidArgumentException( 'Unknown counter key column.' );
		}
		return $column;
	}

	/**
	 * The prepare() placeholder for a key column.
	 *
	 * @param string $column Column name.
	 */
	private function format( string $column ): string {
		return false !== stripos( $this->keys[ $this->key_column( $column ) ], 'INT' ) ? '%d' : '%s';
	}

	// phpcs:enable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.DirectDatabaseQuery.SchemaChange, WordPress.DB.PreparedSQL.InterpolatedNotPrepared, WordPress.DB.PreparedSQL.NotPrepared
}
