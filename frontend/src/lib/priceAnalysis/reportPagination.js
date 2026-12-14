// Plan cuts before rasterization. A merged branch cell must never straddle two images.
export function planFragments(rows, budget, intro, footer) {
  const groups = [];
  for (let i = 0; i < rows.length;) {
    const end = i + rows[i].count;
    const height = rows[end - 1].bottom - rows[i].top;
    if (height <= budget) {
      groups.push({ start: i, end, branchStart: i });
    } else {
      // Only a branch taller than a fresh page may break between sales.
      for (let start = i; start < end;) {
        const available = budget - (start === 0 ? intro : 0);
        let stop = start + 1;
        while (stop < end && rows[stop].bottom - rows[start].top <= available) stop++;
        groups.push({ start, end: stop, branchStart: i });
        start = stop;
      }
    }
    i = end;
  }

  const fragments = [];
  for (const group of groups) {
    const current = fragments.at(-1);
    const extra = (current?.start === 0 ? intro : 0) + (group.end === rows.length ? footer : 0);
    if (current && rows[group.end - 1].bottom - rows[current.start].top + extra <= budget) {
      current.end = group.end;
    } else {
      fragments.push({ ...group });
    }
  }
  return fragments;
}

export function splitMaterial(wrapper, pageHeight) {
  const table = wrapper.querySelector('.flat-table');
  const body = table.tBodies[0];
  const totals = body.querySelector('.totals-row');
  const rows = Array.from(body.rows).filter(row => row !== totals);
  if (!rows.length) return [wrapper.cloneNode(true)];

  const bounds = wrapper.getBoundingClientRect();
  const metrics = rows.map(row => {
    const { top, bottom } = row.getBoundingClientRect();
    return { top, bottom, count: Number(row.dataset.branchRows) || 1 };
  });
  const intro = table.getBoundingClientRect().top - bounds.top;
  const footer = bounds.bottom - metrics.at(-1).bottom;
  const budget = pageHeight - table.tHead.getBoundingClientRect().height - 2;
  const parts = planFragments(metrics, budget, intro, footer);
  const photo = rows[0].querySelector('.img-cell');
  const code = rows[0].querySelector('.code-cell');
  const original = photo.querySelector('img');

  return parts.map(({ start, end, branchStart }, index) => {
    const part = wrapper.cloneNode(false);
    const info = wrapper.querySelector('.report-info-table');
    if (!index && info) part.append(info.cloneNode(true));
    const grid = table.cloneNode(false);
    const section = body.cloneNode(false);
    grid.append(table.tHead.cloneNode(true), section);
    part.append(grid);
    for (let i = start; i < end; i++) section.append(rows[i].cloneNode(true));

    const first = section.rows[0];
    if (start !== branchStart) {
      const source = rows[branchStart];
      first.prepend(...Array.from(source.querySelectorAll('[data-branch-left]'), cell => cell.cloneNode(true)));
      first.append(...Array.from(source.querySelectorAll('[data-branch-right]'), cell => cell.cloneNode(true)));
    }
    if (index) {
      first.prepend(photo.cloneNode(true), code.cloneNode(true));
      first.querySelector('.code-cell').append(document.createElement('br'), 'تابع');
      part.dataset.continuation = 'true';
    }
    for (const cell of first.querySelectorAll('[data-branch-left], [data-branch-right]')) {
      cell.rowSpan = Math.min(end, branchStart + metrics[branchStart].count) - start;
    }
    const imageCell = first.querySelector('.img-cell');
    imageCell.rowSpan = first.querySelector('.code-cell').rowSpan = end - start;
    const image = imageCell.firstElementChild;
    const size = Math.min(250, Math.max(72, metrics[end - 1].bottom - metrics[start].top - 16));
    const ratio = original?.naturalWidth / original?.naturalHeight || 1;
    // html2canvas does not consistently honor object-fit. Size both dimensions explicitly.
    image.style.width = Math.round(size * Math.min(1, ratio)) + 'px';
    image.style.height = Math.round(size * Math.min(1, 1 / ratio)) + 'px';

    if (end === rows.length) {
      section.append(totals.cloneNode(true));
      for (const note of wrapper.querySelectorAll('.note-bottom')) part.append(note.cloneNode(true));
    }
    return part;
  });
}

// After the browser lays out the new tables, only crop at complete table boundaries.
export function measurePages(batch, pageHeight) {
  const origin = batch.getBoundingClientRect().top;
  const pages = [];
  for (const child of batch.children) {
    const rect = child.getBoundingClientRect();
    const top = rect.top - origin;
    const bottom = rect.bottom - origin;
    const last = pages.at(-1);
    if (last && !child.dataset.continuation && bottom - last.top <= pageHeight) {
      last.bottom = bottom;
    } else {
      pages.push({ top, bottom });
    }
  }
  return pages;
}
