// ============================================================
//  FuelLog — Toast.tsx
//  Notification banner — auto-dismisses unless persistent=true
// ============================================================

interface Props {
  msg:        string;
  isError:    boolean;
  show:       boolean;
  persistent?: boolean;
  onDismiss?: () => void;
}

export default function Toast({ msg, isError, show, persistent = false, onDismiss }: Props) {
  if (!show) return null;

  return (
    <div style={{
      position:   'fixed',
      bottom:     24,
      left:       '50%',
      transform:  'translateX(-50%)',
      background: isError ? 'var(--red)' : 'var(--green)',
      color:      '#fff',
      padding:    persistent ? '12px 20px 12px 22px' : '10px 22px',
      borderRadius: 9,
      fontWeight:  600,
      fontSize:    '.88rem',
      zIndex:      9999,
      boxShadow:   '0 4px 20px rgba(0,0,0,.35)',
      maxWidth:    480,
      textAlign:   'center',
      display:     'flex',
      alignItems:  'center',
      gap:         12,
      lineHeight:  1.4,
    }}>
      <span>{msg}</span>
      {persistent && (
        <button
          onClick={onDismiss}
          style={{
            background:   'rgba(255,255,255,.25)',
            border:       'none',
            borderRadius: 5,
            color:        '#fff',
            fontWeight:   700,
            padding:      '3px 9px',
            cursor:       'pointer',
            fontSize:     '.82rem',
            whiteSpace:   'nowrap',
            flexShrink:   0,
          }}
        >
          ✕ Dismiss
        </button>
      )}
    </div>
  );
}
