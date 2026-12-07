import type { StyleProp, ViewStyle } from 'react-native';
import type { RouteInfo, Vehicle } from '../api';

export type RouteMapProps = {
  route: RouteInfo | null;
  vehicles: Vehicle[];
  selected?: string | null;
  from?: string | null;
  to?: string | null;
  onSelect?: (tripId: string) => void;
  style?: StyleProp<ViewStyle>;
};
