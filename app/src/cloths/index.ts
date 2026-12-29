/**
 * Static cloth registration manifest.
 * Generated cloths are registered here alongside the hand-crafted _template cloth.
 */

import { registerCloth } from '../host/registry';
import { templateCloth } from './_template';
import { demo_socialCloth } from './demo_social';
import { qqCloth } from './qq';
import { playgroundCloth } from './playground';

registerCloth(templateCloth);
registerCloth(demo_socialCloth);
registerCloth(qqCloth);
registerCloth(playgroundCloth);
