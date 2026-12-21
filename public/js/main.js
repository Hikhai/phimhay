/* Khóa phóng to/thu nhỏ bằng 2 ngón trên điện thoại. iOS bỏ qua user-scalable=no. */
(() => {
  const stopPinch = (event) => {
    if (event.touches && event.touches.length > 1) event.preventDefault();
  };
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((type) => {
    document.addEventListener(type, (event) => event.preventDefault(), { passive: false });
  });
  document.addEventListener('touchmove', stopPinch, { passive: false });
})();

document.addEventListener('DOMContentLoaded', () => {

  const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  /* ===== NAVBAR SOLID KHI SCROLL ===== */
  const nav  = document.getElementById('navbar');
  const tick = () => nav?.classList.toggle('solid', window.scrollY > 50);
  window.addEventListener('scroll', tick, { passive: true });
  tick();

  /* ===== NAV SEARCH + LIVE SUGGEST ===== */
  const navSearch  = document.getElementById('navSearch');
  const btnSearch  = document.getElementById('btnSearch');
  const searchInp  = document.getElementById('searchInput');
  const searchForm = document.getElementById('searchForm');
  const suggest    = document.getElementById('searchSuggest');

  let isOpen    = false;
  let debouncer = null;
  let lastQuery = '';
  let suggestionSequence = 0;

  const openSearch = () => {
    isOpen = true;
    navSearch?.classList.add('open');
    setTimeout(() => {
      searchInp?.focus();
      if (searchInp?.value?.trim().length >= 2) fetchSuggest(searchInp.value.trim());
    }, 350);
  };

  const closeSearch = () => {
    isOpen = false;
    navSearch?.classList.remove('open');
    hideSuggest();
    searchInp?.blur();
  };

  const doSearch = () => {
    const val = searchInp?.value?.trim();
    if (val) {
      searchForm?.submit();
    } else {
      isOpen ? closeSearch() : openSearch();
    }
  };

  btnSearch?.addEventListener('click', doSearch);

  // Ctrl+K
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      isOpen ? closeSearch() : openSearch();
    }
    if (e.key === 'Escape' && isOpen) {
      if (suggest?.classList.contains('show')) hideSuggest();
      else closeSearch();
    }
  });

  // Click ngoài → đóng
  document.addEventListener('click', e => {
    if (isOpen && !navSearch?.contains(e.target) && !suggest?.contains(e.target)) {
      const mobileSearch = window.matchMedia('(max-width: 768px)').matches;
      if (mobileSearch || !searchInp?.value?.trim()) closeSearch();
      else hideSuggest();
    }
  });

  /* ── Live Suggest ── */
  const showSuggest = (html) => {
    if (!suggest) return;
    suggest.innerHTML = html;
    suggest.classList.add('show');
  };

  const hideSuggest = () => {
    suggest?.classList.remove('show');
  };

  // ✅ fetchSuggest đã fix — không còn duplicate
  const fetchSuggest = async (q) => {
    if (q === lastQuery) return;
    lastQuery = q;
    const requestId = ++suggestionSequence;

    showSuggest(`<div class="suggest-loading"><i class="fa fa-spinner fa-spin"></i> Đang tìm...</div>`);

    try {
      const res = await fetch(`/api/search-suggest?q=${encodeURIComponent(q)}`);
      if (!res.ok) throw new Error(`Search suggestions failed: ${res.status}`);
      const data = await res.json();
      if (requestId !== suggestionSequence || q !== searchInp?.value?.trim()) return;
      const items = Array.isArray(data.items) ? data.items : [];

      if (!items.length) {
        showSuggest(`<div class="suggest-empty">Không tìm thấy kết quả nào 😢</div>`);
        return;
      }

      const html = `
        <div class="suggest-header">Kết quả gợi ý</div>
        ${items.map(m => {
          const slug = encodeURIComponent(m.slug || '');
          const sourceQuery = m.source === 'vsmov' ? '?source=vsmov' : '';
          const image = escapeHtml(m.thumbUrl || '/images/no-image.jpg');
          return `
            <a href="/phim/${slug}${sourceQuery}" class="suggest-item">
              <div class="suggest-thumb">
                <img src="${image}" alt="${escapeHtml(m.name)}" loading="lazy"
                     onerror="this.src='/images/no-image.jpg'">
              </div>
              <div class="suggest-body">
                <p class="suggest-name">${escapeHtml(m.name)}</p>
                ${m.originName ? `<p class="suggest-origin">${escapeHtml(m.originName)}</p>` : ''}
                <div class="suggest-tags">
                  ${m.quality ? `<span class="suggest-tag red">${escapeHtml(m.quality)}</span>` : ''}
                  ${m.year ? `<span class="suggest-tag yellow">${escapeHtml(m.year)}</span>` : ''}
                </div>
              </div>
            </a>
          `;
        }).join('')}
        <div class="suggest-footer">
          <a href="/tim-kiem?q=${encodeURIComponent(q)}">
            Xem tất cả kết quả cho "<strong>${escapeHtml(q)}</strong>" →
          </a>
        </div>
      `;
      showSuggest(html);
    } catch (err) {
      if (requestId === suggestionSequence) {
        console.error('Search suggest error:', err);
        showSuggest(`<div class="suggest-empty">Tạm thời không tải được gợi ý.</div>`);
      }
    }
  };

  // Global để dùng trong onclick
  window.hideSuggestGlobal = hideSuggest;
  // Trang kết quả đã hiện từ khóa; không mở sẵn ô tìm kiếm che nội dung trên điện thoại.
  if (searchInp?.value?.trim() && !location.pathname.startsWith('/tim-kiem')) openSearch();

  // Debounce input
  searchInp?.addEventListener('input', () => {
    const q = searchInp.value.trim();
    clearTimeout(debouncer);
    if (q.length < 2) {
      hideSuggest();
      lastQuery = '';
      suggestionSequence++;
      return;
    }
    debouncer = setTimeout(() => fetchSuggest(q), 350);
  });

  // Enter → submit
  searchInp?.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const val = searchInp.value.trim();
      if (val) {
        hideSuggest();
        searchForm?.submit();
      }
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      suggest?.querySelector('.suggest-item')?.focus();
    }
  });

  // Keyboard navigate suggest items
  suggest?.addEventListener('keydown', e => {
    const items = [...suggest.querySelectorAll('.suggest-item')];
    const idx   = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' && idx < items.length - 1) {
      e.preventDefault(); items[idx + 1]?.focus();
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (idx > 0) items[idx - 1]?.focus();
      else searchInp?.focus();
    }
    if (e.key === 'Escape') { searchInp?.focus(); hideSuggest(); }
  });

  /* ===== MOBILE DRAWER ===== */
  const drawer   = document.getElementById('drawer');
  const backdrop = document.getElementById('backdrop');
  const ham      = document.getElementById('hamburger');
  const spans    = ham?.querySelectorAll('span');

  const openDrawer = () => {
    if (isOpen) closeSearch();
    drawer?.classList.add('open');
    backdrop?.classList.add('open');
    nav?.classList.add('solid');
    document.body.style.overflow = 'hidden';
    if (spans) {
      spans[0].style.transform = 'translateY(7px) rotate(45deg)';
      spans[1].style.opacity   = '0';
      spans[2].style.transform = 'translateY(-7px) rotate(-45deg)';
    }
  };

  const closeDrawer = () => {
    drawer?.classList.remove('open');
    backdrop?.classList.remove('open');
    document.body.style.overflow = '';
    tick();
    if (spans) spans.forEach(s => s.style.cssText = '');
  };

  ham?.addEventListener('click', () =>
    drawer?.classList.contains('open') ? closeDrawer() : openDrawer()
  );

  backdrop?.addEventListener('click', closeDrawer);

  /* ===== SCROLL REVEAL ===== */
  const revealEls = document.querySelectorAll('.reveal');
  if (revealEls.length) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) {
          e.target.classList.add('show');
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.07 });
    revealEls.forEach(el => io.observe(el));
  }

  /* ===== IMG FALLBACK ===== */
  document.querySelectorAll('img').forEach(img => {
    img.addEventListener('error', function () {
      this.src = '/images/no-image.jpg';
      this.onerror = null;
    });
  });

  console.log('🎬 PhimHay loaded!');
});
