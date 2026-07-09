// WebSocket client — pushes live catalog, stock, and order events to the storefront.
(function () {
  const RECONNECT_MS = 3000;
  let socket = null;
  let reconnectTimer = null;

  function wsUrl() {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  function setLiveStatus(online) {
    const badge = document.getElementById('live-badge');
    if (!badge) return;
    badge.classList.toggle('offline', !online);
    badge.title = online ? 'Connected — prices and stock update live' : 'Reconnecting…';
  }

  function emit(name, detail) {
    window.dispatchEvent(new CustomEvent(name, { detail }));
  }

  function normalizeProduct(payload) {
    return payload && (payload.product || payload);
  }

  function handleMessage(event) {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }

    const { type, payload } = msg;

    switch (type) {
      case 'connected':
        setLiveStatus(true);
        break;

      case 'product:created': {
        const product = normalizeProduct(payload);
        emit('store:product-created', product);
        showLiveToast('New product added to the catalog');
        break;
      }

      case 'product:updated': {
        const product = normalizeProduct(payload);
        if (typeof cart !== 'undefined') cart.applyProductUpdate(product);
        emit('store:product-updated', product);
        break;
      }

      case 'product:deleted':
        emit('store:product-deleted', payload);
        showLiveToast('A product was removed from the catalog');
        break;

      case 'order:created':
        emit('store:order-created', payload);
        break;

      case 'order:updated':
        emit('store:order-updated', payload);
        break;

      default:
        break;
    }
  }

  function showLiveToast(message) {
    let toast = document.getElementById('live-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'live-toast';
      toast.className = 'live-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(showLiveToast._timer);
    showLiveToast._timer = setTimeout(() => toast.classList.remove('visible'), 3200);
  }

  function connect() {
    if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) {
      return;
    }

    socket = new WebSocket(wsUrl());

    socket.addEventListener('open', () => {
      setLiveStatus(true);
      clearTimeout(reconnectTimer);
    });

    socket.addEventListener('message', handleMessage);

    socket.addEventListener('close', () => {
      setLiveStatus(false);
      clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(connect, RECONNECT_MS);
    });

    socket.addEventListener('error', () => {
      setLiveStatus(false);
    });
  }

  function injectLiveBadge() {
    const nav = document.querySelector('nav.main-nav');
    if (!nav || document.getElementById('live-badge')) return;
    const badge = document.createElement('span');
    badge.id = 'live-badge';
    badge.className = 'live-badge';
    badge.innerHTML = '<span class="live-dot"></span> Live';
    nav.insertBefore(badge, nav.firstChild);
  }

  document.addEventListener('DOMContentLoaded', () => {
    injectLiveBadge();
    connect();
  });

  window.storeRealtime = { connect, showLiveToast };
})();
