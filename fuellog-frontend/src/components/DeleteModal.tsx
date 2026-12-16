interface Props {
  type: 'fuel' | 'service' | 'car';
  carName?: string;
  onConfirm: () => void;
  onClose: () => void;
}

export default function DeleteModal({ type, carName, onConfirm, onClose }: Props) {
  const isCar = type === 'car';

  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal">
        <div className="modal-title">🗑 {isCar ? 'Delete Car?' : 'Delete Entry?'}</div>
        <p style={{ color: 'var(--text2)', fontSize: '.84rem', lineHeight: 1.6 }}>
          {isCar ? (
            <>
              This will permanently delete <strong>{carName}</strong> and{' '}
              <strong style={{ color: 'var(--red)' }}>all its fuel and service records</strong>.
              This cannot be undone.
            </>
          ) : (
            `This will permanently remove this ${type === 'fuel' ? 'fuel' : 'service'} entry.`
          )}
        </p>
        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn-primary"
            style={{ background: 'var(--red)' }}
            onClick={onConfirm}
          >
            {isCar ? '🗑 Delete Car & All Records' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
