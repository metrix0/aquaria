// Capture only the rendered game, never other tabs or the pause overlay.
export function captureGame(canvas) {
  const scale = Math.min(1, 1280 / Math.max(canvas.width, canvas.height));
  const image = document.createElement('canvas');
  image.width = Math.max(1, Math.round(canvas.width * scale));
  image.height = Math.max(1, Math.round(canvas.height * scale));
  image.getContext('2d').drawImage(canvas, 0, 0, image.width, image.height);
  return image.toDataURL('image/jpeg', 0.82);
}

export function bindSupport(open) {
  const byId = id => document.getElementById(id);
  const form = byId('bug-report-form');
  const preview = byId('bug-report-preview');
  const status = byId('bug-report-status');
  const send = byId('bug-report-send');
  const description = byId('bug-report-description');
  let screenshot = '';
  let sending = false;
  byId('pause-report-bug').onclick = () => {
    if (sending) return;
    status.textContent = '';
    try {
      screenshot = captureGame(byId('scene'));
      preview.src = screenshot;
      preview.hidden = false;
      send.disabled = false;
    } catch {
      screenshot = '';
      preview.hidden = true;
      preview.removeAttribute('src');
      send.disabled = true;
      status.textContent = 'Could not capture the screenshot. Return to the game and try again.';
    }
    open('bug-report-panel');
  };
  byId('pause-contact-dev').onclick = () => open('developer-contact-panel');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending || !screenshot || !description.value.trim()) return;
    sending = true;
    send.disabled = true;
    status.textContent = 'Sending...';
    try {
      const response = await fetch('/api/bug-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: description.value.trim(), screenshot }),
      });
      if (!response.ok) throw new Error('Send failed');
      status.textContent = 'Bug reported! Thank you for helping Aquaria.';
      form.reset();
      screenshot = '';
      preview.hidden = true;
      preview.removeAttribute('src');
    } catch {
      status.textContent = 'Could not send the report. Please try again.';
    } finally {
      sending = false;
      send.disabled = !screenshot;
    }
  });
}
