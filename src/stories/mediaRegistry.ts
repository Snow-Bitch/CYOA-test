import courtyardImg from '../assets/images/scene_archive_courtyard_1796623678617.jpg';
import orreryImg from '../assets/images/scene_brass_orrery_1796623679876.jpg';
import stairwellImg from '../assets/images/scene_stairwell_lantern_1796623679650.jpg';

/**
 * Media registry maps short asset keys (e.g. "courtyard") to bundled assets.
 * Authors can also drop image files into `public/stories/images/` and reference
 * them directly as `/stories/images/filename.jpg`.
 */
export const mediaRegistry: Record<string, string> = {
  courtyard: courtyardImg,
  orrery: orreryImg,
  stairwell: stairwellImg,
};
