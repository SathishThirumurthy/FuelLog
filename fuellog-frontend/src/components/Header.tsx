import { Car, Theme } from '../types';

const THEMES: { key: Theme; label: string }[] = [
  { key: 'dark',   label: 'Dark'   },
  { key: 'light',  label: 'Light'  },
  { key: 'ocean',  label: 'Ocean'  },
  { key: 'forest', label: 'Forest' },
  { key: 'sunset', label: 'Sunset' },
];

interface Props {
  cars:           Car[];
  viewCarId:      string;
  activeCarId:    string;
  theme:          Theme;
  onThemeChange:  (t: Theme) => void;
  onSwitchCar:    (id: string) => void;
  onNewCar:       () => void;
  onLogout:       () => void;
}

export default function Header({
  cars, viewCarId, activeCarId, theme,
  onThemeChange, onSwitchCar, onNewCar, onLogout,
}: Props) {
  const viewCar   = cars.find(c => c.id === viewCarId);
  const activeCar = cars.find(c => c.id === activeCarId);
  const typeIcon  = viewCar?.fuel_type === 'electric' ? '⚡' : '🚗';

  return (
    <header>
      <div className="logo">Fuel<span>Log</span></div>
      <div className="header-right">
        {/* Shows the currently SELECTED car in the dropdown */}
        <div className="active-badge">
          {typeIcon} {viewCar?.name || activeCar?.name || 'No Car'}
          {viewCarId !== activeCarId && (
            <span style={{ fontSize: '.68rem', opacity: .65, marginLeft: 4 }}>(viewing)</span>
          )}
        </div>

        <select value={viewCarId} onChange={e => onSwitchCar(e.target.value)}>
          {cars.length === 0
            ? <option>No cars</option>
            : cars.map(c => (
                <option key={c.id} value={c.id}>
                  {c.fuel_type === 'electric' ? '⚡' : '⛽'} {c.name}
                  {c.sold ? ' (Sold)' : ''}{' '}
                  {c.country === 'US' ? '🇺🇸' : '🇮🇳'}
                  {c.id === activeCarId ? ' ✦' : ''}
                </option>
              ))
          }
        </select>

        <div className="theme-picker" title="Choose theme">
          {THEMES.map(t => (
            <div
              key={t.key}
              className={`theme-swatch${theme === t.key ? ' active' : ''}`}
              data-t={t.key}
              title={t.label}
              onClick={() => onThemeChange(t.key)}
            />
          ))}
        </div>

        <button onClick={onNewCar}>＋ New Car</button>
        <button className="btn-logout" onClick={onLogout}>⏻ Logout</button>
      </div>
    </header>
  );
}
