import { useState } from 'react';

interface Props {
  onAdd: (
    name:      string,
    country:   'IN' | 'US',
    fuelType:  'gas' | 'electric',
    purchased: string,
    reg:       string
  ) => void;
  onClose: () => void;
}

export default function NewCarModal({ onAdd, onClose }: Props) {
  const [name,      setName]      = useState('');
  const [purchased, setPurchased] = useState('');
  const [reg,       setReg]       = useState('');
  const [country,   setCountry]   = useState<'IN' | 'US'>('IN');
  const [fuelType,  setFuelType]  = useState<'gas' | 'electric'>('gas');

  const unitPreview = fuelType === 'electric'
    ? (country === 'IN' ? '₹ · km · kWh · km/kWh' : '$ · mi · kWh · mi/kWh')
    : (country === 'IN' ? '₹ · km · L · km/L'      : '$ · mi · gal · MPG');

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal">
        <div className="modal-title">🚗 Add New Car</div>
        <div className="form-grid" style={{ gap: 12 }}>

          <div className="form-group full">
            <label>Country</label>
            <div className="country-toggle">
              <button className={`country-btn${country === 'IN' ? ' active' : ''}`} onClick={() => setCountry('IN')}>
                🇮🇳 India
              </button>
              <button className={`country-btn${country === 'US' ? ' active' : ''}`} onClick={() => setCountry('US')}>
                🇺🇸 USA
              </button>
            </div>
          </div>

          <div className="form-group full">
            <label>Car Type</label>
            <div className="country-toggle">
              <button className={`country-btn${fuelType === 'gas' ? ' active' : ''}`} onClick={() => setFuelType('gas')}>
                ⛽ Petrol / Diesel
              </button>
              <button className={`country-btn${fuelType === 'electric' ? ' active' : ''}`} onClick={() => setFuelType('electric')}>
                ⚡ Electric (EV)
              </button>
            </div>
          </div>

          <div className="form-group full">
            <div style={{
              fontSize: '.75rem', color: 'var(--accent)',
              background: 'rgba(240,165,0,.07)',
              border: '1px solid rgba(240,165,0,.2)',
              borderRadius: 7, padding: '6px 10px',
            }}>
              Units: {unitPreview}
            </div>
          </div>

          <div className="form-group full">
            <label>Car Name</label>
            <input
              type="text"
              placeholder={fuelType === 'electric' ? 'e.g. Tata Nexon EV' : 'e.g. Honda Civic'}
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Purchase Date</label>
            <input type="date" value={purchased} onChange={e => setPurchased(e.target.value)} />
          </div>

          <div className="form-group">
            <label>Registration No. (optional)</label>
            <input type="text" placeholder="e.g. KA 01 AB 1234" value={reg} onChange={e => setReg(e.target.value)} />
          </div>

        </div>
        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={() => { if (name.trim()) onAdd(name.trim(), country, fuelType, purchased, reg.trim()); }}>
            Add Car
          </button>
        </div>
      </div>
    </div>
  );
}
