const preferenceKey = 'smartgridtwin.study-analytics.v1';
const allowedEvents = new Set(['study_open', 'study_comparison', 'study_export']);
const allowedHosts = new Set(['smartgridtwin.com', 'www.smartgridtwin.com']);
const measurementId = 'G-5KBEE6W3Y5';
let initialized = false;

function allowed() {
  try {
    return localStorage.getItem(preferenceKey) === 'on';
  } catch {
    return false;
  }
}

export function recordStudyEvent(event) {
  if (!allowedEvents.has(event) || !allowedHosts.has(location.hostname) || !allowed()) return;
  window.dataLayer ??= [];
  function tag() { window.dataLayer.push(arguments); }
  if (!initialized) {
    initialized = true;
    tag('js', new Date());
    tag('config', measurementId, {site_language: document.documentElement.lang, send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false});
    const loader = document.createElement('script');
    loader.async = true;
    loader.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
    document.head.append(loader);
  }
  tag('event', event, {site_language: document.documentElement.lang, page_location: `${location.origin}${location.pathname}`, page_referrer: ''});
}

const preference = document.getElementById('study-analytics');
if (preference) {
  preference.checked = allowed();
  preference.addEventListener('change', () => {
    const status = document.getElementById('analytics-status');
    try {
      localStorage.setItem(preferenceKey, preference.checked ? 'on' : 'off');
      status.textContent = preference.checked ? 'Analitik studi aktif.' : 'Analitik studi nonaktif.';
    } catch {
      preference.checked = false;
      status.textContent = 'Browser tidak dapat menyimpan preferensi analitik.';
    }
  });
  preference.disabled = false;
}
