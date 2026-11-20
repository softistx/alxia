/**
 * The client-safe entry, `@softistx/alxia/device`: a User-Agent read into words,
 * a browser, a system and a kind. Pure functions with no import, so a browser
 * bundle takes them without the framework or any Node module.
 */

export type {
	DescribeDeviceOptions,
	DeviceKind,
	ParsedDevice,
} from './request/describe-device';
export {
	describeDevice,
	deviceKind,
	parseDevice,
} from './request/describe-device';
