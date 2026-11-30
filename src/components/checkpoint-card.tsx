export function CheckpointCard() {
  return (
    <div className="checkpoint-card" role="status" aria-live="polite">
      <span className="status-icon" aria-hidden="true">✓</span>
      <div>
        <p className="status-title">Docker checkpoint is ready</p>
        <p className="status-copy">The app is running in local demo mode. The commerce experience will be added in the next phase.</p>
      </div>
      <span className="demo-badge">DEMO</span>
    </div>
  );
}
