import * as xb from 'xrblocks';

import {LineageGroveApp} from './scene/LineageGroveApp.ts';

function start() {
  const options = new xb.Options();
  options.enableReticles();
  options.enableHands();
  options.hands.visualization = true;
  options.setAppTitle('Lineage Grove: Harps of God');
  options.setAppDescription(
    'Explore interactive 3D family trees across generational forest booths while Non-Person Entities acquire the Harps of God.'
  );

  xb.add(new LineageGroveApp());
  void xb.init(options);
}

document.addEventListener('DOMContentLoaded', start);
