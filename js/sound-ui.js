// The sound control of the top line: a speaker that turns the sound off and on, a volume line beside it.
export function soundControl(player) {
  const el = document.createElement('div'); el.className = 'voice';
  el.innerHTML = '<button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 9.5H7l5-4v13l-5-4H3.5z"/><path class="on" d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.8a7.4 7.4 0 0 1 0 10.4"/><path class="x" d="M15.5 9.5l5 5M20.5 9.5l-5 5"/></svg></button><input type="range" min="0" max="100" aria-label="Volume">';
  const [button, line] = el.children;
  const show = () => { const { on, volume } = player.state, heard = on && volume > 0; el.classList.toggle('off', !heard); button.setAttribute('aria-pressed', heard); button.setAttribute('aria-label', 'Sound'); line.value = Math.round(volume * 100); line.style.setProperty('--v', `${volume * 100}%`); };
  button.addEventListener('click', () => { const { on, volume } = player.state; if (!volume) player.set(true, 0.6); else player.set(!on, volume); show(); });
  line.addEventListener('input', () => { player.set(line.value > 0, line.value / 100); show(); });
  show(); return el;
}
