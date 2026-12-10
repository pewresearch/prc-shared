<?php
/**
 * REST controller for post types that are not public.
 *
 * @package PRC\Primitives\REST_Privacy
 */

declare(strict_types=1);

namespace PRC\Primitives\REST_Privacy;

use WP_Error;
use WP_Post;
use WP_REST_Posts_Controller;
use WP_REST_Request;

/**
 * Requires the post type's edit_posts capability before any read.
 *
 * WP_REST_Posts_Controller treats any `publish` post as world-readable when
 * show_in_rest is true, even when the post type is not public. Register this
 * class as `rest_controller_class` on a post type whose posts are editorial
 * data. Authors and above still load these posts in the editor, because
 * edit_posts is the capability the block editor needs.
 */
class Private_Posts_Controller extends WP_REST_Posts_Controller {
	/**
	 * Gate the collection on the post type's edit_posts capability.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return true|WP_Error
	 */
	public function get_items_permissions_check( $request ) {
		if ( ! $this->user_can_edit_posts() ) {
			return new WP_Error(
				'rest_cannot_read',
				__( 'Sorry, you are not allowed to view these items.', 'prc-shared' ),
				array( 'status' => rest_authorization_required_code() )
			);
		}

		return parent::get_items_permissions_check( $request );
	}

	/**
	 * Gate per-item reads on edit_posts so published posts stay private.
	 *
	 * @param WP_Post $post Post object.
	 * @return bool
	 */
	public function check_read_permission( $post ) {
		if ( ! $this->user_can_edit_posts() ) {
			return false;
		}

		return parent::check_read_permission( $post );
	}

	/**
	 * Whether the current user can edit posts of this type.
	 *
	 * @return bool
	 */
	private function user_can_edit_posts(): bool {
		$post_type = get_post_type_object( $this->post_type );
		if ( ! $post_type ) {
			return false;
		}

		return current_user_can( $post_type->cap->edit_posts );
	}
}
