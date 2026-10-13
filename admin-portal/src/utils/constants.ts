import { NavSection } from '../types/navigation.types';
import {
  APP_CONFIG,
  ROUTES,
  STORAGE_KEYS as CONFIG_STORAGE_KEYS,
  ADMIN_NAV_SECTIONS as CONFIG_NAV_SECTIONS,
} from '../app/config';

export const APP_NAME = APP_CONFIG.name;
export const APP_SUBTITLE = APP_CONFIG.subtitle;
export const STORAGE_KEYS = CONFIG_STORAGE_KEYS;
export const ADMIN_ROUTES = ROUTES.ADMIN;
export const ADMIN_NAV_SECTIONS: NavSection[] = CONFIG_NAV_SECTIONS;
