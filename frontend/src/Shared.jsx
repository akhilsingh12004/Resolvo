export function EmptyState({ title, text, action, onAction }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">◌</span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action && (
        <button className="button button-secondary" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-heading">
        <div className="modal-heading">
          <h2 id="modal-heading">{title}</h2>
          <button className="icon-button" aria-label="Close dialog" onClick={onClose}>
            ×
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
