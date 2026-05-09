document.addEventListener('DOMContentLoaded', () => {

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
    if (isOpen && !navSearch?.contains(e.target)) {
      if (!searchInp?.value?.trim()) closeSearch();
      else hideSuggest();
    }
  });

  // Đang ở trang search → tự mở
  if (typeof keyword !== 'undefined' && keyword) openSearch();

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

    // Hiện loading trước
    showSuggest(`<div class="suggest-loading"><i class="fa fa-spinner fa-spin"></i> Đang tìm...</div>`);

    try {
      const res  = await fetch(`/api/search-suggest?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      const items = data.items || [];

      if (items.length === 0) {
        showSuggest(`<div class="suggest-empty">Không tìm thấy kết quả nào 😢</div>`);
        return;
      }

      const html = `
        <div class="suggest-header">Kết quả gợi ý</div>
        ${items.map(m => `
          <a href="/phim/${m.slug}" class="suggest-item" onclick="window.hideSuggestGlobal()">
            <div class="suggest-thumb">
              <img src="${m.thumbUrl || '/images/no-image.jpg'}"
                   alt="${m.name}"
                   onerror="this.src='/images/no-image.jpg'">
            </div>
            <div class="suggest-body">
              <p class="suggest-name">${m.name}</p>
              ${m.originName ? `<p class="suggest-origin">${m.originName}</p>` : ''}
              <div class="suggest-tags">
                ${m.quality ? `<span class="suggest-tag red">${m.quality}</span>` : ''}
                ${m.year    ? `<span class="suggest-tag yellow">${m.year}</span>` : ''}
              </div>
            </div>
          </a>
        `).join('')}
        <div class="suggest-footer">
          <a href="/tim-kiem?q=${encodeURIComponent(q)}">
            Xem tất cả kết quả cho "<strong>${q}</strong>" →
          </a>
        </div>
      `;

      showSuggest(html);

    } catch (err) {
      console.error('Search suggest error:', err);
      hideSuggest();
    }
  };

  // Global để dùng trong onclick
  window.hideSuggestGlobal = hideSuggest;

  // Debounce input
  searchInp?.addEventListener('input', () => {
    const q = searchInp.value.trim();
    clearTimeout(debouncer);
    if (q.length < 2) {
      hideSuggest();
      lastQuery = '';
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
    drawer?.classList.add('open');
    backdrop?.classList.add('open');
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

/* ============================================
   COMMENTS
============================================ */
const commentList  = document.getElementById('commentList');
const commentInput = document.getElementById('commentInput');
const btnSubmit    = document.getElementById('btnSubmitComment');
const countEl      = document.getElementById('commentCount');

function timeAgo(date) {
  const diff = (Date.now() - new Date(date)) / 1000;
  if (diff < 60)    return 'vừa xong';
  if (diff < 3600)  return Math.floor(diff/60)   + ' phút trước';
  if (diff < 86400) return Math.floor(diff/3600)  + ' giờ trước';
  return Math.floor(diff/86400) + ' ngày trước';
}

function renderComment(c, currentUserId) {
  const initial = c.user?.username?.charAt(0).toUpperCase() || '?';
  const liked   = currentUserId && c.likes?.includes(currentUserId);
  return `
    <div class="comment-item" id="cmt-${c._id}">
      <div class="comment-avatar">${initial}</div>
      <div class="comment-body">
        <div class="comment-meta">
          <span class="comment-username">${c.user?.username || 'Ẩn danh'}</span>
          <span class="comment-time">${timeAgo(c.createdAt)}</span>
        </div>
        <p class="comment-text">${c.content}</p>
        <div class="comment-actions">
          <button class="comment-action-btn ${liked ? 'liked' : ''}"
                  onclick="likeComment('${c._id}', this)">
            <i class="fa fa-heart"></i>
            <span>${c.likes?.length || 0}</span>
          </button>
          ${currentUserId === c.user?._id?.toString() ? `
            <button class="comment-action-btn" onclick="deleteComment('${c._id}')">
              <i class="fa fa-trash"></i> Xóa
            </button>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

async function loadComments() {
  if (!commentList) return;
  const slug = document.querySelector('[data-movie-slug]')?.dataset.movieSlug;
  if (!slug) return;

  try {
    const res  = await fetch(`/api/comments/${slug}`);
    const data = await res.json();
    const currentUserId = document.body.dataset.userId || null;

    if (!data.comments?.length) {
      commentList.innerHTML = '<div class="comment-empty">Chưa có bình luận nào. Hãy là người đầu tiên!</div>';
      if (countEl) countEl.textContent = '0';
      return;
    }

    if (countEl) countEl.textContent = data.comments.length;
    commentList.innerHTML = data.comments.map(c => renderComment(c, currentUserId)).join('');
  } catch(err) {
    commentList.innerHTML = '<div class="comment-empty">Không thể tải bình luận.</div>';
  }
}

btnSubmit?.addEventListener('click', async () => {
  const content = commentInput?.value?.trim();
  const slug    = document.querySelector('[data-movie-slug]')?.dataset.movieSlug;
  const name    = document.querySelector('[data-movie-slug]')?.dataset.movieName;
  if (!content || !slug) return;

  btnSubmit.disabled = true;
  try {
    const res  = await fetch('/user/comments/add', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ movieSlug: slug, movieName: name, content }),
    });
    const data = await res.json();
    if (data.success) {
      commentInput.value = '';
      loadComments();
    } else {
      alert(data.message || 'Lỗi gửi comment!');
    }
  } finally {
    btnSubmit.disabled = false;
  }
});

window.likeComment = async (id, btn) => {
  const res  = await fetch(`/user/comments/${id}/like`, { method: 'POST' });
  const data = await res.json();
  if (data.success) {
    btn.classList.toggle('liked', data.liked);
    btn.querySelector('span').textContent = data.count;
  }
};

window.deleteComment = async (id) => {
  if (!confirm('Xóa bình luận này?')) return;
  const res  = await fetch(`/user/comments/${id}`, { method: 'DELETE' });
  const data = await res.json();
  if (data.success) document.getElementById(`cmt-${id}`)?.remove();
};

if (commentList) loadComments();

/* ============================================
   FAVORITE
============================================ */
const btnFav = document.getElementById('btnFavorite');
if (btnFav) {
  const slug = btnFav.dataset.slug;

  fetch(`/user/favorites/check?movieSlug=${slug}`)
    .then(r => r.json())
    .then(data => {
      if (data.isFavorite) {
        btnFav.classList.add('is-fav');
        btnFav.querySelector('.fav-text').textContent = 'Đã Yêu Thích';
      }
    });

  btnFav.addEventListener('click', async () => {
    const isFav    = btnFav.classList.contains('is-fav');
    const endpoint = isFav ? '/user/favorites/remove' : '/user/favorites/add';

    const res  = await fetch(endpoint, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        movieSlug:    btnFav.dataset.slug,
        movieName:    btnFav.dataset.name,
        movieThumb:   btnFav.dataset.thumb,
        movieYear:    btnFav.dataset.year,
        movieQuality: btnFav.dataset.quality,
      }),
    });
    const data = await res.json();

    if (data.success) {
      btnFav.classList.toggle('is-fav', !isFav);
      btnFav.querySelector('.fav-text').textContent = !isFav ? 'Đã Yêu Thích' : 'Yêu Thích';
    }
  });
}

/* ============================================
   AUTO SAVE WATCH HISTORY
============================================ */
(function initWatchHistory() {
  const playerEl  = document.getElementById('mainPlayer');
  const userId    = document.body.dataset.userId;
  const movieMain = document.querySelector('.watch-page');

  console.log('🎬 Watch History Init:');
  console.log('  playerEl :', !!playerEl);
  console.log('  userId   :', userId || '(chưa đăng nhập)');
  console.log('  movieMain:', !!movieMain);

  if (!playerEl || !movieMain) return;
  if (!userId) {
    console.log('  ⚠️ Chưa đăng nhập, không lưu lịch sử');
    return;
  }

  const slug    = movieMain.dataset.movieSlug;
  const name    = movieMain.dataset.movieName;
  const thumb   = movieMain.dataset.movieThumb;
  const year    = movieMain.dataset.movieYear;
  const quality = movieMain.dataset.movieQuality;

  if (!slug) {
    console.log('  ❌ Không tìm thấy movie slug!');
    return;
  }

  const saveHistory = async () => {
    const epName = document.getElementById('currentEpName')
      ?.textContent?.replace('— ', '').trim() || '';
    const pathParts = window.location.pathname.split('/');
    const epSlug    = pathParts.length > 3 ? pathParts[pathParts.length - 1] : '';

    console.log('💾 Đang lưu lịch sử:', name, epName || '(phim lẻ)');

    try {
      const res  = await fetch('/user/history/add', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          movieSlug:    slug,
          movieName:    name    || '',
          movieThumb:   thumb   || '',
          movieYear:    parseInt(year) || 0,
          movieQuality: quality || '',
          episodeName:  epName,
          episodeSlug:  epSlug,
        }),
      });
      const data = await res.json();
      console.log('💾 Kết quả:', data.success ? '✅ OK' : '❌ Lỗi');
    } catch (err) {
      console.error('💾 Lỗi lưu lịch sử:', err.message);
    }
  };

  // Lưu sau 20 giây
  const timer = setTimeout(saveHistory, 20000);
  console.log('  ✅ Sẽ lưu lịch sử sau 20 giây...');

  // Lưu lại khi đổi tập
  document.querySelectorAll('.ep-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      clearTimeout(timer);
      setTimeout(saveHistory, 5000);
    });
  });
})();