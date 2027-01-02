import { DiscretePage } from '../DiscretePage';
import { OS_MORE } from '../os-more';

export function MoreOsPage() {
  return <DiscretePage title="More operating systems" intro="Eight more operating-system topics: three page-replacement rules (Clock, LFU, NRU), Next Fit memory allocation, the buddy system, two kinds of multilevel queue scheduling, and Round Robin when switching between processes costs time." methods={OS_MORE} emptyText="Empty list" />;
}
