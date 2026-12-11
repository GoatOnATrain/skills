import {makeProject} from '@canvas-commons/core';

import intro from './scenes/intro?scene';

/** The scenes play in this order. Add each new scene file here. */
export default makeProject({
  scenes: [intro],
});
