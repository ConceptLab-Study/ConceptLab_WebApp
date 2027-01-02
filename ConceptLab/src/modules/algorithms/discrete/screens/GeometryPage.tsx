import { DiscretePage } from '../DiscretePage';
import { GEO_METHODS } from '../geometry';

export function GeometryPage() {
  return <DiscretePage title="Geometry basics" intro="Computational geometry on whole-number points, drawn on a small grid and worked step by step: whether two segments cross, the area of a polygon, the convex hull, whether a point is inside a polygon, the line through two points and the distance to it, triangle kinds, convexity, and counting whole-number points with Pick's theorem. All tests use whole-number cross products, so there is no rounding." methods={GEO_METHODS} emptyText="No points" />;
}
