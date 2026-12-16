// ============================================================
//  FuelLog Frontend — src/components/AddEntry.tsx
// ============================================================

import { useState, useEffect, useMemo } from 'react';
import { FuelLogData, Car }              from '../types';
import { getUnits }                      from '../utils/units';
import { fuelAPI }                       from '../utils/api';

interface Props {
  data:        FuelLogData;
  activeCar:   Car | null;
  editingId:   string | null;
  onSaved:     () => Promise<void>;
  onClearEdit: () => void;
  onToast:     (msg: string, isError?: boolean) => void;
}

export default function AddEntry({
  data, activeCar, editingId, onSaved, onClearEdit, onToast,
}: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const u     = getUnits(activeCar ?? undefined);   // ← adapts to gas/electric/country

  const [date,   setDate]   = useState(today);
  const [km,     setKm]     = useState('');
  const [fuel,   setFuel]   = useState('');
  const [price,  setPrice]  = useState('');
  const [place,  setPlace]  = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editingId) {
      setDate(today); setKm(''); setFuel(''); setPrice(''); setPlace('');
      return;
    }
    for (const cid of Object.keys(data.entries)) {
      const e = data.entries[cid].find(x => x.id === editingId);
      if (e) {
        setDate(e.date || '');
        setKm(String(e.km    || ''));
        setFuel(String(e.fuel  || ''));
        setPrice(String(e.price || ''));
        setPlace(e.place || '');
        break;
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId]);

  const places = useMemo(() => {
    const carId = activeCar?.id ?? '';
    return [...new Set((data.entries[carId] || []).map(e => e.place).filter(Boolean))].sort();
  }, [data, activeCar]);

  function getValidEntries(carId: string) {
    return (data.entries[carId] || [])
      .filter(e => e.km && e.km > 0)
      .sort((a, b) => a.km - b.km);
  }

  function getPrevKm(currentKm: number, forId: string | null, carId: string): number | null {
    const entries = getValidEntries(carId);
    if (!entries.length) return null;
    if (forId) {
      const idx = entries.findIndex(e => e.id === forId);
      return idx > 0 ? entries[idx - 1].km : null;
    }
    if (!currentKm || isNaN(currentKm)) return entries[entries.length - 1].km;
    const prev = [...entries].filter(e => e.km < currentKm).slice(-1)[0];
    return prev ? prev.km : null;
  }

  const kmNum    = parseFloat(km);
  const fuelNum  = parseFloat(fuel);
  const priceNum = parseFloat(price);
  const carId    = activeCar?.id ?? '';
  const prevKm   = isNaN(kmNum) ? null : getPrevKm(kmNum, editingId, carId);
  const dist     = (kmNum && prevKm && kmNum > prevKm) ? kmNum - prevKm : null;
  const eff      = (dist && fuelNum && fuelNum > 0) ? (dist / fuelNum).toFixed(1) : null;
  const amount   = (fuelNum && priceNum && priceNum > 0) ? (fuelNum * priceNum).toFixed(0) : null;

  async function handleSave() {
    if (!date || !km || !fuel) {
      onToast(`⚠ Date, odometer and ${u.isElectric ? 'energy (kWh)' : 'fuel'} are required`, true);
      return;
    }
    if (!activeCar) {
      onToast('⚠ No active car. Set one in the Cars tab.', true);
      return;
    }
    const total_km = (prevKm && kmNum > prevKm) ? kmNum - prevKm : null;
    const mileage  = (total_km && fuelNum && fuelNum > 0) ? +(total_km / fuelNum).toFixed(2) : null;
    const amt      = fuelNum && priceNum ? +(fuelNum * priceNum).toFixed(2) : null;

    setSaving(true);
    try {
      if (editingId) {
        await fuelAPI.update(editingId, { date, km: kmNum, fuel: fuelNum, price: priceNum || 0, total_km, mileage, amount: amt, place });
      } else {
        await fuelAPI.add({ car_id: activeCar.id, date, km: kmNum, fuel: fuelNum, price: priceNum || 0, total_km, mileage, amount: amt, place });
      }
      setDate(today); setKm(''); setFuel(''); setPrice(''); setPlace('');
      onClearEdit();
      await onSaved();
    } catch (err: any) {
      onToast(`❌ ${err.message}`, true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="form-card">
      <div className="form-title">
        {editingId
          ? `✏ Edit ${u.isElectric ? 'Charge' : 'Fuel'} Entry`
          : `➕ Add ${u.isElectric ? 'Charge' : 'Fuel'} Entry`}
      </div>

      <div className="entry-note">
        {activeCar
          ? `${u.isElectric ? '⚡' : '⛽'} Saving to: ${activeCar.name} ${activeCar.country === 'US' ? '🇺🇸' : '🇮🇳'} — Switch car in the top dropdown`
          : '⚠ No active car. Go to Cars tab to set one.'
        }
      </div>

      <div className="form-grid">
        <div className="form-group">
          <label>Date</label>
          <input type="date" value={date} onChange={e => setDate(e.target.value)} disabled={saving} />
        </div>
        <div className="form-group">
          <label>Odometer ({u.distance})</label>
          <input type="number" placeholder={u.placeholder_km}
            value={km} onChange={e => setKm(e.target.value)} disabled={saving} />
        </div>
        <div className="form-group">
          <label>{u.isElectric ? 'Energy' : 'Fuel'} ({u.fuel})</label>
          <input type="number" placeholder={u.placeholder_fuel} step="0.01"
            value={fuel} onChange={e => setFuel(e.target.value)} disabled={saving} />
        </div>
        <div className="form-group">
          <label>
            {u.isElectric ? 'Unit Charge' : 'Price'} ({u.currencySymbol}/{u.fuel})
          </label>
          <input type="number" placeholder={u.placeholder_price} step="0.01"
            value={price} onChange={e => setPrice(e.target.value)} disabled={saving} />
        </div>
        <div className="form-group full">
          <label>{u.stationWord} / Place</label>
          <input type="text" list="placeList"
            value={place} onChange={e => setPlace(e.target.value)} disabled={saving} />
          <datalist id="placeList">
            {places.map(p => <option key={p} value={p} />)}
          </datalist>
        </div>
      </div>

      <div className="form-preview">
        <div className="preview-item">
          <div className="lbl">Distance ({u.distance})</div>
          <div className="val">{dist ? u.fmt(dist) + ' ' + u.distance : '—'}</div>
        </div>
        <div className="preview-item">
          <div className="lbl">{u.effLabel}</div>
          <div className="val">{eff ? eff + ' ' + u.efficiency : '—'}</div>
        </div>
        <div className="preview-item">
          <div className="lbl">Amount</div>
          <div className="val">{amount ? u.fmtCur(+amount) : '—'}</div>
        </div>
      </div>

      <div className="form-actions">
        <button className="btn-primary" onClick={handleSave}
          disabled={saving} style={{ opacity: saving ? 0.7 : 1 }}>
          {saving ? 'Saving...' : 'Save Entry'}
        </button>
        <button className="btn-secondary"
          onClick={() => { setDate(today); setKm(''); setFuel(''); setPrice(''); setPlace(''); onClearEdit(); }}
          disabled={saving}>
          Clear
        </button>
      </div>
    </div>
  );
}
