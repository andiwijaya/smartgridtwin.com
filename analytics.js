(() => {
  if (!['smartgridtwin.com', 'www.smartgridtwin.com'].includes(location.hostname)) return;

  const measurementId = 'G-5KBEE6W3Y5';
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('js', new Date());
  gtag('config', measurementId);

  const tag = document.createElement('script');
  tag.async = true;
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
  document.head.append(tag);

  function trackDestination(event) {
    if (event.defaultPrevented || (event.type === 'auxclick' && event.button !== 1)) return;
    const link = event.currentTarget;
    const eventName = link.dataset.homeEvent;
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || link.target === '_blank') {
      gtag('event', eventName);
      return;
    }

    // Let the tag dispatch before leaving, including when the library is still loading.
    event.preventDefault();
    let navigated = false;
    function openDestination() {
      if (navigated) return;
      navigated = true;
      clearTimeout(fallback);
      location.assign(link.href);
    }
    const fallback = setTimeout(openDestination, 350);
    gtag('event', eventName, {event_callback: openDestination, event_timeout: 350});
  }

  for (const link of document.querySelectorAll('a[data-home-event]')) {
    link.addEventListener('click', trackDestination);
    link.addEventListener('auxclick', trackDestination);
  }
})();
