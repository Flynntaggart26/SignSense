export function matchCues(texts: readonly string[], query: string): number[] {
  const needle = query.trim().normalize('NFC').toLowerCase();
  if (!needle) return [];
  const matches: number[] = [];
  texts.forEach((text, index) => {
    if (text.normalize('NFC').toLowerCase().includes(needle)) matches.push(index);
  });
  return matches;
}

export function mountTranscriptSearch(list: HTMLOListElement): {
  setCues(texts: readonly string[]): void;
  setOpen(open: boolean): void;
} {
  const host = list.parentElement!;
  const row = document.createElement('div');
  row.className = 'transcript-search';
  row.hidden = true;
  row.innerHTML = `<label>Find in transcript<input id="find-query" type="text" maxlength="120" autocomplete="off"></label><button type="button" id="find-prev">Previous match</button><button type="button" id="find-next">Next match</button><button type="button" id="find-seek" disabled>Jump to match</button><span id="find-count" aria-live="polite"></span>`;
  host.insertBefore(row, list);
  const input = row.querySelector<HTMLInputElement>('#find-query')!;
  const previous = row.querySelector<HTMLButtonElement>('#find-prev')!;
  const next = row.querySelector<HTMLButtonElement>('#find-next')!;
  const seek = row.querySelector<HTMLButtonElement>('#find-seek')!;
  const count = row.querySelector<HTMLElement>('#find-count')!;
  let cues: readonly string[] = [];
  let matches: number[] = [];
  let current = 0;
  let open = false;

  const syncVisibility = () => { row.hidden = !open || cues.length === 0; };
  const items = () => Array.from(list.children).filter((item): item is HTMLLIElement => item instanceof HTMLLIElement);
  const mark = () => {
    const candidate = input.value.trim() && matches.length ? matches[current] : -1;
    items().forEach((item, index) => {
      const active = index === candidate;
      item.classList.toggle('find-match', active);
      const marker = item.querySelector<HTMLElement>('.find-marker');
      if (marker) marker.hidden = !active;
    });
  };
  const paint = () => {
    count.textContent = !input.value.trim() ? '' : matches.length ? `${current + 1} of ${matches.length}` : 'No matches';
    mark();
  };
  const search = () => {
    matches = matchCues(cues, input.value);
    current = 0;
    previous.disabled = matches.length < 2;
    next.disabled = matches.length < 2;
    seek.disabled = matches.length < 1;
    paint();
  };
  const step = (delta: 1 | -1) => {
    if (matches.length < 2) return;
    current = (current + delta + matches.length) % matches.length;
    paint();
  };

  input.addEventListener('input', search);
  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  seek.addEventListener('click', () => {
    const index = matches[current];
    if (index === undefined) return;
    const button = list.querySelector<HTMLButtonElement>(`#transcript-cue-${index + 1}`) ?? list.querySelectorAll<HTMLButtonElement>('button')[index];
    if (!button) return;
    button.click();
    button.focus();
  });

  return {
    setCues(texts) {
      cues = texts.map(text => text);
      input.value = '';
      matches = [];
      current = 0;
      previous.disabled = true;
      next.disabled = true;
      seek.disabled = true;
      count.textContent = '';
      list.querySelectorAll('.find-marker').forEach(marker => marker.remove());
      items().forEach(item => {
        item.classList.remove('find-match');
        const marker = document.createElement('span');
        marker.className = 'find-marker';
        marker.textContent = 'Match';
        marker.hidden = true;
        item.append(marker);
      });
      syncVisibility();
    },
    setOpen(value) {
      open = value;
      syncVisibility();
    }
  };
}
