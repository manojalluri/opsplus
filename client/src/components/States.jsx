export const Loading = ({ label = 'Loading' }) => (
  <div className="state" role="status">
    <span className="spinner" aria-hidden="true" />
    {label}
  </div>
);

export const ErrorState = ({ error, onRetry }) => (
  <div className="state" role="alert">
    <p>{error.message}</p>
    {onRetry && (
      <button type="button" className="button" onClick={onRetry}>
        Try again
      </button>
    )}
  </div>
);

export const Empty = ({ title, children }) => (
  <div className="state">
    <h3>{title}</h3>
    {children}
  </div>
);
