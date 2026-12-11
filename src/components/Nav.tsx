/**
 * Navigation: schwebende Tab-Bar (iPhone) bzw. Seitenleiste (iPad/PC).
 */
import { NavLink, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CalendarBlank, ClockCounterClockwise, GearSix, House, Record, Stack, type Icon,
} from '@phosphor-icons/react';
import s from './Nav.module.css';

interface Item { to: string; key: string; icon: Icon; center?: boolean }

const ITEMS: Item[] = [
  { to: '/', key: 'home', icon: House },
  { to: '/calendar', key: 'calendar', icon: CalendarBlank },
  { to: '/train', key: 'train', icon: Record, center: true },
  { to: '/workouts', key: 'workouts', icon: Stack },
  { to: '/history', key: 'history', icon: ClockCounterClockwise },
];

function isActive(path: string, to: string) {
  if (to === '/') return path === '/' || path === '/rules';
  return path === to || path.startsWith(to + '/');
}

export function TabBar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  return (
    <nav className={s.tabbar} aria-label="Navigation">
      {ITEMS.map((it) => {
        const active = isActive(pathname, it.to);
        const I = it.icon;
        return (
          <NavLink key={it.to} to={it.to} className={`${s.tab} ${active ? s.active : ''} ${it.center ? s.center : ''}`} aria-current={active ? 'page' : undefined}>
            <span className={s.tabIcon}>
              <I size={it.center ? 28 : 24} weight={active ? 'fill' : 'regular'} />
            </span>
            <span className={s.tabLabel}>{t(`tabs.${it.key}`)}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

export function Sidebar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const all = [...ITEMS, { to: '/settings', key: 'settings', icon: GearSix }];
  return (
    <nav className={s.sidebar} aria-label="Navigation">
      <div className={s.brand}>
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width={28} height={28} />
        <span>Momentum</span>
      </div>
      {all.map((it) => {
        const active = isActive(pathname, it.to);
        const I = it.icon;
        return (
          <NavLink key={it.to} to={it.to} className={`${s.sideItem} ${active ? s.sideActive : ''}`} aria-current={active ? 'page' : undefined}>
            <I size={22} weight={active ? 'fill' : 'regular'} />
            <span>{t(`tabs.${it.key}`)}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
