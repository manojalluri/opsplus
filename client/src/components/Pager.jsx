export function Pager({ data, update }) {
  return (
    <nav className="pager" aria-label="Pages">
      <span>
        {data.total} {data.total === 1 ? 'incident' : 'incidents'}
      </span>
      <button
        type="button"
        className="button"
        disabled={data.page <= 1}
        onClick={() => update('page', String(data.page - 1))}
      >
        Previous
      </button>
      <span>
        Page {data.page} of {data.pages}
      </span>
      <button
        type="button"
        className="button"
        disabled={data.page >= data.pages}
        onClick={() => update('page', String(data.page + 1))}
      >
        Next
      </button>
    </nav>
  );
}
