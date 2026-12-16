<?php
/**
 * Shared first-party and third-party script registration.
 *
 * @package PRC\Platform
 */

namespace PRC\Platform;

/**
 * Registers and enqueues `@prc/*` and third-party script handles.
 */
class Scripts {
	/**
	 * REST endpoints registered by first-party components.
	 *
	 * @var array
	 */
	public static $rest_endpoints = array();

	/**
	 * Style dependencies of first-party handles. Handles not listed have none.
	 *
	 * @var array<string, string[]>
	 */
	const FIRST_PARTY_STYLE_DEPS = array(
		'prc-admin-shell' => array( 'wp-components', 'wp-theme' ),
	);

	/**
	 * Constructor.
	 *
	 * @param mixed $loader Loader.
	 */
	public function __construct( $loader = null ) {
		if ( null !== $loader ) {
			// Initialize component rest endpoints.
			$loader->add_action( 'init', $this, 'init_component_rest_endpoints' );
			// Localize the platform info for the react script.
			$loader->add_action( 'admin_enqueue_scripts', $this, 'localize_platform_info', 0 );
			$loader->add_action( 'wp_enqueue_scripts', $this, 'localize_platform_info', 0 );
			// Enqueue scripts in the frontend.
			$loader->add_action( 'wp_enqueue_scripts', $this, 'init_first_party_scripts', 0 );
			$loader->add_action( 'wp_enqueue_scripts', $this, 'init_third_party_scripts', 0 );
			// Enqueue styles in the frontend.
			$loader->add_action( 'wp_enqueue_scripts', $this, 'init_third_party_styles', 0 );
			// Enqueue scripts in the admin area.
			$loader->add_action( 'admin_enqueue_scripts', $this, 'init_first_party_scripts', 0 );
			$loader->add_action( 'admin_enqueue_scripts', $this, 'init_third_party_scripts', 0 );
			// Register first-party handles on init so later enqueue calls find them.
			$loader->add_action( 'init', $this, 'init_first_party_scripts', 20 );
			// Always load @prc/icons (replaces Icon_Loader::enqueue_icon_loader).
			// enqueue_block_assets is the Gutenberg iframe path. enqueue_block_editor_assets
			// covers the outer admin frame. Register-before-enqueue inside the callback
			// so the isolated WP_Styles instance used for __unstableResolvedAssets has
			// the prc-icons handle.
			$loader->add_action( 'admin_enqueue_scripts', $this, 'enqueue_prc_icons_everywhere', 10 );
			$loader->add_action( 'enqueue_block_assets', $this, 'enqueue_prc_icons_everywhere', 10 );
			$loader->add_action( 'enqueue_block_editor_assets', $this, 'enqueue_prc_icons_everywhere', 10 );
		}
	}

	/**
	 * Localize the platform info for the react script.
	 * Makes available everywhere siteUrl base, environment type, version, and release name.
	 * Accessible via window.prcPlatform.
	 *
	 * Example:
	 * window.prcPlatform.siteUrl = 'https://alpha.pewresearch.org/pewresearch-org'
	 * window.prcPlatform.envType = 'production' | 'development' | 'local' | 'staging'
	 * window.prcPlatform.version = '1.0.0'
	 * window.prcPlatform.releaseName = 'Release Name'
	 * window.prcPlatform.presenceApiEnabled = true | false
	 * window.prcPlatform.siteId = 20 // current multisite blog ID
	 *
	 * `siteId` is the current blog ID (`get_current_blog_id()`). Editor AI
	 * flows inject it as `site_id` via `useAISuggest` so site-scoped abilities
	 * run against the blog the editor is on (not only the content-site default).
	 * Explicit `site_id` / `blog_id` in ability input still wins.
	 *
	 * `presenceApiEnabled` reflects `wp_presence_is_available()` and is
	 * consumed by `@prc/hooks` (`useDeclarePresence`) to gracefully degrade when
	 * the Presence API plugin is not loaded on the site, its table is missing, or
	 * recording is switched off (writes fail in those cases). We detect the plugin
	 * from the outside rather than patching it directly because `presence-api`
	 * is upstream-maintained and we don't want to carry a local diff against it.
	 * Without this signal, the declarer hook would POST `/wp-presence/v1/presence`
	 * on a 30 second interval and trip on `rest_no_route` errors.
	 *
	 * **Temporary:** `presenceApiEnabled` is a short-term bridge. Plan to remove
	 * it once Presence is wired more deeply into the platform (e.g. a single
	 * canonical integration surface or core-backed presence) so consumers no
	 * longer need a separate opt-in signal on `window.prcPlatform`.
	 *
	 * @hook wp_enqueue_scripts
	 *
	 * @return void
	 */
	public function localize_platform_info(): void {
		$version      = defined( 'PRC_PLATFORM_VERSION' ) ? \PRC_PLATFORM_VERSION : '1.0.0';
		$release_name = defined( 'PRC_PLATFORM_RELEASE_NAME' ) ? \PRC_PLATFORM_RELEASE_NAME : '';
		wp_localize_script(
			'react', // We bind this to react which is effectively enqueued everywhere.
			'prcPlatform',
			array(
				'siteUrl'            => get_site_url(),
				'envType'            => wp_get_environment_type(),
				'version'            => $version,
				'releaseName'        => $release_name,
				'presenceApiEnabled' => function_exists( 'wp_presence_is_available' ) && wp_presence_is_available(),
				'siteId'             => get_current_blog_id(),
			)
		);
	}

	/**
	 * Register first party scripts.
	 * Fires early, on wp_enqueue_scripts.
	 *
	 * @return void
	 */
	public function init_first_party_scripts() {
		// Get all folders in the blocks directory as an array.
		$directories = glob( plugin_dir_path( __FILE__ ) . 'build/@prc/*', GLOB_ONLYDIR );
		foreach ( $directories as $dir ) {
			$asset_file  = include $dir . '/index.asset.php';
			$script_name = basename( $dir );
			$script_slug = 'prc-' . $script_name;
			$script_src  = plugin_dir_url( __FILE__ ) . 'build/@prc/' . $script_name . '/index.js';

			wp_register_script(
				$script_slug,
				$script_src,
				$asset_file['dependencies'],
				$asset_file['version'],
				true
			);

			$style_path = $dir . '/style-index.css';
			if ( file_exists( $style_path ) ) {
				wp_register_style(
					$script_slug,
					plugin_dir_url( __FILE__ ) . 'build/@prc/' . $script_name . '/style-index.css',
					self::FIRST_PARTY_STYLE_DEPS[ $script_slug ] ?? array(),
					$asset_file['version']
				);
			}
		}
	}

	/**
	 * Enqueue the shared @prc/icons bundle on every screen that loads block/editor assets.
	 * Replaces the former Icon_Loader class (admin_enqueue_scripts + enqueue_block_assets).
	 *
	 * Gutenberg collects canvas iframe styles by firing `enqueue_block_assets` on a
	 * fresh `WP_Styles` instance (`__unstableResolvedAssets`). Handles registered
	 * only on `admin_enqueue_scripts` are missing there, so register first.
	 *
	 * @hook enqueue_block_assets
	 * @hook enqueue_block_editor_assets
	 * @hook admin_enqueue_scripts
	 *
	 * @return void
	 */
	public function enqueue_prc_icons_everywhere(): void {
		if ( ! wp_script_is( 'prc-icons', 'registered' ) || ! wp_style_is( 'prc-icons', 'registered' ) ) {
			$this->init_first_party_scripts();
		}
		wp_enqueue_script( 'prc-icons' );
		wp_enqueue_style( 'prc-icons' );
	}

	/**
	 * Register third party scripts.
	 * Fires early, on wp_enqueue_scripts.
	 *
	 * Skips handles that another plugin already registered (e.g. prc-legacy-content
	 * registers `d3` as D3 v3.5 for classic interactives). Overwriting that handle
	 * with the modern third-party build left free-global consumers either unbound
	 * or pointed at a wiped `window.d3 = {}` export.
	 *
	 * @return void
	 */
	public function init_third_party_scripts() {
		$directories = glob( plugin_dir_path( __FILE__ ) . 'build/third-party/*', GLOB_ONLYDIR );
		foreach ( $directories as $dir ) {
			$asset_file  = include $dir . '/index.asset.php';
			$script_name = basename( $dir );
			$script_slug = $script_name;
			$script_src  = plugin_dir_url( __FILE__ ) . 'build/third-party/' . $script_name . '/index.js';

			// Check if index.js file exists and register it if it does.
			if ( file_exists( $dir . '/index.js' ) && ! wp_script_is( $script_slug, 'registered' ) ) {
				wp_register_script(
					$script_slug,
					$script_src,
					$asset_file['dependencies'],
					$asset_file['version'],
					true
				);
			}
		}
	}

	/**
	 * Register third party styles.
	 * Fires early, on wp_enqueue_scripts.
	 *
	 * @return void
	 */
	public function init_third_party_styles() {
		$directories = glob( plugin_dir_path( __FILE__ ) . 'build/third-party/*', GLOB_ONLYDIR );
		foreach ( $directories as $dir ) {
			$asset_file = include $dir . '/index.asset.php';
			$style_name = basename( $dir );
			$style_slug = $style_name;
			$style_src  = plugin_dir_url( __FILE__ ) . 'build/third-party/' . $style_name . '/style-index.css';

			// Check if style-index.css file exists and register it if it does.
			if ( file_exists( $dir . '/style-index.css' ) ) {
				$style = wp_register_style(
					$style_slug,
					$style_src,
					array(),
					$asset_file['version'],
					'screen'
				);
			}
		}
	}

	/**
	 * If a component has a class-wp-rest-api.php file, require it and add the endpoint to the rest_endpoints array.
	 */
	public function init_component_rest_endpoints() {
		$directories = glob( plugin_dir_path( __FILE__ ) . 'src/@prc/components/*', GLOB_ONLYDIR );
		foreach ( $directories as $dir ) {
			if ( file_exists( $dir . '/class-wp-rest-api.php' ) ) {
				require_once $dir . '/class-wp-rest-api.php';
				$namespace              = str_replace( '-', '_', basename( $dir ) );
				$class_name             = 'Rest_API_Endpoint';
				$full_class_name        = 'PRC\Platform\Scripts\\' . $namespace . '\\' . $class_name;
				$endpoint               = new $full_class_name();
				self::$rest_endpoints[] = $endpoint->get_endpoint();
			}
		}
	}
}
