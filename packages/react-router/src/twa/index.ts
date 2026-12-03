/**
 * `@softistx/alxia-react-router/twa`: the server's side of a Trusted Web
 * Activity, `/.well-known/assetlinks.json` served from config. It imports
 * `@softistx/alxia` only, so keep it out of the page and the worker.
 */
export {
	ASSET_LINKS_PATH,
	type AssetLinks,
	type AssetLinksConfig,
	AssetLinksError,
	assetLinks,
	assetLinksDocument,
	assetLinksResponse,
	FINGERPRINT_PATTERN,
} from './asset-links';
