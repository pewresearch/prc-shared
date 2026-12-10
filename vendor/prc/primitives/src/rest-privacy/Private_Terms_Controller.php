<?php
/**
 * REST controller for taxonomies that are not public.
 *
 * @package PRC\Primitives\REST_Privacy
 */

declare(strict_types=1);

namespace PRC\Primitives\REST_Privacy;

use WP_Error;
use WP_REST_Request;
use WP_REST_Terms_Controller;
use WP_Term;

/**
 * Requires the taxonomy's assign_terms capability before any read.
 *
 * WP_REST_Terms_Controller treats show_in_rest taxonomies as world-readable.
 * Register this class as `rest_controller_class` on a taxonomy whose terms are
 * editorial data. assign_terms maps to edit_posts, so Authors and above still
 * load terms in the editor.
 */
class Private_Terms_Controller extends WP_REST_Terms_Controller {
	/**
	 * Gate the collection on the taxonomy's assign_terms capability.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return true|WP_Error
	 */
	public function get_items_permissions_check( $request ) {
		if ( ! $this->user_can_assign_terms() ) {
			return new WP_Error(
				'rest_cannot_read',
				__( 'Sorry, you are not allowed to view these terms.', 'prc-shared' ),
				array( 'status' => rest_authorization_required_code() )
			);
		}

		return parent::get_items_permissions_check( $request );
	}

	/**
	 * Gate per-item reads on assign_terms.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return true|WP_Error
	 */
	public function get_item_permissions_check( $request ) {
		if ( ! $this->user_can_assign_terms() ) {
			return new WP_Error(
				'rest_cannot_read',
				__( 'Sorry, you are not allowed to view this term.', 'prc-shared' ),
				array( 'status' => rest_authorization_required_code() )
			);
		}

		return parent::get_item_permissions_check( $request );
	}

	/**
	 * Gate term reads used by the parent controller.
	 *
	 * @param WP_Term $term Term object.
	 * @return bool
	 */
	public function check_read_permission( $term ) {
		if ( ! $this->user_can_assign_terms() ) {
			return false;
		}

		return parent::check_read_permission( $term );
	}

	/**
	 * Whether the current user can assign terms of this taxonomy.
	 *
	 * @return bool
	 */
	private function user_can_assign_terms(): bool {
		$taxonomy = get_taxonomy( $this->taxonomy );
		if ( ! $taxonomy ) {
			return false;
		}

		return current_user_can( $taxonomy->cap->assign_terms );
	}
}
