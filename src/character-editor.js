import { APPEARANCE, normalizeAppearance, WALK_CYCLE_DISTANCE } from './content.js';
import { createCharacterRenderer } from './character.js';
import { reducedEffects } from './display-preferences.js';

const fieldsByPart = {
  body: { label: 'Body' },
  hair: { label: 'Hairstyle' },
  skin: { label: 'Skin tone', color: 'face' },
  hairColor: { label: 'Hair color', color: 'base' },
  shirt: { label: 'Shirt color', color: 'base' },
  pants: { label: 'Pants color', color: 'front' },
};

export function createCharacterEditor(panel, onApply, { visualChoices = false } = {}) {
  const form = panel.querySelector('form');
  const fields = form.querySelector('.character-fields');
  const canvas = form.querySelector('canvas');
  const walkButton = form.querySelector('#preview-walk');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const ctx = canvas.getContext('2d');
  const drawCharacter = createCharacterRenderer(ctx);
  const preview = { x: 18, y: 5, height: 23, grounded: true, facing: 1, dx: 0, walkPhase: 0 };
  const portraits = [];
  let draft;
  let frame = 0;
  let lastPaint = 0;

  for (const [name, { label, color }] of Object.entries(fieldsByPart)) {
    const choices = APPEARANCE[name];
    if (!color && !visualChoices) {
      const container = document.createElement('label');
      container.textContent = label;
      const select = document.createElement('select');
      select.name = name;
      choices.forEach(({ name: text }, index) => select.add(new Option(text, index)));
      container.append(select);
      fields.append(container);
      continue;
    }

    const group = document.createElement('fieldset');
    group.dataset.part = name;
    const legend = document.createElement('legend');
    legend.textContent = label;
    group.append(legend);
    for (const [index, choice] of choices.entries()) {
      const swatch = document.createElement('label');
      swatch.className = color ? 'character-swatch' : 'character-option';
      swatch.title = choice.name;
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = name;
      input.value = index;
      input.setAttribute('aria-label', label + ': ' + choice.name);
      if (color) input.style.setProperty('--swatch', choice[color]);
      else if (name === 'hair') {
        const portrait = document.createElement('canvas');
        portrait.width = 16;
        portrait.height = 10;
        portrait.setAttribute('aria-hidden', 'true');
        const context = portrait.getContext('2d');
        const draw = createCharacterRenderer(context);
        portraits.push(() => {
          context.clearRect(0, 0, portrait.width, portrait.height);
          draw({ ...preview, x: 9, y: 0, dx: 0 }, { ...draft, outfit: 0, hair: index }, { reducedMotion: true });
        });
        swatch.append(portrait);
      } else swatch.textContent = choice.name;
      swatch.append(input);
      group.append(swatch);
    }
    fields.append(group);
  }

  function paint(time = 0) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawCharacter(preview, draft, { time });
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (!preview.dx && now - lastPaint < 65) return;
    lastPaint = now;
    preview.walkPhase = preview.dx ? (now * 0.08 / WALK_CYCLE_DISTANCE) % 1 : 0;
    paint(now / 1000);
  }

  function stopPreview() {
    cancelAnimationFrame(frame);
    preview.dx = 0;
    preview.walkPhase = 0;
    walkButton.setAttribute('aria-pressed', 'false');
  }

  function setAppearance(appearance) {
    draft = normalizeAppearance(appearance);
    preview.y = draft.outfit ? 8 : 5;
    for (const name of Object.keys(fieldsByPart)) form.elements.namedItem(name).value = String(draft[name]);
    for (const draw of portraits) draw();
    paint();
  }

  function open(appearance) {
    stopPreview();
    walkButton.hidden = reducedEffects();
    setAppearance(appearance);
    if (visualChoices && !walkButton.hidden) frame = requestAnimationFrame(animate);
  }

  form.querySelector('#randomize')?.addEventListener('click', () => {
    const next = Object.entries(APPEARANCE).map(([part, choices]) =>
      [part, Math.floor(Math.random() * choices.length)]);
    setAppearance({ ...draft, ...Object.fromEntries(next) });
  });

  walkButton.addEventListener('click', () => {
    const walking = !preview.dx;
    stopPreview();
    preview.dx = walking ? 80 : 0;
    walkButton.setAttribute('aria-pressed', String(walking));
    paint();
    if (walking || visualChoices) frame = requestAnimationFrame(animate);
  });

  reducedMotion.addEventListener('change', () => {
    if (panel.open) open(draft);
  });

  fields.addEventListener('input', () => {
    const choices = Object.fromEntries(Array.from(new FormData(form), ([part, value]) => [part, Number(value)]));
    draft = normalizeAppearance({ ...draft, ...choices });
    for (const draw of portraits) draw();
    paint();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (onApply(draft) !== false) panel.close();
  });
  panel.addEventListener('close', () => {
    if (!panel.open) stopPreview();
  });

  return { open };
}
