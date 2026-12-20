/**
 * Static cloth registration manifest.
 * Generated cloths are registered here alongside the hand-crafted _template cloth.
 */

import { registerCloth } from '../host/registry';
import { templateCloth } from './_template';
import { demo_socialCloth } from './demo_social';

registerCloth(templateCloth);
registerCloth(demo_socialCloth);
