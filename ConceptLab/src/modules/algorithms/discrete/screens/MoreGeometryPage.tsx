import { DiscretePage } from '../DiscretePage';
import { GEO2_METHODS } from '../geometry-more';

export function MoreGeometryPage() {
  return <DiscretePage title="More geometry" intro="Six more geometry topics on whole-number points, drawn on a grid: the closest pair and the farthest pair, the circle through three points, how two circles meet, the balance point (centroid) of a polygon, and a line sweep that counts crossings of horizontal and vertical segments." methods={GEO2_METHODS} emptyText="No points" />;
}
