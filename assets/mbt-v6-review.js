for (const chart of document.querySelectorAll('#v6-time')) {
  const buttons = [...chart.querySelectorAll('[data-v6-tab]')];
  for (const button of buttons) {
    button.addEventListener('click', () => {
      for (const option of buttons) option.setAttribute('aria-pressed', String(button === option));
      for (const panel of chart.querySelectorAll('[data-v6-panel]')) {
        panel.hidden = panel.dataset.v6Panel !== button.dataset.v6Tab;
      }
    });
  }
}

for (const section of document.querySelectorAll('[data-list]')) {
  const search = section.querySelector('[data-search]');
  const industry = section.querySelector('[data-industry-filter]');
  const ranked = section.querySelector('[data-ranked-only]');
  const status = section.querySelector('[data-list-status]');
  const rows = [...section.querySelectorAll('[data-list-row]')];
  function refresh() {
    const query = search.value.trim().normalize('NFKC').toLocaleLowerCase('ko-KR');
    let visible = 0;
    for (const row of rows) {
      const message = row.textContent.normalize('NFKC').toLocaleLowerCase('ko-KR');
      row.hidden = (!message.includes(query) ||
                    (industry?.value && row.dataset.industry !== industry.value) ||
                    (ranked?.checked && row.dataset.ranked !== 'true'));
      if (!row.hidden) visible += 1;
    }
    status.textContent = visible ? visible+'곳 / 전체 '+rows.length+'곳' : '검색 결과가 없습니다.';
  }
  search.addEventListener('input', refresh);
  industry?.addEventListener('change', refresh);
  ranked?.addEventListener('change', refresh);
  refresh();
}
