<?php
/**
 * Where an analytics report gets facts about readers.
 *
 * @package PRC\Primitives\Analytics
 */

declare(strict_types=1);

namespace PRC\Primitives\Analytics;

use WP_Error;

/**
 * Reader facts for analytics reports. The accounts plugin implements it, and
 * a report gets it from Audience::source().
 *
 * Results name readers by uid. A report must check who may see it, store and
 * show totals only, and never send a uid or an address to a browser.
 */
interface Audience_Source {
	/**
	 * Every segment, archived ones too.
	 *
	 * @return array<string, array{title: string, active: bool}>|WP_Error Keyed by slug.
	 */
	public function segments();

	/**
	 * Facts about readers. A uid with no profile is left out.
	 *
	 * `segments` are the reader's slugs now. `created_via` is what created the
	 * profile and `created_month` is `Y-m`. Either can be empty.
	 *
	 * @param string[] $uids Firebase uids.
	 * @return array<string, array{segments: string[], email_verified: bool, created_via: string, created_month: string}>|WP_Error Keyed by uid.
	 */
	public function people( array $uids );

	/**
	 * Uids of the addresses that already have an account. It creates none.
	 *
	 * @param string[] $emails Addresses.
	 * @return array<string, string>|WP_Error Normalized address => uid.
	 */
	public function uids_for_emails( #[\SensitiveParameter] array $emails );
}
