import { Icon, type IconName } from '../components/Icon';
import { useRoute } from './router';

interface Tab {
  path: string;
  label: string;
  icon: IconName;
  /** Other sections that belong to this tab. */
  sections?: readonly string[];
}

const TABS: readonly Tab[] = [
  { path: '/today', label: 'Today', icon: 'utensils', sections: ['/weight', '/log', '/food'] },
  { path: '/products', label: 'Products', icon: 'package' },
  { path: '/workout', label: 'Workout', icon: 'dumbbell', sections: ['/exercises'] },
  { path: '/insights', label: 'Insights', icon: 'chart' },
  { path: '/settings', label: 'Settings', icon: 'settings', sections: ['/goals'] },
];

export function BottomNav() {
  const { path } = useRoute();
  return (
    <nav className="bottom-nav" aria-label="Main">
      <ul>
        {TABS.map((tab) => {
          const active = [tab.path, ...(tab.sections ?? [])].some(
            (section) => path === section || path.startsWith(`${section}/`),
          );
          return (
            <li key={tab.path}>
              <a href={`#${tab.path}`} aria-current={active ? 'page' : undefined}>
                <Icon name={tab.icon} size={22} />
                <span>{tab.label}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
