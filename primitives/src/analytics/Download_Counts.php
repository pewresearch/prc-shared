<?php
/**
 * Daily download counts for files a reader downloads from a post.
 *
 * @package PRC\Primitives\Analytics
 */

declare(strict_types=1);

namespace PRC\Primitives\Analytics;

/**
 * One row per post, block instance, file, and site-local day, in the current
 * site's `prc_download_counts` table. A dataset counts with no block instance.
 * A Private Files block counts with its instance ID. Rows hold counts only.
 *
 * Counts that plugins stored in post meta before this table stay there. Each
 * plugin adds them to what it reads here.
 */
final class Download_Counts {
	private const TABLE = 'prc_download_counts';

	/**
	 * Register the table hooks. PRC Shared calls it when it loads. Later calls
	 * do nothing, because WordPress keeps one entry per callback and priority.
	 */
	public static function boot(): void {
		add_action( 'admin_init', array( self::class, 'maybe_install' ) );
		add_action( 'deleted_post', array( self::class, 'delete_post' ), 10, 2 );
		add_filter( 'wpmu_drop_tables', array( self::class, 'add_to_drop_tables' ), 10, 2 );
	}

	/**
	 * The counter table.
	 */
	public static function table(): Counter_Table {
		return new Counter_Table(
			self::TABLE,
			array(
				'post_id'       => 'BIGINT UNSIGNED NOT NULL',
				'instance_id'   => "VARCHAR(36) NOT NULL DEFAULT ''",
				'attachment_id' => 'BIGINT UNSIGNED NOT NULL DEFAULT 0',
				'day'           => 'DATE NOT NULL',
			)
		);
	}

	/**
	 * Create or upgrade the current site's table.
	 */
	public static function maybe_install(): void {
		self::table()->maybe_upgrade_table();
	}

	/**
	 * Count one download today.
	 *
	 * @param int    $post_id       Post the file was downloaded from.
	 * @param int    $attachment_id File, or 0 when the file is not an attachment.
	 * @param string $instance_id   Block instance, or empty.
	 * @return bool False when the count was not written. A caller must not refuse the download for that.
	 */
	public static function record( int $post_id, int $attachment_id = 0, string $instance_id = '' ): bool {
		return self::table()->add(
			array(
				array(
					'post_id'       => $post_id,
					'instance_id'   => $instance_id,
					'attachment_id' => $attachment_id,
				),
			)
		);
	}

	/**
	 * The post a post's download stats belong to. A draft revision (a fork) is
	 * its own post, but readers download from the published one.
	 *
	 * An editor can write `_prc_fork_parent` on their own post through REST, so
	 * it counts only when the parent names this post back in
	 * `_prc_active_fork`, which REST cannot write.
	 *
	 * @param int $post_id Post ID.
	 */
	public static function counted_post_id( int $post_id ): int {
		$parent_id = (int) get_post_meta( $post_id, '_prc_fork_parent', true );
		$is_fork   = $parent_id > 0 && (int) get_post_meta( $parent_id, '_prc_active_fork', true ) === $post_id;
		return $is_fork ? $parent_id : $post_id;
	}

	/**
	 * Downloads per day.
	 *
	 * @param int    $post_id     Post ID.
	 * @param string $instance_id Block instance, or empty.
	 * @return array<string, int> `Y-m-d` => count.
	 */
	public static function by_day( int $post_id, string $instance_id = '' ): array {
		return self::counts(
			'day',
			array(
				'post_id'     => $post_id,
				'instance_id' => $instance_id,
			)
		);
	}

	/**
	 * Downloads per file of one block instance.
	 *
	 * @param int    $post_id     Post ID.
	 * @param string $instance_id Block instance.
	 * @return array<int, int> Attachment ID => count.
	 */
	public static function by_file( int $post_id, string $instance_id ): array {
		return self::counts(
			'attachment_id',
			array(
				'post_id'     => $post_id,
				'instance_id' => $instance_id,
			)
		);
	}

	/**
	 * Downloads per post, for every post counted with no block instance.
	 *
	 * @return array<int, int> Post ID => count.
	 */
	public static function by_post(): array {
		return self::counts( 'post_id', array( 'instance_id' => '' ) );
	}

	/**
	 * Drop the counts of a deleted post, as WordPress drops its meta.
	 *
	 * @param int    $post_id Post ID.
	 * @param object $post    The deleted post.
	 */
	public static function delete_post( int $post_id, object $post ): void {
		if ( 'revision' !== $post->post_type ) {
			self::table()->delete( array( 'post_id' => $post_id ) );
		}
	}

	/**
	 * Drop the table with the site, as core does for its own tables.
	 *
	 * @param string[] $tables  Tables to drop.
	 * @param int      $site_id Site being deleted.
	 * @return string[]
	 */
	public static function add_to_drop_tables( array $tables, int $site_id ): array {
		global $wpdb;
		$tables[ self::TABLE ] = $wpdb->get_blog_prefix( $site_id ) . self::TABLE;

		return $tables;
	}

	/**
	 * Counts grouped by one column.
	 *
	 * @param string               $column Key column.
	 * @param array<string, mixed> $where  Key column => value.
	 */
	private static function counts( string $column, array $where ): array {
		$table = self::table();
		$table->maybe_upgrade_table();

		return array_map( 'intval', array_column( $table->totals( array( $column ), $where ), 'total', $column ) );
	}
}
