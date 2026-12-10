import { clavix } from "../clavix.server";
import { accountPictureLoader } from "../clavix-config.server";

export const loader = accountPictureLoader(clavix);
