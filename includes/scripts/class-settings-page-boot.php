<?php
/**
 * Shared WordPress Boot adapter for PRC React settings pages.
 *
 * @package PRC\Platform
 */

declare( strict_types=1 );

namespace PRC\Platform;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Renders the Boot mount node and starts Boot for settings apps.
 *
 * Plugin settings bundles stay classic scripts (DataForm / @wordpress/data are
 * not script modules). A tiny ESM stage() reads window.prcSettingsPageStage.
 *
 * Two modes:
 *  - wp-admin (default): initSinglePage inside the normal admin chrome.
 *  - full page (opt-in via register_full_page()): a bare HTML shell with no
 *    admin menu or admin bar, mirroring Gutenberg's
 *    build/pages/site-editor-v2/page.php. Its `mode` picks the back link:
 *    - sidebar (default): Boot init() with its 240px sidebar and Dashboard
 *      back button.
 *    - topbar: initSinglePage() under a slim top bar holding a
 *      "← Dashboard" link, so the app keeps the full width.
 *    - app: initSinglePage() in a mount that fills the viewport. The app
 *      draws its own header and back link.
 *    Sidebar and topbar shells always print the top bar. TOPBAR_BODY_CLASS
 *    shows it, so a sidebar-mode app can switch single routes to the top bar
 *    client-side.
 *    A `query_arg` keeps the full page to URLs that carry that query var, so
 *    one admin page can show a list in the wp-admin chrome and open its items
 *    full page.
 */
final class Settings_Page_Boot {
	public const CONTENT_MODULE_ID = '@prc/settings-page/content';
	public const PAGE_MODULE_ID    = '@prc/settings-page/page';

	/**
	 * Late enough that other admin_init redirects and handlers run first.
	 */
	public const FULL_PAGE_INTERCEPT_PRIORITY = 1000;

	/**
	 * Full-page mode: Boot init() with its sidebar and Dashboard back button.
	 */
	public const FULL_PAGE_MODE_SIDEBAR = 'sidebar';

	/**
	 * Full-page mode: initSinglePage() under a slim "← Dashboard" top bar.
	 */
	public const FULL_PAGE_MODE_TOPBAR = 'topbar';

	/**
	 * Full-page mode: initSinglePage() with no top bar. The app draws its own
	 * header and back link.
	 */
	public const FULL_PAGE_MODE_APP = 'app';

	/**
	 * Height of the topbar mode's bar, in pixels. It matches the wp-admin
	 * admin bar because Boot's single-page layout hard-codes that offset.
	 */
	public const TOPBAR_HEIGHT = 32;

	/**
	 * Topbar height at or below wp-admin's 782px breakpoint, where Boot
	 * hard-codes the 46px mobile admin bar offset instead.
	 */
	public const TOPBAR_HEIGHT_MOBILE = 46;

	/**
	 * Body class that shows the top bar and hides Boot's sidebar. Topbar
	 * mode prints it; a sidebar-mode app can toggle it per route.
	 */
	public const TOPBAR_BODY_CLASS = 'has-full-page-topbar';

	/**
	 * At or below this width Boot drops its sidebar, so every full page shows
	 * the top bar to keep a back link on screen. Matches Boot's
	 * `useViewportMatch( 'medium', '<' )`, which is `(max-width: 782px)`.
	 */
	public const BOOT_MOBILE_MAX_WIDTH = 782;

	/**
	 * Full-page registrations keyed by admin page slug.
	 *
	 * @var array<string, array{page_slug: string, parent_file: string, container_id: string, capability: string, dashboard_link: string, mode: string, query_arg: string}>
	 */
	private static array $full_pages = array();

	/**
	 * Container id of the full-page app rendering this request, if any.
	 *
	 * @var string|null
	 */
	private static ?string $active_full_page_container = null;

	/**
	 * Container ids for which Boot was started this request.
	 *
	 * The admin_enqueue_scripts hook runs before the page callback, so render() can
	 * fall back to classic .wrap when Boot files exist but the plugin skipped
	 * enqueue (e.g. missing index.asset.php) and would otherwise print an
	 * empty stage that hides every other #wpbody-content sibling.
	 *
	 * @var array<string, true>
	 */
	private static array $enqueued_containers = array();

	/**
	 * Whether Gutenberg Boot and the shared settings stage module can run.
	 */
	public static function is_available(): bool {
		if ( ! function_exists( 'wp_register_script_module' ) || ! function_exists( 'wp_enqueue_script_module' ) ) {
			return false;
		}

		$content = self::get_content_module_path();
		$loader  = self::get_loader_module_path();
		if ( ! file_exists( $content ) || ! file_exists( $loader ) ) {
			return false;
		}

		return is_array( self::get_gutenberg_boot_asset() );
	}

	/**
	 * Print the settings mount node. Boot path uses boot-layout-container.
	 *
	 * @param string $container_id DOM id shared with mountSettingsPage().
	 */
	public static function render( string $container_id ): void {
		if ( self::is_available() && isset( self::$enqueued_containers[ $container_id ] ) ) {
			self::print_boot_layout_styles();
			printf(
				'<div id="%s" class="boot-layout-container"></div>',
				esc_attr( $container_id )
			);
			return;
		}

		printf(
			'<div class="wrap"><div id="%s"></div></div>',
			esc_attr( $container_id )
		);
	}

	/**
	 * Start Boot after the plugin's classic settings handle is enqueued.
	 *
	 * @param string $script_handle Classic settings script handle.
	 * @param string $version       Asset version shared with the classic bundle.
	 * @param string $container_id  Mount node id.
	 */
	public static function enqueue( string $script_handle, string $version, string $container_id ): void {
		self::ensure_optional_script_handles();

		if ( ! self::is_available() ) {
			return;
		}

		$boot_asset = self::get_gutenberg_boot_asset();
		if ( ! is_array( $boot_asset ) ) {
			return;
		}

		$boot_deps = (array) ( $boot_asset['dependencies'] ?? array() );
		self::merge_script_dependencies( $script_handle, $boot_deps );
		self::enqueue_boot_styles( $boot_deps, $version );
		self::enqueue_boot_runtime( $script_handle, $version, $container_id );
		self::$enqueued_containers[ $container_id ] = true;
	}

	/**
	 * Render an admin page as a full-page Boot app with no wp-admin chrome.
	 *
	 * Call before `admin_init` (for example on `admin_menu`, next to
	 * add_submenu_page()). The page renders from `admin_init` and exits, so
	 * its menu page callback never runs. The shell still fires the
	 * admin-header.php / admin-footer.php hooks, so the plugin's
	 * `admin_enqueue_scripts` handler enqueues the app and calls self::enqueue()
	 * as on a normal admin page. When Boot is unavailable the page falls back
	 * to the normal wp-admin screen.
	 *
	 * @param string                                                            $page_slug    Admin page slug (`?page=…`).
	 * @param string                                                            $parent_file  Menu parent file, e.g. `index.php`.
	 * @param string                                                            $container_id Mount node id shared with mountSettingsPage().
	 * @param string                                                            $capability   Capability required to view the page.
	 * @param array{dashboard_link?: string, mode?: string, query_arg?: string} $args         Optional. `dashboard_link` for the back link (defaults to the Dashboard; app mode ignores it); `mode` is self::FULL_PAGE_MODE_SIDEBAR (default), self::FULL_PAGE_MODE_TOPBAR or self::FULL_PAGE_MODE_APP; `query_arg` renders the full page only when that query var is in the URL and not empty, and the menu page callback renders the page in the wp-admin chrome otherwise.
	 */
	public static function register_full_page(
		string $page_slug,
		string $parent_file,
		string $container_id,
		string $capability,
		array $args = array()
	): void {
		self::$full_pages[ $page_slug ] = array(
			'page_slug'      => $page_slug,
			'parent_file'    => $parent_file,
			'container_id'   => $container_id,
			'capability'     => $capability,
			'dashboard_link' => (string) ( $args['dashboard_link'] ?? '' ),
			'mode'           => in_array( $args['mode'] ?? '', array( self::FULL_PAGE_MODE_TOPBAR, self::FULL_PAGE_MODE_APP ), true ) ? $args['mode'] : self::FULL_PAGE_MODE_SIDEBAR,
			'query_arg'      => (string) ( $args['query_arg'] ?? '' ),
		);

		if ( false === has_action( 'admin_init', array( self::class, 'maybe_render_full_page' ) ) ) {
			add_action( 'admin_init', array( self::class, 'maybe_render_full_page' ), self::FULL_PAGE_INTERCEPT_PRIORITY );
		}
	}

	/**
	 * Full-page registration matching an admin request, or null.
	 *
	 * Only the page's own menu URL (`{parent_file}?page=…` or
	 * `admin.php?page=…`) matches, so admin-post.php, admin-ajax.php, and
	 * other entry points that fire `admin_init` never render the shell. A
	 * registration with a `query_arg` also needs that query var, not empty.
	 *
	 * @param string               $pagenow Current admin file, e.g. `index.php`.
	 * @param array<string, mixed> $query   Request query vars.
	 * @return array{page_slug: string, parent_file: string, container_id: string, capability: string, dashboard_link: string, mode: string, query_arg: string}|null
	 */
	public static function get_full_page_for_request( string $pagenow, array $query ): ?array {
		$page = isset( $query['page'] ) && is_string( $query['page'] ) ? $query['page'] : '';
		if ( '' === $page || ! isset( self::$full_pages[ $page ] ) ) {
			return null;
		}

		$config = self::$full_pages[ $page ];
		if ( $pagenow !== $config['parent_file'] && 'admin.php' !== $pagenow ) {
			return null;
		}

		$query_arg = $config['query_arg'];
		if ( '' !== $query_arg && ( ! isset( $query[ $query_arg ] ) || ! is_string( $query[ $query_arg ] ) || '' === $query[ $query_arg ] ) ) {
			return null;
		}

		return $config;
	}

	/**
	 * Render a registered full-page app and exit.
	 *
	 * @hook admin_init 1000
	 */
	public static function maybe_render_full_page(): void {
		if ( wp_doing_ajax() ) {
			return;
		}

		global $pagenow;
		// phpcs:disable WordPress.Security.NonceVerification.Recommended -- Reading query vars for menu routing only.
		$page      = isset( $_GET['page'] ) ? sanitize_key( wp_unslash( $_GET['page'] ) ) : '';
		$query     = array( 'page' => $page );
		$query_arg = self::$full_pages[ $page ]['query_arg'] ?? '';
		if ( '' !== $query_arg && isset( $_GET[ $query_arg ] ) && is_string( $_GET[ $query_arg ] ) ) {
			$query[ $query_arg ] = sanitize_text_field( wp_unslash( $_GET[ $query_arg ] ) );
		}
		// phpcs:enable WordPress.Security.NonceVerification.Recommended
		$config = self::get_full_page_for_request( (string) $pagenow, $query );
		if ( null === $config || ! self::is_available() ) {
			return;
		}

		// The shell renders outside the menu page callback, so it checks
		// access itself instead of relying on that flow.
		if ( ! is_user_logged_in() ) {
			auth_redirect();
		}
		if ( ! current_user_can( $config['capability'] ) ) {
			wp_die(
				esc_html__( 'Sorry, you are not allowed to access this page.', 'prc-shared' ),
				403
			);
		}

		self::render_full_page( $config );
		exit;
	}

	/**
	 * Whether the given container is rendering as a full-page app this request.
	 *
	 * @param string $container_id Mount node id.
	 */
	public static function is_full_page_container( string $container_id ): bool {
		return self::$active_full_page_container === $container_id;
	}

	/**
	 * Print the full-page HTML shell.
	 *
	 * Gutenberg's site-editor-v2 page.php minus its asset list, plus the hooks
	 * admin-header.php and admin-footer.php fire, so shared handles registered
	 * on `admin_enqueue_scripts` exist. No admin menu or admin bar is printed.
	 *
	 * @param array{page_slug: string, parent_file: string, container_id: string, capability: string, dashboard_link: string, mode: string, query_arg: string} $config Registration.
	 */
	private static function render_full_page( array $config ): void {
		global $hook_suffix;

		$page_hook = get_plugin_page_hook( $config['page_slug'], $config['parent_file'] );
		// phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited -- admin-header.php sets this for admin_head-{$hook_suffix}; the shell replaces admin-header.php.
		$hook_suffix = $page_hook ? $page_hook : $config['page_slug'];
		set_current_screen( $hook_suffix );

		remove_action( 'admin_head', 'wp_admin_bar_header' );
		$is_topbar  = self::FULL_PAGE_MODE_TOPBAR === $config['mode'];
		$has_topbar = self::FULL_PAGE_MODE_APP !== $config['mode'];

		// Drop assets other plugins queued during admin_init; they expect the
		// wp-admin layout this shell does not render.
		foreach ( wp_scripts()->queue as $script ) {
			wp_dequeue_script( $script );
		}
		foreach ( wp_styles()->queue as $style ) {
			wp_dequeue_style( $style );
		}

		self::$active_full_page_container = $config['container_id'];

		$title = get_admin_page_title();
		?>
<!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title><?php echo esc_html( wp_strip_all_tags( $title ) ); ?></title>
		<?php
		// Admin scripts read these globals at load time (for example `pagenow`).
		wp_print_inline_script_tag( self::get_admin_globals_script( $hook_suffix ) );

		// Callbacks may echo markup here (the VIP mu-plugins print a <style>
		// for users who manage plugins). Fired in <head>, as admin-header.php
		// does, that output cannot precede the doctype and force quirks mode.
		/** This action is documented in wp-admin/admin-header.php */
		do_action( 'admin_enqueue_scripts', $hook_suffix );

		// The shell skips the wp-admin stylesheets. `:where()` keeps the admin
		// bar rule overridable, as in Gutenberg's page.php. The topbar stands
		// in for the admin bar, so Boot and app rules that offset by the
		// admin bar height offset by the topbar instead.
		wp_register_style( 'prc-settings-page-full-page', false, array(), defined( 'PRC_SHARED_VERSION' ) ? PRC_SHARED_VERSION : '1.0.0' );
		wp_enqueue_style( 'prc-settings-page-full-page' );
		wp_add_inline_style(
			'prc-settings-page-full-page',
			( $has_topbar ? self::get_topbar_css() : self::get_app_css() ) . '
			:root { --wp-admin--admin-bar--height: 0px; }
			html {
				background: #f1f1f1;
				color: #444;
				font-family: -apple-system, system-ui, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif;
				font-size: 13px;
				line-height: 1.4em;
			}
			body { margin: 0; }
			:where(#wpadminbar) { display: none; }'
		);

		/** This action is documented in wp-admin/admin-header.php */
		do_action( "admin_print_styles-{$hook_suffix}" ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores
		/** This action is documented in wp-admin/admin-header.php */
		do_action( 'admin_print_styles' );
		/** This action is documented in wp-admin/admin-header.php */
		do_action( "admin_print_scripts-{$hook_suffix}" ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores
		/** This action is documented in wp-admin/admin-header.php */
		do_action( 'admin_print_scripts' );
		/** This action is documented in wp-admin/admin-header.php */
		do_action( "admin_head-{$hook_suffix}" ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores
		/** This action is documented in wp-admin/admin-header.php */
		do_action( 'admin_head' );
		?>
</head>
<body class="<?php echo esc_attr( 'prc-settings-page-full-page prc-settings-page-full-page--' . $config['page_slug'] . ( $is_topbar ? ' ' . self::TOPBAR_BODY_CLASS : '' ) . ' no-js' ); ?>">
		<?php wp_print_inline_script_tag( "document.body.className = document.body.className.replace( 'no-js', 'js' );" ); ?>
	<noscript>
		<div style="margin: 20px;">
			<h1><?php echo esc_html( wp_strip_all_tags( $title ) ); ?></h1>
			<p><?php esc_html_e( 'This screen requires JavaScript. Enable JavaScript in your browser settings and reload the page.', 'prc-shared' ); ?></p>
		</div>
	</noscript>
		<?php
		// Core renders the admin bar from `in_admin_header`. It stays hidden, but
		// footer scripts that fill in its nodes (such as ElasticPress's status
		// indicator) need the markup.
		wp_admin_bar_render();
		?>
		<?php if ( $has_topbar ) : ?>
	<header class="prc-settings-page-full-page__topbar">
		<a href="<?php echo esc_url( self::get_full_page_dashboard_link( $config ) ); ?>">
			<span aria-hidden="true"><?php echo is_rtl() ? '→' : '←'; ?></span>
			<span class="prc-settings-page-full-page__topbar-label"><?php /* translators: Back link from a full-page app to the wp-admin Dashboard. */ esc_html_e( 'Dashboard', 'prc-shared' ); ?></span>
		</a>
	</header>
		<?php endif; ?>
	<div id="<?php echo esc_attr( $config['container_id'] ); ?>" class="boot-layout-container" style="position: relative; height: calc(100vh - var(--wp-admin--admin-bar--height)); box-sizing: border-box;"></div>
		<?php
		/** This action is documented in wp-admin/admin-footer.php */
		do_action( 'admin_footer', '' );
		/** This action is documented in wp-admin/admin-footer.php */
		do_action( "admin_print_footer_scripts-{$hook_suffix}" ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores
		/** This action is documented in wp-admin/admin-footer.php */
		do_action( 'admin_print_footer_scripts' );
		/** This action is documented in wp-admin/admin-footer.php */
		do_action( "admin_footer-{$hook_suffix}" ); // phpcs:ignore WordPress.NamingConventions.ValidHookName.UseUnderscores
		?>
</body>
</html>
		<?php
	}

	/**
	 * Register optional handles that a settings bundle may still list.
	 *
	 * @return void
	 */
	public static function ensure_optional_script_handles(): void {
		if ( wp_script_is( 'firebase', 'registered' ) ) {
			return;
		}

		$version = defined( 'PRC_SHARED_VERSION' ) ? PRC_SHARED_VERSION : '1.0.0';
		wp_register_script( 'firebase', false, array(), $version, true );
	}

	/**
	 * Path to Gutenberg's generated @wordpress/boot asset file.
	 */
	public static function get_gutenberg_boot_asset_path(): string {
		return dirname( PRC_SHARED_DIR ) . '/gutenberg/build/modules/boot/index.min.asset.php';
	}

	/**
	 * Gutenberg boot asset.php payload, or null when missing.
	 *
	 * @return array<string, mixed>|null
	 */
	public static function get_gutenberg_boot_asset(): ?array {
		$path = self::get_gutenberg_boot_asset_path();
		if ( ! file_exists( $path ) ) {
			return null;
		}

		$asset = include $path;
		return is_array( $asset ) ? $asset : null;
	}

	/**
	 * Built ESM stage module path.
	 */
	public static function get_content_module_path(): string {
		return PRC_SHARED_DIR . '/includes/scripts/build/@prc/components/boot/content.js';
	}

	/**
	 * Built dummy page loader path.
	 */
	public static function get_loader_module_path(): string {
		return PRC_SHARED_DIR . '/includes/scripts/build/@prc/components/boot/loader.js';
	}

	/**
	 * Merge Boot classic-script deps onto an already-registered handle.
	 *
	 * @param string   $handle Script handle.
	 * @param string[] $extra  Extra dependency handles.
	 */
	private static function merge_script_dependencies( string $handle, array $extra ): void {
		$scripts = wp_scripts();
		if ( ! isset( $scripts->registered[ $handle ] ) ) {
			return;
		}

		$scripts->registered[ $handle ]->deps = array_values(
			array_unique(
				array_merge(
					(array) $scripts->registered[ $handle ]->deps,
					$extra
				)
			)
		);
	}

	/**
	 * Enqueue Boot's registered styles as a prerequisites stylesheet.
	 *
	 * @param string[] $boot_deps Boot asset script handles (some are also styles).
	 * @param string   $version   Asset version.
	 */
	private static function enqueue_boot_styles( array $boot_deps, string $version ): void {
		$style_dependencies = array_values(
			array_filter(
				$boot_deps,
				static function ( $handle ): bool {
					return is_string( $handle ) && wp_style_is( $handle, 'registered' );
				}
			)
		);

		wp_register_style( 'prc-settings-page-boot', false, $style_dependencies, $version );
		wp_enqueue_style( 'prc-settings-page-boot' );
	}

	/**
	 * Register the shared stage module and start initSinglePage.
	 *
	 * @param string $script_handle Classic settings script handle.
	 * @param string $version       Asset version.
	 * @param string $container_id  Mount node id.
	 */
	private static function enqueue_boot_runtime( string $script_handle, string $version, string $container_id ): void {
		wp_register_script_module(
			self::CONTENT_MODULE_ID,
			plugins_url( 'includes/scripts/build/@prc/components/boot/content.js', PRC_SHARED_FILE ),
			array(),
			$version
		);

		$routes = array(
			array(
				'path'           => '/',
				'content_module' => self::CONTENT_MODULE_ID,
			),
		);

		wp_add_inline_script(
			$script_handle,
			self::get_boot_start_script( $container_id, $routes, self::get_dashboard_link( $container_id ) )
		);

		$boot_dependencies = array(
			array(
				'import' => 'static',
				'id'     => '@wordpress/boot',
			),
			array(
				'import' => 'dynamic',
				'id'     => self::CONTENT_MODULE_ID,
			),
		);

		wp_register_script_module(
			self::PAGE_MODULE_ID,
			plugins_url( 'includes/scripts/build/@prc/components/boot/loader.js', PRC_SHARED_FILE ),
			$boot_dependencies,
			$version
		);
		wp_enqueue_script_module( self::PAGE_MODULE_ID );
	}

	/**
	 * Inline script that starts Boot once the DOM is ready.
	 *
	 * A dashboard link selects full-page init(), which renders the Boot
	 * sidebar and its back button. Without one, initSinglePage() renders
	 * the app alone (in the wp-admin chrome, under the topbar, or in app mode).
	 *
	 * @param string                           $container_id   Mount node id.
	 * @param array<int, array<string, mixed>> $routes         Boot route definitions.
	 * @param string|null                      $dashboard_link Back button URL for full-page mode.
	 */
	public static function get_boot_start_script( string $container_id, array $routes, ?string $dashboard_link = null ): string {
		$flags   = JSON_HEX_TAG | JSON_UNESCAPED_SLASHES;
		$options = array(
			'mountId'     => $container_id,
			'routes'      => $routes,
			'initModules' => array(),
		);
		$method  = 'initSinglePage';
		if ( null !== $dashboard_link ) {
			$options['dashboardLink'] = $dashboard_link;
			$method                   = 'init';
		}

		$init_js_function = <<<'JS'
		( method, options ) => {
			const run = async () => {
				const mod = await import( "@wordpress/boot" );
				mod[ method ]( options );
			};
			if ( document.readyState === "loading" ) {
				document.addEventListener( "DOMContentLoaded", run );
			} else {
				run();
			}
		}
		JS;

		return sprintf(
			'( %s )( %s, %s );',
			$init_js_function,
			wp_json_encode( $method, $flags ),
			wp_json_encode( $options, $flags )
		);
	}

	/**
	 * Boot sidebar back-button URL when the container renders as a sidebar
	 * full page, else null.
	 *
	 * @param string $container_id Mount node id.
	 */
	private static function get_dashboard_link( string $container_id ): ?string {
		if ( ! self::is_full_page_container( $container_id ) ) {
			return null;
		}
		foreach ( self::$full_pages as $config ) {
			if ( $config['container_id'] === $container_id ) {
				return self::FULL_PAGE_MODE_SIDEBAR === $config['mode'] ? self::get_full_page_dashboard_link( $config ) : null;
			}
		}
		return null;
	}

	/**
	 * Back link URL for a full-page registration.
	 *
	 * @param array{dashboard_link: string} $config Registration.
	 */
	private static function get_full_page_dashboard_link( array $config ): string {
		return '' !== $config['dashboard_link'] ? $config['dashboard_link'] : admin_url( '/' );
	}

	/**
	 * The JS globals wp-admin/admin-header.php prints, which admin scripts
	 * expect: `addLoadEvent`, `ajaxurl`, `pagenow`, `typenow`, `adminpage`,
	 * `thousandsSeparator`, `decimalPoint` and `isRtl`.
	 *
	 * @param string $hook_suffix Admin page hook suffix.
	 */
	public static function get_admin_globals_script( string $hook_suffix ): string {
		global $wp_locale;

		$screen = get_current_screen();
		return sprintf(
			"addLoadEvent = function(func){if(typeof jQuery!=='undefined')jQuery(function(){func();});else if(typeof wpOnload!=='function'){wpOnload=func;}else{var oldonload=wpOnload;wpOnload=function(){oldonload();func();}}};
var ajaxurl = '%s',
	pagenow = '%s',
	typenow = '%s',
	adminpage = '%s',
	thousandsSeparator = '%s',
	decimalPoint = '%s',
	isRtl = %d;",
			esc_js( admin_url( 'admin-ajax.php', 'relative' ) ),
			esc_js( $screen ? $screen->id : $hook_suffix ),
			esc_js( $screen ? $screen->post_type : '' ),
			esc_js( (string) preg_replace( '/[^a-z0-9_-]+/i', '-', $hook_suffix ) ),
			esc_js( $wp_locale->number_format['thousands_sep'] ),
			esc_js( $wp_locale->number_format['decimal_point'] ),
			(int) is_rtl()
		);
	}

	/**
	 * App mode layout rules. Boot's single-page surfaces stick 32px down with
	 * a margin, and its stage is fixed 46px down at 782px and below, both to
	 * clear an admin bar this shell hides. The app fills the viewport instead.
	 * Gutenberg hashes these class names, so the selectors match their stable
	 * suffixes.
	 */
	public static function get_app_css(): string {
		return '
			.boot-layout-container [class*="layout-single-page"] [class*="__surfaces"] { position: static; margin: 0; height: 100vh; }
			.boot-layout-container [class*="layout-single-page"] [class*="__stage"] { position: static; top: 0; height: 100vh; border-radius: 0; }';
	}

	/**
	 * Top bar style, visibility and offset rules. The bar shows when the body
	 * has TOPBAR_BODY_CLASS, and on narrow screens, where Boot hides its
	 * sidebar and its back button with it.
	 */
	public static function get_topbar_css(): string {
		$topbar = 'body.' . self::TOPBAR_BODY_CLASS;
		return sprintf(
			'.prc-settings-page-full-page__topbar { display: none; }
			.prc-settings-page-full-page__topbar {
				box-sizing: border-box;
				align-items: center;
				gap: 16px;
				height: var(--wp-admin--admin-bar--height);
				padding: 0 16px;
				background: #1e1e1e;
				color: #f0f0f0;
			}
			.prc-settings-page-full-page__topbar a {
				color: inherit;
				font-weight: 500;
				text-decoration: none;
			}
			.prc-settings-page-full-page__topbar a:hover,
			.prc-settings-page-full-page__topbar a:focus { color: #fff; text-decoration: underline; }
			%1$s { --wp-admin--admin-bar--height: %2$dpx; }
			%1$s .prc-settings-page-full-page__topbar { display: flex; }
			%1$s .boot-layout-container [class*="__layout"] > [class*="__sidebar"] { display: none; }
			@media (max-width: %3$dpx) {
				body.prc-settings-page-full-page { --wp-admin--admin-bar--height: %4$dpx; }
				body.prc-settings-page-full-page .prc-settings-page-full-page__topbar { display: flex; }
			}',
			$topbar,
			self::TOPBAR_HEIGHT,
			self::BOOT_MOBILE_MAX_WIDTH,
			self::TOPBAR_HEIGHT_MOBILE
		);
	}

	/**
	 * Critical Boot layout CSS. Copied from Gutenberg's generated page-wp-admin.php.
	 */
	private static function print_boot_layout_styles(): void {
		echo '<style>
			#wpwrap { overflow-y: auto; }
			body { background: #fff; }
			#wpcontent { padding-inline-start: 0; }
			#wpbody-content { padding-bottom: 0; }
			#wpbody-content > div:not(.boot-layout-container):not(#screen-meta) { display: none; }
			#wpfooter { display: none; }
			.a11y-speak-region { inset-inline-start: -1px; top: -1px; }
			ul#adminmenu a.wp-has-current-submenu::after,
			ul#adminmenu > li.current > a.current::after { border-inline-end-color: #fff; }
			.media-frame select.attachment-filters:last-of-type { width: auto; max-width: 100%; }
			@media (min-width: 782px) {
				#wpwrap { overflow-y: initial; }
			}
		</style>';
	}
}
