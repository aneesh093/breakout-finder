// Stock lists for search and names in the app, by market
import universe from './universe';
import universeUs from './universe-us';
import type { Market } from './market';

export const LISTS: Record<Market, typeof universe> = { IN: universe, US: universeUs };
export const BY = new Map([...universe, ...universeUs].map((u) => [u[0], u]));
