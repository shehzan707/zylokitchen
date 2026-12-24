(function () {
  'use strict';

  var WISHLIST_KEY = 'zylo_wishlist_v1';
  var RECENT_KEY = 'zylo_recently_viewed_v1';

  function readList(key) {
    try {
      var raw = localStorage.getItem(key);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function writeList(key, list) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch (e) {
      /* ignore quota errors */
    }
  }

  function formatINR(paise) {
    var num = (Number(paise) || 0) / 100;
    var hasPaise = Math.round(num * 100) % 100 !== 0;
    return '₹' + num.toLocaleString('en-IN', {
      minimumFractionDigits: hasPaise ? 2 : 0,
      maximumFractionDigits: hasPaise ? 2 : 0
    });
  }

  function getWishlist() {
    return readList(WISHLIST_KEY);
  }

  function isWishlisted(handle) {
    return getWishlist().some(function (item) { return item.handle === handle; });
  }

  function toggleWishlist(item) {
    var list = getWishlist();
    var idx = list.findIndex(function (x) { return x.handle === item.handle; });
    var added = false;
    if (idx >= 0) {
      list.splice(idx, 1);
    } else {
      list.unshift(item);
      added = true;
    }
    writeList(WISHLIST_KEY, list.slice(0, 40));
    syncWishlistUI();
    if (window.ZyloToast) {
      window.ZyloToast(added ? 'Saved to wishlist' : 'Removed from wishlist');
    }
    return added;
  }

  function renderWishlistInto(container) {
    if (!container) return;
    var list = getWishlist();
    if (!list.length) {
      container.innerHTML = '<p style="color:var(--color-text-muted);text-align:center;padding:2rem 0;">Your wishlist is empty. Save your favourite kitchen essentials to find them easily later.</p>';
      return;
    }

    container.innerHTML = list.map(function (item) {
      var stockHtml = item.available === false
        ? '<span class="badge badge--sold-out" style="margin-top:0.25rem;">Out of stock</span>'
        : '';
      return (
        '<div class="cart-item">' +
          '<a href="' + item.url + '"><img class="cart-item__img" src="' + (item.image || '') + '" alt="' + (item.title || '') + '" loading="lazy"></a>' +
          '<div>' +
            '<a href="' + item.url + '" style="font-weight:600;display:block;margin-bottom:4px;">' + item.title + '</a>' +
            (item.price ? '<div style="font-size:0.9rem;color:var(--color-primary);font-weight:600;">' + formatINR(item.price) + '</div>' : '') +
            stockHtml +
            '<div style="display:flex;gap:0.85rem;margin-top:0.5rem;">' +
              '<a class="text-link" href="' + item.url + '">View product</a>' +
              '<button type="button" class="text-link" style="background:none;border:0;cursor:pointer;color:var(--color-text-muted);" data-wishlist-remove="' + item.handle + '">Remove</button>' +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function syncWishlistUI() {
    var list = getWishlist();
    document.querySelectorAll('[data-wishlist-count]').forEach(function (el) {
      el.textContent = list.length ? String(list.length) : '';
      el.setAttribute('data-count', String(list.length));
    });

    document.querySelectorAll('[data-wishlist-toggle]').forEach(function (btn) {
      var handle = btn.getAttribute('data-product-handle');
      var active = isWishlisted(handle);
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    renderWishlistInto(document.getElementById('WishlistDrawerBody'));
    document.querySelectorAll('[data-wishlist-grid]').forEach(renderWishlistInto);
  }

  function refreshWishlistPrices() {
    var list = getWishlist();
    if (!list.length) return;
    Promise.all(list.map(function (item) {
      return fetch('/products/' + encodeURIComponent(item.handle) + '.js', { headers: { Accept: 'application/json' } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (p) {
          if (!p) return item;
          var v = p.variants && p.variants[0];
          return {
            handle: item.handle,
            title: p.title || item.title,
            url: p.url || item.url,
            image: (p.featured_image || item.image),
            price: v ? v.price : p.price,
            available: Boolean(p.available)
          };
        })
        .catch(function () { return item; });
    })).then(function (updated) {
      writeList(WISHLIST_KEY, updated);
      syncWishlistUI();
    });
  }

  function recordRecentlyViewed(item) {
    if (!item || !item.handle) return;
    var list = readList(RECENT_KEY).filter(function (x) { return x.handle !== item.handle; });
    list.unshift(item);
    writeList(RECENT_KEY, list.slice(0, 12));
  }

  function renderRecentlyViewed() {
    var containers = document.querySelectorAll('[data-recently-viewed-grid]');
    if (!containers.length) return;
    var list = readList(RECENT_KEY);
    containers.forEach(function (el) {
      if (!list.length) {
        el.innerHTML = '<p style="color:var(--color-text-muted);">Products you view will appear here.</p>';
        return;
      }
      el.innerHTML = list.map(function (item) {
        return (
          '<a class="product-card" href="' + item.url + '">' +
            '<div class="product-card__media">' +
              (item.image ? '<img src="' + item.image + '" alt="' + item.title + '" loading="lazy">' : '') +
            '</div>' +
            '<div class="product-card__body">' +
              '<p class="product-card__title">' + item.title + '</p>' +
              (item.price ? '<span class="price__current">' + formatINR(item.price) + '</span>' : '') +
            '</div>' +
          '</a>'
        );
      }).join('');
    });
  }

  document.addEventListener('click', function (e) {
    var toggle = e.target.closest('[data-wishlist-toggle]');
    if (toggle) {
      e.preventDefault();
      toggleWishlist({
        handle: toggle.getAttribute('data-product-handle'),
        title: toggle.getAttribute('data-product-title'),
        url: toggle.getAttribute('data-product-url'),
        image: toggle.getAttribute('data-product-image'),
        price: Number(toggle.getAttribute('data-product-price') || 0),
        available: true
      });
      return;
    }

    var rem = e.target.closest('[data-wishlist-remove]');
    if (rem) {
      var handle = rem.getAttribute('data-wishlist-remove');
      var list = getWishlist().filter(function (x) { return x.handle !== handle; });
      writeList(WISHLIST_KEY, list);
      syncWishlistUI();
    }
  });

  document.addEventListener('DOMContentLoaded', function () {
    syncWishlistUI();
    renderRecentlyViewed();
    refreshWishlistPrices();
    if (window.ZyloCurrentProduct) {
      recordRecentlyViewed(window.ZyloCurrentProduct);
    }
  });

  window.ZyloWishlist = { sync: syncWishlistUI, get: getWishlist, refresh: refreshWishlistPrices };
})();
