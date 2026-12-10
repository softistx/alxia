/**
 * `@softistx/alxia-react-router/media/client`: the page's side of `/media`, a browser
 * upload with progress, abort and typed refusals. It imports nothing and uses
 * only browser APIs (`XMLHttpRequest`), so it is safe in the client bundle.
 */
export { MediaUploadError, type MediaUploadReason, reasonOf } from './error';
export { ACCOUNT_PICTURE_PATH, accountPictureUrl } from './picture';
export {
	type MediaUploadResult,
	type UploadMediaOptions,
	uploadMedia,
} from './upload';
