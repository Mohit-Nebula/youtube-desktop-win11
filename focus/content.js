/**
 * YouTube Focus – Content Script (v3.6.0)
 * 1. Channel Name — Kitna Time Video Play Hua (Ultra-accurate DOM & metadata extraction)
 * 2. Separate Clickable "Pichle Din Ka Watch History" button & drawer
 * 3. Smooth Animated "Keval Video Mode" when video plays on YouTube
 */
(function () {
  'use strict';
  if (window.__ytfContentLoaded) return;
  window.__ytfContentLoaded = true;

  const MOTIVATIONAL_QUOTES = [
    { text: "You cannot change your future, but you can change your habits, and surely your habits will change your future.", author: "Dr. A.P.J. Abdul Kalam" },
    { text: "Dream is not that which you see while sleeping; it is something that does not let you sleep.", author: "Dr. A.P.J. Abdul Kalam" },
    { text: "If you want to shine like a sun, first burn like a sun.", author: "Dr. A.P.J. Abdul Kalam" },
    { text: "Arise, awake, and stop not till the goal is reached.", author: "Swami Vivekananda" },
    { text: "Take up one idea. Make that one idea your life; dream of it; think of it; live on that idea.", author: "Swami Vivekananda" },
    { text: "The greatest sin is to think yourself weak.", author: "Swami Vivekananda" },
    { text: "You could be good today. But instead you choose tomorrow.", author: "Marcus Aurelius" },
    { text: "Waste no more time arguing about what a good man should be. Be one.", author: "Marcus Aurelius" },
    { text: "It is not that we have a short time to live, but that we waste a lot of it.", author: "Seneca" },
    { text: "While we are postponing, life speeds by.", author: "Seneca" },
    { text: "How long are you going to wait before you demand the best for yourself?", author: "Epictetus" },
    { text: "We must all suffer one of two things: the pain of discipline or the pain of regret.", author: "Jim Rohn" },
    { text: "Genius is 1% talent and 99% hard work.", author: "Albert Einstein" },
    { text: "Small daily disciplines repeated consistently over time lead to monumental results.", author: "Robin Sharma" },
    { text: "You may delay, but time will not.", author: "Benjamin Franklin" },
    { text: "Cultivation of mind should be the ultimate aim of human existence.", author: "Dr. B.R. Ambedkar" },
  ];

  const TYPING_PARAGRAPHS = [
    "Discipline is the bridge between goals and accomplishment. Every moment you choose to study instead of scroll, you are investing in your future self. Great minds are built not by talent alone but by consistent daily effort and the courage to resist immediate gratification when greater rewards await ahead.",
    "Your future self is watching the choices you make today. Every hour spent learning instead of wasting time is a gift to the person you will become. Champions are not born with extraordinary talent; they are built through extraordinary dedication and relentless daily practice without excuses or shortcuts whatsoever.",
    "The difference between ordinary and extraordinary is practice. When everyone else is resting, the great ones are studying. When everyone else gives up, the resilient ones push harder. You have the potential to achieve anything you desire if you are willing to work for it every single day.",
    "Success in any field demands sacrifice. Giving up short-term entertainment for long-term achievement is the only path forward. Every question you solve today, every concept you master this week, compounds into mastery over months. Trust the process, embrace difficulty, and become who you are truly meant to be.",
    "Focus is the most powerful tool you possess. In a world of endless distractions, the ability to concentrate deeply on what matters most is your greatest competitive advantage. Guard your attention fiercely. Every moment of deep work counts. Your dreams are worth more than any video you will watch.",
  ];

  let settings = {
    blockShorts: true, blockInfiniteScroll: true, showHud: true,
    showSessionPrompt: true,
    timeLimitMinutes: 0,
    blurThumbnails: false, blurIntensity: 14, blurGrayscale: 70,
    blurHomeThumbnails: true, blurSidebarThumbnails: true,
    blurEndScreens: true, blurAvatars: false, blurSpotifyCovers: false,
    blurHoverReveal: false, blurUiOverlays: false,
    hideRecommended: true, hideComments: true,
    onlyVideoOnPlay: true, showPureVideoToast: true,
    hideEndScreens: true, hideLiveChat: false,
    hideHomeFeed: false, hideNotifications: false,
    hideMicButton: true, hideCreateButton: true, hideNotificationButton: true,
    showHeaderQuickTools: true,
    autoPauseOnTabSwitch: false,
    autoPipOnTabSwitch: false, pipWidth: 480, pipHeight: 270, pipMode: 'auto',
    animationScale: 1, applyAnimScaleToPage: false,
    defaultPlaybackSpeed: 1,
    strictMode: false,
    spCleanUi: true, spRepositionHeader: true,
    spZenMode: false, spHidePromos: true, spHidePodcasts: false,
    spTheme: 'spotify-dark'
  };

  let stats = { todayDate: today(), watchTimeSeconds: 0, totalOpenTimeSeconds: 0, playedVideoIds: [], channels: {} };

  let timerState = {
    running: false, paused: false, remainingSeconds: 0,
    totalDurationSeconds: 0, blocked: false, sessionDate: today()
  };

  let pomodoroState = {
    active: false, phase: 'study', remainingSeconds: 0,
    studyMinutes: 25, breakMinutes: 5, cycleCount: 0
  };

  const IS_YOUTUBE = location.hostname.includes('youtube.com');
  const IS_SPOTIFY = location.hostname.includes('spotify.com');

  let activeVideoEl = null, currentVideoId = null, currentVideoPlayDuration = 0;
  let pendingSaveTimeout = null, panelOpen = false, infiniteScrollBannerAdded = false;
  let currentQuoteIndex = 0, sessionPromptDismissed = false;
  let wasPureVideoPlaying = false, zenToastTimeout = null;
  let cachedMetaVideoId = null, cachedChannelName = null, cachedVideoTitle = null;
  let lastRenderedChannelsSig = '', lastMastheadHover = false;
  let lastStatsSaveAt = 0, dirtyWatchStats = false;
  let cachedTsTime = null, cachedTsOpen = null, cachedTsCount = null;
  let cachedPanelTime = null, cachedPanelOpen = null, cachedPanelCount = null, cachedPanelChBox = null;
  let cachedLcdEl = null, cachedLcdTime = null, cachedLcdLabel = null, cachedLcdRing = null;
  let lastLcdVisible = false, lastLcdPaused = false, lastLcdBreak = false;
  let lastTrigTimerActive = false;
  let activePipWindow = null, pipPlaceholder = null, pipVideoRef = null, pipVideoPrevStyle = '';
  let pipMediaSessionWired = false;

  function getTimerRemaining() {
    if (!timerState) return 0;
    if (timerState.running && !timerState.paused && !timerState.blocked && timerState.endTime) {
      return Math.max(0, Math.ceil((timerState.endTime - Date.now()) / 1000));
    }
    return Math.max(0, timerState.remainingSeconds || 0);
  }
  function getPomodoroRemaining() {
    if (!pomodoroState) return 0;
    if (pomodoroState.active && pomodoroState.endTime) {
      return Math.max(0, Math.ceil((pomodoroState.endTime - Date.now()) / 1000));
    }
    return Math.max(0, pomodoroState.remainingSeconds || 0);
  }

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
  }

  function isContextValid() {
    try { return !!(typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.id); }
    catch (_) { return false; }
  }
  function safeSendMessage(msg, cb) {
    if (!isContextValid()) return;
    try {
      chrome.runtime.sendMessage(msg, (res) => {
        void chrome.runtime?.lastError;
        if (cb) cb(res);
      });
    } catch (_) {}
  }
  function safeStorageSet(obj, cb) {
    if (!isContextValid()) return;
    try {
      chrome.storage.local.set(obj, () => {
        void chrome.runtime?.lastError;
        if (cb) cb();
      });
    } catch (_) {}
  }
  function safeStorageGet(keys, cb) {
    if (!isContextValid()) return;
    try {
      chrome.storage.local.get(keys, (data) => {
        if (chrome.runtime?.lastError || !data) return;
        cb(data);
      });
    } catch (_) {}
  }

  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
  function fmt(s) {
    if (!s || s < 0) s = 0;
    s = Math.floor(s);
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h > 0 ? `${h}h ${m}m ${sec}s` : `${m}m ${sec}s`;
  }
  function fmtCD(sec) {
    if (!sec || sec <= 0) return '0:00';
    sec = Math.ceil(sec);
    return `${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`;
  }
  const CIRC = 2 * Math.PI * 9;

  function mergeChannels(existing = {}, incoming = {}) {
    const merged = { ...existing };
    for (const [chName, chData] of Object.entries(incoming || {})) {
      if (!chData) continue;
      if (!merged[chName]) {
        merged[chName] = {
          watchSeconds: chData.watchSeconds || 0,
          videosCount: chData.videosCount || (chData.videoIds?.length || 0),
          videoIds: Array.isArray(chData.videoIds) ? [...chData.videoIds] : [],
          videos: chData.videos ? { ...chData.videos } : {}
        };
      } else {
        const prevIds = Array.isArray(merged[chName].videoIds) ? merged[chName].videoIds : [];
        const nextIds = Array.isArray(chData.videoIds) ? chData.videoIds : [];
        const unionIds = Array.from(new Set([...prevIds, ...nextIds]));

        const prevVids = merged[chName].videos || {};
        const nextVids = chData.videos || {};
        const mergedVids = { ...prevVids };
        for (const [vidId, vObj] of Object.entries(nextVids)) {
          if (!mergedVids[vidId]) {
            mergedVids[vidId] = { ...vObj };
          } else {
            mergedVids[vidId] = {
              title: vObj.title || mergedVids[vidId].title || 'Video',
              watchSeconds: Math.max(mergedVids[vidId].watchSeconds || 0, vObj.watchSeconds || 0)
            };
          }
        }

        merged[chName] = {
          watchSeconds: Math.max(merged[chName].watchSeconds || 0, chData.watchSeconds || 0),
          videosCount: Math.max(merged[chName].videosCount || 0, chData.videosCount || 0, unionIds.length),
          videoIds: unionIds,
          videos: mergedVids
        };
      }
    }
    if (merged['YouTube Video'] && (merged['YouTube Video'].watchSeconds || 0) <= 0) {
      delete merged['YouTube Video'];
    }
    return merged;
  }

  let heartbeatPort = null;
  function connectHeartbeat() {
    if (!isContextValid()) return;
    try {
      heartbeatPort = chrome.runtime.connect({ name: 'yt_focus_heartbeat' });
      heartbeatPort.onDisconnect.addListener(() => {
        void chrome.runtime?.lastError;
        heartbeatPort = null;
        if (isContextValid()) setTimeout(connectHeartbeat, 2500);
      });
    } catch (_) {}
  }
  connectHeartbeat();

  function applyClasses() {
    const root = document.documentElement;
    root.setAttribute('data-ytf-theme', settings.spTheme || 'spotify-dark');
    applyAnimationScale();
    if (IS_SPOTIFY) {
      root.classList.toggle('ytf-spotify-clean', settings.spCleanUi !== false);
      root.classList.toggle('ytf-spotify-reposition', settings.spRepositionHeader !== false);
      root.classList.toggle('ytf-spotify-zen', !!settings.spZenMode);
      root.classList.toggle('ytf-spotify-hide-promos', settings.spHidePromos !== false);
      root.classList.toggle('ytf-spotify-hide-podcasts', !!settings.spHidePodcasts);
      applyBlurThumbnails();
      cleanSpotifyClutter();
      return;
    }
    if (!IS_YOUTUBE) return;
    document.documentElement.classList.toggle('yt-block-shorts',     !!settings.blockShorts);
    document.documentElement.classList.toggle('yt-block-scroll',     !!settings.blockInfiniteScroll);
    document.documentElement.classList.toggle('yt-hide-sidebar',     !!settings.hideRecommended);
    document.documentElement.classList.toggle('yt-hide-comments',    !!settings.hideComments);
    document.documentElement.classList.toggle('yt-hide-endscreens',  settings.hideEndScreens !== false);
    document.documentElement.classList.toggle('yt-hide-livechat',    !!settings.hideLiveChat);
    document.documentElement.classList.toggle('yt-hide-homefeed',    !!settings.hideHomeFeed);
    document.documentElement.classList.toggle('yt-hide-notif',       !!settings.hideNotifications);
    document.documentElement.classList.toggle('yt-hide-mic',         settings.hideMicButton !== false);
    document.documentElement.classList.toggle('yt-hide-create',      settings.hideCreateButton !== false);
    document.documentElement.classList.toggle('yt-hide-notif-btn',   settings.hideNotificationButton !== false);
    document.documentElement.classList.toggle('yt-hide-quick-tools', settings.showHeaderQuickTools === false);
    document.documentElement.classList.toggle('yt-hide-hud',         settings.showHud === false);
    syncHeaderQuickTools();
    applyBlurThumbnails();
    applyDefaultPlaybackSpeed();
    setupAutoPipMediaSession();
    resizeActivePip();
    syncPureVideoFocusMode();
  }

  const ANIM_STYLE_ID = 'ytf-anim-scale-style';
  let lastAnimSig = '';
  function getAnimScale() {
    const raw = Number(settings.animationScale);
    return Number.isFinite(raw) ? Math.max(0, Math.min(2.5, raw)) : 1;
  }
  function applyAnimationScale() {
    const scale = getAnimScale();
    document.documentElement.style.setProperty('--ytf-anim-scale', String(scale));
    const applyPage = !!settings.applyAnimScaleToPage;
    const sig = `${scale}:${applyPage}`;
    let el = document.getElementById(ANIM_STYLE_ID);
    if (sig === lastAnimSig && (el || (scale === 1 && !applyPage))) return;
    lastAnimSig = sig;
    if (scale === 0) {
      if (!el) { el = document.createElement('style'); el.id = ANIM_STYLE_ID; document.head.appendChild(el); }
      const extSel = '#ytf-popup-panel, #ytf-popup-panel *, #ytf-popup-overlay .ytf-backdrop, #ytf-session-prompt-overlay, #ytf-session-prompt-overlay *, #ytf-timeup-overlay, #ytf-timeup-overlay *, #ytf-pomodoro-study-overlay, #ytf-pomodoro-study-overlay *, #ytf-typing-modal, #ytf-typing-modal *, #ytf-zen-toast, #ytf-live-countdown, #ytf-live-countdown *, #ytf-trigger-btn, #ytf-trigger-btn::after, #ytf-pip-btn, #ytf-topbar-stats, #masthead-container';
      const pageSel = applyPage ? ', ytd-app *:not(video), tp-yt-app-drawer, tp-yt-paper-dialog' : '';
      el.textContent = `${extSel}${pageSel} { animation-duration: 0.001ms !important; animation-delay: 0ms !important; transition-duration: 0.001ms !important; transition-delay: 0ms !important; }`;
    } else if (applyPage && scale !== 1) {
      if (!el) { el = document.createElement('style'); el.id = ANIM_STYLE_ID; document.head.appendChild(el); }
      const ms = Math.round(180 * scale);
      el.textContent = `ytd-watch-flexy *, ytd-rich-item-renderer, ytd-compact-video-renderer, tp-yt-app-drawer, tp-yt-paper-dialog, #masthead-container { transition-duration: ${ms}ms !important; }`;
    } else if (el) {
      el.textContent = '';
    }
  }

  function applyDefaultPlaybackSpeed() {
    if (!IS_YOUTUBE || !activeVideoEl) return;
    const speed = Number(settings.defaultPlaybackSpeed);
    if (Number.isFinite(speed) && speed >= 0.5 && speed <= 4 && Math.abs(activeVideoEl.playbackRate - speed) > 0.01) {
      activeVideoEl.playbackRate = speed;
    }
  }

  window.addEventListener('mousemove', (e) => {
    if (!wasPureVideoPlaying) return;
    if (e.clientY <= 65 && !lastMastheadHover) {
      lastMastheadHover = true;
      document.documentElement.classList.add('yt-masthead-hover');
    } else if (e.clientY > 115 && lastMastheadHover) {
      lastMastheadHover = false;
      document.documentElement.classList.remove('yt-masthead-hover');
    }
  }, { passive: true });

  function showZenFocusToast(msg) {
    if (!document.body) return;
    let toast = document.getElementById('ytf-zen-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'ytf-zen-toast';
      document.body.appendChild(toast);
    }
    toast.innerHTML = `<span>🎬</span><span>${msg}</span>`;
    toast.classList.add('show');
    if (zenToastTimeout) clearTimeout(zenToastTimeout);
    zenToastTimeout = setTimeout(() => {
      toast.classList.remove('show');
    }, 2600);
  }

  function syncPureVideoFocusMode() {
    const isWatchPage = location.pathname.startsWith('/watch');
    const isVideoPlaying = !!(activeVideoEl && !activeVideoEl.paused && !activeVideoEl.ended && activeVideoEl.readyState >= 2);
    const shouldActivate = isWatchPage && isVideoPlaying && (settings.onlyVideoOnPlay !== false);

    if (shouldActivate !== wasPureVideoPlaying) {
      document.documentElement.classList.toggle('yt-pure-video-playing', shouldActivate);
      if (!shouldActivate && lastMastheadHover) {
        lastMastheadHover = false;
        document.documentElement.classList.remove('yt-masthead-hover');
      }
      if (shouldActivate && settings.showPureVideoToast !== false) {
        showZenFocusToast('Keval Video Mode Active ✨ (Pause ya Top Hover par Controls dikhenge)');
      }
      if (!shouldActivate && !document.hidden) {
        updateTopbarStats();
      }
      wasPureVideoPlaying = shouldActivate;
    }
  }

  const BLUR_ID = 'ytf-blur-style';
  let lastBlurSig = '';
  function applyBlurThumbnails() {
    let el = document.getElementById(BLUR_ID);
    const raw = Number(settings.blurIntensity);
    const px = Number.isFinite(raw) ? Math.max(0, Math.min(32, Math.round(raw))) : 14;
    const rawGray = Number(settings.blurGrayscale);
    const grayPct = Number.isFinite(rawGray) ? Math.max(0, Math.min(100, Math.round(rawGray))) : 70;
    const filterVal = `blur(${px}px) grayscale(${grayPct}%)`;
    const on = !!settings.blurThumbnails && px > 0;
    const bHome = on && settings.blurHomeThumbnails !== false;
    const bSide = on && settings.blurSidebarThumbnails !== false;
    const bEnd = on && settings.blurEndScreens !== false;
    const bAv = on && !!settings.blurAvatars;
    const bSp = !!settings.blurSpotifyCovers && px > 0;
    const bHover = (on || bSp) && !!settings.blurHoverReveal;
    const bUi = !!settings.blurUiOverlays && px > 0;

    const sig = `${on}|${px}|${grayPct}|${bHome}|${bSide}|${bEnd}|${bAv}|${bSp}|${bHover}|${bUi}|${IS_SPOTIFY}`;
    if (sig === lastBlurSig && el) return;
    lastBlurSig = sig;

    const rules = [];
    if (IS_SPOTIFY) {
      if (bSp) {
        const spSel = '.cover-art-image, [data-testid="cover-art-image"], img[data-testid="entity-image"], [data-testid="now-playing-widget"] img';
        rules.push(`${spSel} { filter: ${filterVal} !important; }`);
        if (bHover) {
          rules.push(`${spSel}:hover, [data-testid="card-image"]:hover img { filter: none !important; }`);
        }
      }
    } else if (IS_YOUTUBE) {
      const sels = [];
      const hoverSels = [];
      if (bHome) {
        sels.push(
          'ytd-browse ytd-thumbnail img',
          'ytd-search ytd-thumbnail img',
          'ytd-rich-item-renderer yt-image img',
          'ytd-grid-video-renderer ytd-thumbnail img',
          'ytd-video-renderer ytd-thumbnail img',
          'ytd-playlist-thumbnail img',
          'ytd-rich-thumbnail img',
          'ytd-moving-thumbnail img'
        );
        hoverSels.push(
          'ytd-rich-item-renderer:hover ytd-thumbnail img',
          'ytd-rich-item-renderer:hover yt-image img',
          'ytd-video-renderer:hover ytd-thumbnail img',
          'ytd-grid-video-renderer:hover ytd-thumbnail img',
          'ytd-thumbnail:hover img'
        );
      }
      if (bSide) {
        sels.push(
          '#secondary ytd-thumbnail img',
          '#related ytd-thumbnail img',
          'ytd-compact-video-renderer ytd-thumbnail img',
          'ytd-compact-video-renderer yt-image img',
          'ytd-watch-next-secondary-results-renderer ytd-thumbnail img'
        );
        hoverSels.push(
          'ytd-compact-video-renderer:hover ytd-thumbnail img',
          'ytd-compact-video-renderer:hover yt-image img'
        );
      }
      if (bEnd) {
        sels.push('.ytp-videowall-still-image', '.ytp-ce-element img', '.ytp-pause-overlay img');
        hoverSels.push('.ytp-videowall-still:hover .ytp-videowall-still-image', '.ytp-ce-element:hover img');
      }
      if (bAv) {
        sels.push(
          '#avatar img',
          'yt-img-shadow#avatar img',
          'ytd-channel-renderer img',
          '#author-thumbnail img',
          'ytd-video-owner-renderer yt-img-shadow img'
        );
        hoverSels.push('#avatar:hover img', '#author-thumbnail:hover img');
      }
      if (sels.length > 0) {
        rules.push(`${sels.join(', ')} { filter: ${filterVal} !important; }`);
        rules.push(`
          ytd-thumbnail-overlay-time-status-renderer,
          ytd-thumbnail-overlay-time-status-renderer *,
          #video-title, yt-formatted-string#video-title,
          h3.ytd-rich-grid-video-renderer, h3.ytd-compact-video-renderer,
          video.html5-main-video, video.video-stream { filter: none !important; }
        `);
        if (bHover && hoverSels.length > 0) {
          rules.push(`${hoverSels.join(', ')} { filter: none !important; }`);
        }
      }
    }

    if (bUi) {
      const uiBlur = Math.max(2, Math.min(24, Math.round(px * 0.75)));
      rules.push(`
        #ytf-popup-panel, #ytf-topbar-stats, #ytf-live-countdown, #ytf-zen-toast,
        #ytf-popup-overlay .ytf-backdrop, #ytf-session-prompt-overlay, #ytf-typing-modal {
          backdrop-filter: blur(${uiBlur}px) !important;
          -webkit-backdrop-filter: blur(${uiBlur}px) !important;
        }
      `);
    }

    if (rules.length > 0) {
      if (!el) { el = document.createElement('style'); el.id = BLUR_ID; document.head.appendChild(el); }
      el.textContent = rules.join('\n');
    } else if (el) {
      el.textContent = '';
    }
  }

  function redirectShorts() {
    if (!IS_YOUTUBE || !settings.blockShorts) return;
    const p = location.pathname;
    if (p.startsWith('/shorts/')) {
      const id = p.split('/')[2];
      if (id) location.replace(`https://www.youtube.com/watch?v=${id}`);
    }
  }

  function handleScroll() {
    if (!IS_YOUTUBE) return;
    if (!settings.blockInfiniteScroll) { removeBanner(); return; }
    const isFeed = location.pathname === '/' || location.pathname === '/feed/subscriptions';
    if (!isFeed) return;
    const cont = document.querySelector(
      'ytd-browse[page-subtype="home"] ytd-continuation-item-renderer,' +
      'ytd-browse[page-subtype="subscriptions"] ytd-continuation-item-renderer'
    );
    if (cont && !infiniteScrollBannerAdded) insertBanner(cont);
  }
  function insertBanner(ref) {
    if (document.getElementById('ytf-break-banner-box')) return;
    const b = document.createElement('div');
    b.id = 'ytf-break-banner-box'; b.className = 'yt-focus-break-banner';
    b.innerHTML = `<h3>🛑 Infinite Scrolling Blocked</h3><p>Doom-scrolling se bachiye — padhai zyada zaroori hai!</p><button class="yt-focus-load-more-btn" id="ytf-load-once">Aur load karein (Once)</button>`;
    ref.parentNode.insertBefore(b, ref);
    infiniteScrollBannerAdded = true;
    document.getElementById('ytf-load-once')?.addEventListener('click', () => {
      document.documentElement.classList.remove('yt-block-scroll');
      b.remove(); infiniteScrollBannerAdded = false;
      setTimeout(() => { if (settings.blockInfiniteScroll) document.documentElement.classList.add('yt-block-scroll'); }, 3500);
    });
  }
  function removeBanner() {
    const b = document.getElementById('ytf-break-banner-box'); if (b) b.remove();
    infiniteScrollBannerAdded = false;
  }

  function hookVideo() {
    if (activeVideoEl && (activeVideoEl.isConnected || (activePipWindow && !activePipWindow.closed))) return;
    const v = document.querySelector('video.video-stream.html5-main-video') || document.querySelector('video');
    if (v && v !== activeVideoEl) {
      activeVideoEl = v;
      currentVideoPlayDuration = 0;
      extractVid();
      v.addEventListener('play', () => {
        applyDefaultPlaybackSpeed();
        syncPureVideoFocusMode();
      });
      v.addEventListener('playing', () => syncPureVideoFocusMode());
      v.addEventListener('pause', () => {
        syncPureVideoFocusMode();
        if (dirtyWatchStats) persistStats();
      });
      v.addEventListener('ended', () => {
        syncPureVideoFocusMode();
        if (dirtyWatchStats) persistStats();
      });
      v.addEventListener('loadedmetadata', applyDefaultPlaybackSpeed);
      applyDefaultPlaybackSpeed();
    }
  }
  function extractVid() {
    const v = new URLSearchParams(location.search).get('v');
    if (v && v !== currentVideoId) {
      currentVideoId = v;
      currentVideoPlayDuration = 0;
      cachedMetaVideoId = null;
      cachedChannelName = null;
      cachedVideoTitle = null;
    }
  }

  function extractChannelName() {
    if (!location.pathname.startsWith('/watch')) return null;
    const selectors = [
      'ytd-watch-metadata #owner ytd-channel-name #text a',
      'ytd-watch-metadata ytd-video-owner-renderer ytd-channel-name #text a',
      'ytd-watch-metadata #channel-name yt-formatted-string a',
      'ytd-watch-metadata #channel-name a.yt-simple-endpoint',
      'ytd-video-owner-renderer ytd-channel-name #text a',
      '#owner #channel-name a',
      'ytd-watch-metadata ytd-channel-name #text a',
      '#upload-info #channel-name a',
      'ytd-video-owner-renderer #channel-name a',
      'ytd-channel-name yt-formatted-string a',
      'ytd-channel-name yt-attributed-string a',
      '#owner ytd-channel-name a',
      '#text.ytd-channel-name a',
      'ytd-watch-metadata #channel-name #text',
      '.ytp-title-channel-name'
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el.textContent) {
        const line = el.textContent.split('\n').map(s => s.trim()).filter(Boolean)[0];
        if (line) return line;
      }
    }
    const ownerBlock = document.querySelector('ytd-watch-flexy #owner #channel-name');
    if (ownerBlock && ownerBlock.textContent) {
      const firstLine = ownerBlock.textContent.split('\n').map(s => s.trim()).filter(Boolean)[0];
      if (firstLine) return firstLine;
    }
    const microAuthor = document.querySelector('span[itemprop="author"] link[itemprop="name"]');
    if (microAuthor && microAuthor.getAttribute('content')?.trim()) {
      return microAuthor.getAttribute('content').trim();
    }
    const metaAuthor = document.querySelector('meta[itemprop="author"]');
    if (metaAuthor && metaAuthor.content && metaAuthor.content.trim()) {
      return metaAuthor.content.trim();
    }
    return null;
  }

  function extractVideoTitle() {
    if (!location.pathname.startsWith('/watch')) return 'Video';
    const titleSelectors = [
      'ytd-watch-metadata h1 yt-formatted-string',
      'ytd-watch-metadata h1 yt-attributed-string',
      '#title h1 yt-formatted-string',
      'h1.title yt-formatted-string'
    ];
    for (const sel of titleSelectors) {
      const el = document.querySelector(sel);
      if (el && el.textContent && el.textContent.trim()) {
        return el.textContent.trim();
      }
    }
    if (document.title) {
      const clean = document.title.replace(/^\(\d+\)\s*/, '').replace(/\s*-\s*YouTube$/i, '').trim();
      if (clean && clean !== 'YouTube') return clean;
    }
    return 'Video';
  }

  function tickWatchTracker() {
    if (!IS_YOUTUBE) return;
    if (timerState.blocked || (pomodoroState.active && pomodoroState.phase === 'study')) {
      pauseActiveVideo();
      syncPureVideoFocusMode();
      return;
    }
    const promptEl = document.getElementById('ytf-session-prompt-overlay');
    if (promptEl?.classList.contains('show')) {
      pauseActiveVideo();
      syncPureVideoFocusMode();
      return;
    }

    hookVideo();
    extractVid();
    syncPureVideoFocusMode();

    if (activeVideoEl && !activeVideoEl.paused && !activeVideoEl.ended && activeVideoEl.readyState >= 2) {
      const d = today();
      if (stats.todayDate !== d) {
        stats.todayDate = d;
        stats.watchTimeSeconds = 0;
        stats.totalOpenTimeSeconds = 0;
        stats.playedVideoIds = [];
        stats.channels = {};
      }

      stats.watchTimeSeconds++;
      currentVideoPlayDuration++;

      let justCountedNewVideo = false;
      if (currentVideoId && currentVideoPlayDuration >= 2 && !stats.playedVideoIds.includes(currentVideoId)) {
        stats.playedVideoIds.push(currentVideoId);
        justCountedNewVideo = true;
      }

      if (cachedMetaVideoId !== currentVideoId) {
        cachedMetaVideoId = currentVideoId;
        cachedChannelName = extractChannelName();
        cachedVideoTitle = extractVideoTitle();
      } else {
        if (!cachedChannelName) cachedChannelName = extractChannelName();
        if (!cachedVideoTitle || cachedVideoTitle === 'Video') cachedVideoTitle = extractVideoTitle();
      }
      const detectedName = cachedChannelName;
      const chName = detectedName || 'YouTube Video';
      const vidTitle = cachedVideoTitle || 'Video';

      if (!stats.channels) stats.channels = {};

      if (detectedName && stats.channels['YouTube Video']) {
        const fb = stats.channels['YouTube Video'];
        if (!stats.channels[detectedName]) {
          stats.channels[detectedName] = { watchSeconds: 0, videosCount: 0, videoIds: [], videos: {} };
        }
        const targetCh = stats.channels[detectedName];
        if (!targetCh.videos) targetCh.videos = {};

        if (currentVideoId && fb.videos && fb.videos[currentVideoId]) {
          const movedSec = fb.videos[currentVideoId].watchSeconds || 0;
          targetCh.watchSeconds = (targetCh.watchSeconds || 0) + movedSec;
          fb.watchSeconds = Math.max(0, (fb.watchSeconds || 0) - movedSec);
          if (!targetCh.videos[currentVideoId]) {
            targetCh.videos[currentVideoId] = { title: vidTitle, watchSeconds: movedSec };
          } else {
            targetCh.videos[currentVideoId].watchSeconds += movedSec;
          }
          delete fb.videos[currentVideoId];
          fb.videoIds = (fb.videoIds || []).filter(id => id !== currentVideoId);
          fb.videosCount = fb.videoIds.length;
          if (!targetCh.videoIds.includes(currentVideoId)) targetCh.videoIds.push(currentVideoId);
          targetCh.videosCount = targetCh.videoIds.length;
        } else if ((fb.watchSeconds || 0) > 0 && (!fb.videoIds || fb.videoIds.length <= 1)) {
          targetCh.watchSeconds = (targetCh.watchSeconds || 0) + (fb.watchSeconds || 0);
          fb.watchSeconds = 0;
        }
        if ((fb.watchSeconds || 0) <= 0 && (!fb.videoIds || fb.videoIds.length === 0)) {
          delete stats.channels['YouTube Video'];
        }
      }

      if (!stats.channels[chName]) {
        stats.channels[chName] = { watchSeconds: 0, videosCount: 0, videoIds: [], videos: {} };
      }
      stats.channels[chName].watchSeconds = (stats.channels[chName].watchSeconds || 0) + 1;

      if (currentVideoId) {
        if (!stats.channels[chName].videos) stats.channels[chName].videos = {};
        if (!stats.channels[chName].videos[currentVideoId]) {
          stats.channels[chName].videos[currentVideoId] = { title: vidTitle, watchSeconds: 0 };
        }
        stats.channels[chName].videos[currentVideoId].title = vidTitle;
        stats.channels[chName].videos[currentVideoId].watchSeconds =
          (stats.channels[chName].videos[currentVideoId].watchSeconds || 0) + 1;

        if (currentVideoPlayDuration >= 2) {
          stats.channels[chName].videoIds = stats.channels[chName].videoIds || [];
          if (!stats.channels[chName].videoIds.includes(currentVideoId)) {
            stats.channels[chName].videoIds.push(currentVideoId);
          }
          stats.channels[chName].videosCount = Math.max(
            stats.channels[chName].videosCount || 0,
            stats.channels[chName].videoIds.length
          );
        }
      }

      if (!document.hidden) {
        if (!wasPureVideoPlaying || lastMastheadHover) updateTopbarStats();
        if (panelOpen) updatePopupPanelStats();
      }

      dirtyWatchStats = true;
      if (justCountedNewVideo) {
        persistStats();
      } else {
        scheduleSave();
      }
    }
  }

  function scheduleSave() {
    if (pendingSaveTimeout) return;
    const elapsed = Date.now() - lastStatsSaveAt;
    const delay = Math.max(1000, 5000 - elapsed);
    pendingSaveTimeout = setTimeout(() => { pendingSaveTimeout = null; persistStats(); }, delay);
  }

  function persistStats() {
    dirtyWatchStats = false;
    lastStatsSaveAt = Date.now();
    const d = today();
    safeStorageGet(['yt_focus_history', 'yt_focus_stats'], (data) => {
      const history = data.yt_focus_history || {};
      const existingDay = history[d] || {};
      const storedStats = data.yt_focus_stats || {};

      if (storedStats.todayDate === d) {
        stats.totalOpenTimeSeconds = Math.max(stats.totalOpenTimeSeconds || 0, storedStats.totalOpenTimeSeconds || 0);
        stats.watchTimeSeconds = Math.max(stats.watchTimeSeconds || 0, storedStats.watchTimeSeconds || 0);
        stats.playedVideoIds = Array.from(new Set([...(storedStats.playedVideoIds || []), ...(stats.playedVideoIds || [])]));
        stats.channels = mergeChannels(storedStats.channels || {}, stats.channels || {});
      }

      history[d] = {
        ...existingDay,
        watchTimeSeconds: Math.max(existingDay.watchTimeSeconds || 0, stats.watchTimeSeconds || 0),
        totalOpenTimeSeconds: Math.max(existingDay.totalOpenTimeSeconds || 0, stats.totalOpenTimeSeconds || 0, stats.watchTimeSeconds || 0),
        videosWatched: Math.max(existingDay.videosWatched || 0, stats.playedVideoIds.length),
        channels: mergeChannels(existingDay.channels || {}, stats.channels || {}),
        sessions: existingDay.sessions || []
      };
      safeStorageSet({ yt_focus_stats: stats, yt_focus_history: history });
    });
  }

  function getPipDimensions() {
    const rw = Number(settings.pipWidth);
    const rh = Number(settings.pipHeight);
    return {
      width: Number.isFinite(rw) ? Math.max(240, Math.min(960, Math.round(rw))) : 480,
      height: Number.isFinite(rh) ? Math.max(135, Math.min(540, Math.round(rh))) : 270
    };
  }

  function resizeActivePip() {
    if (!activePipWindow || activePipWindow.closed) return;
    try {
      const { width, height } = getPipDimensions();
      activePipWindow.resizeTo(width, height);
    } catch (_) {}
  }

  function restoreVideoFromDocPip() {
    if (pipVideoRef && pipPlaceholder && pipPlaceholder.parentNode) {
      try {
        pipVideoRef.style.cssText = pipVideoPrevStyle;
        pipPlaceholder.parentNode.insertBefore(pipVideoRef, pipPlaceholder.nextSibling);
        pipPlaceholder.remove();
      } catch (_) {}
    }
    pipPlaceholder = null;
    pipVideoRef = null;
    pipVideoPrevStyle = '';
    activePipWindow = null;
  }

  async function exitCustomPip() {
    if (activePipWindow && !activePipWindow.closed) {
      try { activePipWindow.close(); } catch (_) {}
      restoreVideoFromDocPip();
    }
    if (document.pictureInPictureElement) {
      try { await document.exitPictureInPicture(); } catch (_) {}
    }
  }

  async function enterCustomPip(isAuto = false) {
    if (!IS_YOUTUBE) return { status: 'not_yt' };
    hookVideo();
    const v = activeVideoEl || document.querySelector('video.video-stream.html5-main-video') || document.querySelector('video');
    if (!v || v.readyState < 1) return { status: 'no_video' };
    if (isAuto && (v.paused || v.ended)) return { status: 'paused' };
    if (activePipWindow && !activePipWindow.closed) {
      resizeActivePip();
      return { status: 'already_open' };
    }
    if (document.pictureInPictureElement) {
      return { status: 'already_open' };
    }

    const { width, height } = getPipDimensions();
    const preferNative = settings.pipMode === 'native';

    if (!preferNative && 'documentPictureInPicture' in window && typeof window.documentPictureInPicture.requestWindow === 'function') {
      try {
        const pipWin = await window.documentPictureInPicture.requestWindow({ width, height });
        activePipWindow = pipWin;
        const doc = pipWin.document;
        doc.title = 'YouTube Focus PiP';
        const style = doc.createElement('style');
        style.textContent = `
          html, body { margin:0; padding:0; width:100%; height:100%; overflow:hidden; background:#000; font-family:system-ui,sans-serif; }
          .ytf-pip-wrap { position:relative; width:100%; height:100%; display:flex; align-items:center; justify-content:center; }
          video { width:100% !important; height:100% !important; object-fit:contain !important; position:static !important; left:auto !important; top:auto !important; background:#000; }
          .ytf-pip-bar { position:absolute; left:0; right:0; bottom:0; display:flex; align-items:center; justify-content:center; gap:8px; padding:8px; background:linear-gradient(transparent,rgba(0,0,0,.85)); opacity:0; transition:opacity .15s ease; }
          .ytf-pip-wrap:hover .ytf-pip-bar { opacity:1; }
          .ytf-pip-btn { background:rgba(255,255,255,.16); color:#fff; border:1px solid rgba(255,255,255,.22); border-radius:999px; padding:5px 11px; font-size:11.5px; font-weight:700; cursor:pointer; }
          .ytf-pip-btn:hover { background:rgba(255,42,84,.85); border-color:transparent; }
        `;
        doc.head.appendChild(style);
        const wrap = doc.createElement('div');
        wrap.className = 'ytf-pip-wrap';
        const bar = doc.createElement('div');
        bar.className = 'ytf-pip-bar';
        bar.innerHTML = `
          <button class="ytf-pip-btn" id="p-back">-10s</button>
          <button class="ytf-pip-btn" id="p-pp">${v.paused ? '▶ Play' : '⏸ Pause'}</button>
          <button class="ytf-pip-btn" id="p-fwd">+10s</button>
          <button class="ytf-pip-btn" id="p-close">↩ Tab</button>
        `;
        wrap.appendChild(bar);
        doc.body.appendChild(wrap);

        pipPlaceholder = document.createComment('ytf-pip-placeholder');
        pipVideoRef = v;
        pipVideoPrevStyle = v.style.cssText || '';
        v.parentNode.insertBefore(pipPlaceholder, v);
        wrap.insertBefore(v, bar);

        const ppBtn = doc.getElementById('p-pp');
        const syncPp = () => { if (ppBtn) ppBtn.textContent = v.paused ? '▶ Play' : '⏸ Pause'; };
        v.addEventListener('play', syncPp);
        v.addEventListener('pause', syncPp);
        doc.getElementById('p-back')?.addEventListener('click', () => { v.currentTime = Math.max(0, v.currentTime - 10); });
        doc.getElementById('p-fwd')?.addEventListener('click', () => { v.currentTime = Math.min(v.duration || 1e9, v.currentTime + 10); });
        ppBtn?.addEventListener('click', () => { v.paused ? v.play().catch(() => {}) : v.pause(); });
        doc.getElementById('p-close')?.addEventListener('click', () => pipWin.close());
        pipWin.addEventListener('pagehide', restoreVideoFromDocPip, { once: true });
        return { status: 'ok', mode: 'document' };
      } catch (_) {
        // Fallback to native PiP below if blocked or unsupported
      }
    }

    if (document.pictureInPictureEnabled && typeof v.requestPictureInPicture === 'function') {
      try {
        await v.requestPictureInPicture();
        return { status: 'ok', mode: 'native' };
      } catch (_) {
        return { status: 'blocked' };
      }
    }
    return { status: 'unsupported' };
  }

  function setupAutoPipMediaSession() {
    if (!IS_YOUTUBE || !('mediaSession' in navigator) || pipMediaSessionWired) return;
    pipMediaSessionWired = true;
    try {
      navigator.mediaSession.setActionHandler('enterpictureinpicture', () => {
        if (settings.autoPipOnTabSwitch) enterCustomPip(true);
      });
    } catch (_) {}
  }

  function pauseActiveVideo() {
    const v = activeVideoEl || document.querySelector('video.video-stream.html5-main-video') || document.querySelector('video');
    if (v && !v.paused) v.pause();
  }

  let spotifyMediaWired = false, spotifyObserverWired = false, lastSpotifyMediaKey = '', lastClutterScanAt = 0;
  function setupSpotifyMediaSession() {
    if (!IS_SPOTIFY) return;
    const clickBtn = (sel) => {
      const b = document.querySelector(sel);
      if (b) { b.click(); return true; }
      return false;
    };
    const isPausedState = () => {
      const pp = document.querySelector('[data-testid="control-button-playpause"]');
      const lbl = pp?.getAttribute('aria-label') || '';
      return /\bPlay\b/i.test(lbl);
    };
    if ('mediaSession' in navigator) {
      if (!spotifyMediaWired) {
        const bind = (action, fn) => { try { navigator.mediaSession.setActionHandler(action, fn); } catch (_) {} };
        bind('play', () => { if (isPausedState()) clickBtn('[data-testid="control-button-playpause"]'); });
        bind('pause', () => { if (!isPausedState()) clickBtn('[data-testid="control-button-playpause"]'); });
        bind('nexttrack', () => { clickBtn('[data-testid="control-button-skip-forward"]'); });
        bind('previoustrack', () => { clickBtn('[data-testid="control-button-skip-back"]'); });
        bind('stop', () => { if (!isPausedState()) clickBtn('[data-testid="control-button-playpause"]'); });
      }

      const np = getSpotifyNowPlaying();
      const mediaKey = `${np.title}|${np.artist}|${np.playing}`;
      if (np.title && np.title !== 'No track playing' && mediaKey !== lastSpotifyMediaKey) {
        lastSpotifyMediaKey = mediaKey;
        try {
          navigator.mediaSession.playbackState = np.playing ? 'playing' : 'paused';
          if (typeof MediaMetadata !== 'undefined') {
            navigator.mediaSession.metadata = new MediaMetadata({
              title: np.title,
              artist: np.artist || 'Spotify',
              album: 'Spotify'
            });
          }
        } catch (_) {}
      }
    }
    if (!spotifyMediaWired) {
      spotifyMediaWired = true;
      window.addEventListener('keydown', (e) => {
        if (!IS_SPOTIFY) return;
        if (e.key === 'MediaPlayPause') {
          e.preventDefault();
          clickBtn('[data-testid="control-button-playpause"]');
        } else if (e.key === 'MediaTrackNext') {
          e.preventDefault();
          clickBtn('[data-testid="control-button-skip-forward"]');
        } else if (e.key === 'MediaTrackPrevious') {
          e.preventDefault();
          clickBtn('[data-testid="control-button-skip-back"]');
        } else if (e.key === 'MediaStop' && !isPausedState()) {
          e.preventDefault();
          clickBtn('[data-testid="control-button-playpause"]');
        }
      }, true);
    }
  }

  function ensureSpotifyObserver() {
    if (!IS_SPOTIFY || spotifyObserverWired || !document.body) return;
    spotifyObserverWired = true;
    let debounceTimer = null;
    const obs = new MutationObserver((mutations) => {
      if (!mutations.some((m) => m.addedNodes && m.addedNodes.length > 0)) return;
      if (debounceTimer) return;
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        cleanSpotifyClutter(true);
      }, 800);
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  function cleanSpotifyClutter(forceScan = false) {
    if (!IS_SPOTIFY) return;
    setupSpotifyMediaSession();
    ensureSpotifyObserver();
    const hideUpsells = settings.spCleanUi !== false;
    const root = document.documentElement;
    root.classList.toggle('ytf-spotify-clean', hideUpsells);
    root.classList.toggle('ytf-spotify-reposition', settings.spRepositionHeader !== false);
    root.classList.toggle('ytf-spotify-zen', !!settings.spZenMode);
    root.classList.toggle('ytf-spotify-hide-promos', settings.spHidePromos !== false);
    root.classList.toggle('ytf-spotify-hide-podcasts', !!settings.spHidePodcasts);
    root.setAttribute('data-ytf-theme', settings.spTheme || 'spotify-dark');

    const now = Date.now();
    if (!forceScan && now - lastClutterScanAt < 4000) return;
    lastClutterScanAt = now;

    document.querySelectorAll(
      'button[data-testid="upgrade-button"], a[href*="/premium"], a[href*="/download"], ' +
      'button[aria-label="Explore Premium" i], a[aria-label="Explore Premium" i], ' +
      'button[aria-label="Install App" i], a[aria-label="Install App" i], ' +
      'button[aria-label="Upgrade to Premium" i], a[aria-label="Upgrade to Premium" i]'
    ).forEach((el) => {
      if (el.id === 'ytf-trigger-btn') return;
      if (hideUpsells) el.style.setProperty('display', 'none', 'important');
      else el.style.removeProperty('display');
    });
    document.querySelectorAll('footer, [data-testid="footer-div"], [data-testid="main-footer"]').forEach((ft) => {
      if (hideUpsells) ft.style.setProperty('display', 'none', 'important');
      else ft.style.removeProperty('display');
    });

    const hidePromos = settings.spHidePromos !== false;
    document.querySelectorAll('section').forEach((sec) => {
      const heading = sec.querySelector('h1, h2, h3, [data-testid="shelf-header-title"]')?.textContent?.trim() || '';
      if (/^Getting started$/i.test(heading)) {
        if (hidePromos) sec.style.setProperty('display', 'none', 'important');
        else sec.style.removeProperty('display');
      }
    });

    const nav = document.querySelector('#global-nav-bar, [data-testid="global-nav-bar"]');
    if (nav && !nav.classList.contains('ytf-sp-nav')) {
      nav.classList.add('ytf-sp-nav');
      const logo = nav.querySelector('a[aria-label="Spotify"], a[href="/"]');
      if (logo) {
        logo.classList.add('ytf-sp-logo');
        if (logo.parentElement && logo.parentElement !== nav) {
          logo.parentElement.classList.add('ytf-sp-logo-group');
        }
      }
      const searchEl = nav.querySelector('form[role="search"], [data-testid="search-input"]');
      if (searchEl) {
        const searchForm = searchEl.closest('form') || searchEl;
        searchForm.classList.add('ytf-sp-search-form');
        const centerWrap = Array.from(nav.children).find((ch) => ch.contains(searchForm));
        if (centerWrap) centerWrap.classList.add('ytf-sp-center-group');
      }
    }
  }

  function getSpotifyPlayPauseBtn() {
    return document.querySelector('[data-testid="control-button-playpause"], footer button[aria-label="Play"], footer button[aria-label="Pause"]');
  }

  function getSpotifyNowPlaying() {
    const titleEl = document.querySelector('[data-testid="now-playing-widget"] [data-testid="context-item-info-title"] a, [data-testid="context-item-info-title"]');
    const artistEl = document.querySelector('[data-testid="now-playing-widget"] [data-testid="context-item-info-subtitles"], [data-testid="context-item-info-artist"]');
    const title = titleEl?.textContent?.trim();
    const artist = artistEl?.textContent?.trim();
    const ppBtn = getSpotifyPlayPauseBtn();
    const ppLabel = (ppBtn?.getAttribute('aria-label') || '').toLowerCase();
    const isPlaying = ppBtn ? (ppLabel.includes('pause') || (!ppLabel.includes('play') && !!document.querySelector('[data-testid="control-button-playpause"] svg path[d*="M2.7 1"]'))) : false;
    if (title) return { title, artist: artist || '', playing: isPlaying };
    const docTitle = (document.title || '').replace(/\s*\|\s*Spotify.*$/i, '').trim();
    if (docTitle && !/^Spotify\b/i.test(docTitle)) {
      const parts = docTitle.split(/\s+[·•-]\s+/);
      return { title: parts[0] || docTitle, artist: parts.slice(1).join(' · '), playing: isPlaying };
    }
    return { title: 'No track playing', artist: 'Open a song or playlist on Spotify', playing: false };
  }

  function getExtensionAssetUrl(path) {
    try { return chrome.runtime?.getURL ? chrome.runtime.getURL(path) : ''; } catch (_) { return ''; }
  }

  function createIconBtn(id, iconPath, title, className, onClick) {
    const btn = document.createElement('button');
    btn.id = id;
    if (className) btn.className = className;
    btn.title = title;
    const url = getExtensionAssetUrl(iconPath);
    if (url) {
      btn.innerHTML = `<img src="${url}" alt="${title}" style="width:100%;height:100%;border-radius:8px;display:block;object-fit:cover;">`;
    } else {
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none"><path d="M7.1 7.1A7 7 0 1 1 7.1 16.9" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><polygon points="10,8.2 10,15.8 16.3,12" fill="currentColor"/></svg>`;
    }
    btn.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
    return btn;
  }

  function injectMastheadElements() {
    if (IS_SPOTIFY) {
      if (!document.body) return;
      cleanSpotifyClutter();
      let btn = document.getElementById('ytf-trigger-btn');
      if (!btn) {
        btn = createIconBtn(
          'ytf-trigger-btn',
          'icons/focus48.png',
          'Focus & Watch History (Alt+H)',
          'ytf-spotify-fab',
          togglePanel
        );
        document.body.appendChild(btn);
      }
      const isActive = (timerState.running && !timerState.paused) ||
                       (pomodoroState.active && pomodoroState.phase === 'study');
      btn.classList.toggle('timer-active', isActive);
      return;
    }
    if (!IS_YOUTUBE) return;
    let trigBtn = document.getElementById('ytf-trigger-btn');
    let badge = document.getElementById('ytf-topbar-stats');

    if (!trigBtn || !badge) {
      const startSection = document.querySelector('ytd-topbar-logo-renderer') ||
                           document.querySelector('#start') || document.querySelector('#logo');
      if (!startSection) return;

      if (!trigBtn) {
        trigBtn = createIconBtn(
          'ytf-trigger-btn',
          'icons/focus48.png',
          'Focus & Watch History (Alt+H)',
          '',
          togglePanel
        );
        startSection.parentNode.insertBefore(trigBtn, startSection.nextSibling);
      }

      if (!badge) {
        badge = document.createElement('div');
        badge.id = 'ytf-topbar-stats'; badge.title = 'Open Focus & Watch History Dashboard';
        badge.innerHTML = `
          <div class="ytf-ts-pill" title="Watch Time"><span>⏱️</span><span class="ytf-ts-val-time" id="ytf-ts-time">0m 0s</span></div>
          <div class="ytf-ts-divider"></div>
          <div class="ytf-ts-pill" title="Total YouTube Open Time"><span>🌐</span><span class="ytf-ts-val-open" id="ytf-ts-open">0m 0s</span></div>
          <div class="ytf-ts-divider"></div>
          <div class="ytf-ts-pill" title="Videos Played"><span>🎬</span><span class="ytf-ts-val-count" id="ytf-ts-count">0</span></div>`;
        badge.addEventListener('click', (e) => { e.stopPropagation(); togglePanel(); });
        trigBtn.parentNode.insertBefore(badge, trigBtn.nextSibling);
        cachedTsTime = badge.querySelector('#ytf-ts-time');
        cachedTsOpen = badge.querySelector('#ytf-ts-open');
        cachedTsCount = badge.querySelector('#ytf-ts-count');
      }
      if (!document.getElementById('ytf-pip-btn')) {
        const pipBtn = document.createElement('button');
        pipBtn.id = 'ytf-pip-btn';
        pipBtn.title = 'Open Video in Custom-Size Picture-in-Picture';
        pipBtn.textContent = '📌 PiP';
        pipBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (activePipWindow && !activePipWindow.closed || document.pictureInPictureElement) {
            exitCustomPip();
          } else {
            enterCustomPip(false).then((res) => {
              if (res?.status === 'no_video') showZenFocusToast('Pehle koi YouTube video play karein');
              else if (res?.status === 'blocked') showZenFocusToast('Browser ne PiP block kiya — video par click karke try karein');
            });
          }
        });
        badge.parentNode.insertBefore(pipBtn, badge.nextSibling);
      }
      updateTopbarStats();
    }

    const isActive = (timerState.running && !timerState.paused) ||
                     (pomodoroState.active && pomodoroState.phase === 'study');
    if (isActive !== lastTrigTimerActive) {
      lastTrigTimerActive = isActive;
      trigBtn.classList.toggle('timer-active', isActive);
    }

    // Right-side Quick Focus Tools (replaces Mic, Create & Notification Bell space)
    injectHeaderQuickTools();
  }

  const QUICK_SPEEDS = [1, 1.25, 1.5, 1.75, 2];
  function injectHeaderQuickTools() {
    if (!IS_YOUTUBE) return;
    if (document.getElementById('ytf-header-tools')) {
      syncHeaderQuickTools();
      return;
    }
    const endButtons = document.querySelector('ytd-masthead #end #buttons') || document.querySelector('#end #buttons');
    if (!endButtons) return;

    const wrap = document.createElement('div');
    wrap.id = 'ytf-header-tools';
    wrap.innerHTML = `
      <button type="button" class="ytf-qtool-btn" id="ytf-qt-speed" title="Cycle Playback Speed (1x → 2x)">⚡ 1x</button>
      <button type="button" class="ytf-qtool-btn" id="ytf-qt-blur" title="Toggle Thumbnail Blur ON/OFF">👁️ Blur</button>
      <button type="button" class="ytf-qtool-btn ytf-qtool-icon" id="ytf-qt-dash" title="Open Dashboard, History &amp; Settings Tab">⚙️</button>
    `;

    const avatarBtn = endButtons.querySelector('#avatar-btn')?.closest('ytd-topbar-menu-button-renderer') ||
                      endButtons.querySelector('ytd-topbar-menu-button-renderer:last-of-type') ||
                      endButtons.lastElementChild;
    if (avatarBtn && avatarBtn.parentNode === endButtons) {
      endButtons.insertBefore(wrap, avatarBtn);
    } else {
      endButtons.prepend(wrap);
    }

    document.getElementById('ytf-qt-speed')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const cur = Number(settings.defaultPlaybackSpeed) || 1;
      let idx = QUICK_SPEEDS.findIndex((s) => Math.abs(s - cur) < 0.01);
      const next = QUICK_SPEEDS[(idx + 1) % QUICK_SPEEDS.length];
      settings.defaultPlaybackSpeed = next;
      safeStorageSet({ yt_focus_settings: settings });
      applyDefaultPlaybackSpeed();
      syncHeaderQuickTools();
      showZenFocusToast(`Playback speed: ${next}x ⚡`);
    });

    document.getElementById('ytf-qt-blur')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (isLocked()) {
        showTypingChallengeModal('settings');
        return;
      }
      settings.blurThumbnails = !settings.blurThumbnails;
      safeStorageSet({ yt_focus_settings: settings });
      applyBlurThumbnails();
      syncHeaderQuickTools();
      showZenFocusToast(settings.blurThumbnails ? 'Blur ON 👁️' : 'Blur OFF ✨');
    });

    document.getElementById('ytf-qt-dash')?.addEventListener('click', (e) => {
      e.stopPropagation();
      safeSendMessage({ action: 'OPEN_HISTORY_WINDOW', view: 'settings' });
    });

    syncHeaderQuickTools();
  }

  function syncHeaderQuickTools() {
    const spBtn = document.getElementById('ytf-qt-speed');
    if (spBtn) {
      const spd = Number(settings.defaultPlaybackSpeed) || 1;
      const txt = `⚡ ${spd}x`;
      if (spBtn.textContent !== txt) spBtn.textContent = txt;
      spBtn.classList.toggle('active', Math.abs(spd - 1) > 0.01);
    }
    const blBtn = document.getElementById('ytf-qt-blur');
    if (blBtn) {
      const on = !!settings.blurThumbnails;
      blBtn.classList.toggle('active', on);
      const txt = on ? '🙈 Blur ON' : '👁️ Blur';
      if (blBtn.textContent !== txt) blBtn.textContent = txt;
    }
  }

  function updateTopbarStats() {
    if (!cachedTsTime || !cachedTsTime.isConnected) {
      cachedTsTime = document.getElementById('ytf-ts-time');
      cachedTsOpen = document.getElementById('ytf-ts-open');
      cachedTsCount = document.getElementById('ytf-ts-count');
    }
    if (cachedTsTime) {
      const wt = fmt(stats.watchTimeSeconds);
      if (cachedTsTime.textContent !== wt) cachedTsTime.textContent = wt;
    }
    if (cachedTsOpen) {
      const ot = fmt(stats.totalOpenTimeSeconds || 0);
      if (cachedTsOpen.textContent !== ot) cachedTsOpen.textContent = ot;
    }
    if (cachedTsCount) {
      const vc = String(stats.playedVideoIds?.length || 0);
      if (cachedTsCount.textContent !== vc) cachedTsCount.textContent = vc;
    }
  }

  function createOrUpdateLiveCountdown() {
    if (!document.body) return;
    let showCountdown = false;
    let remainSec = 0;
    let totalSec = 1;
    let label = 'remaining';
    let isPaused = false;
    let isBreak = false;

    if (pomodoroState.active && pomodoroState.phase === 'break') {
      showCountdown = true;
      remainSec = getPomodoroRemaining();
      totalSec = (pomodoroState.breakMinutes || 5) * 60;
      label = '🟢 break ends';
      isBreak = true;
    } else if (timerState.running && !timerState.blocked) {
      showCountdown = true;
      remainSec = getTimerRemaining();
      totalSec = timerState.totalDurationSeconds || 1;
      isPaused = timerState.paused;
      label = isPaused ? 'paused' : 'remaining';
    }

    if (!showCountdown && !cachedLcdEl) return;

    if (!cachedLcdEl || !cachedLcdEl.isConnected) {
      cachedLcdEl = document.getElementById('ytf-live-countdown');
      if (!cachedLcdEl) {
        const el = document.createElement('div'); el.id = 'ytf-live-countdown';
        el.innerHTML = `
          <div class="ytf-lcd-progress">
            <svg viewBox="0 0 24 24">
              <circle class="track" cx="12" cy="12" r="9"/>
              <circle class="bar" id="ytf-lcd-ring" cx="12" cy="12" r="9"
                stroke-dasharray="${CIRC}" stroke-dashoffset="0"/>
            </svg>
          </div>
          <div>
            <div class="ytf-lcd-time" id="ytf-lcd-time">0:00</div>
            <div class="ytf-lcd-label" id="ytf-lcd-label">remaining</div>
          </div>
          <div class="ytf-lcd-icon">⏳</div>`;
        el.addEventListener('click', (e) => { e.stopPropagation(); togglePanel(); });
        document.body.appendChild(el);
        cachedLcdEl = el;
      }
      cachedLcdTime = cachedLcdEl.querySelector('#ytf-lcd-time');
      cachedLcdLabel = cachedLcdEl.querySelector('#ytf-lcd-label');
      cachedLcdRing = cachedLcdEl.querySelector('#ytf-lcd-ring');
    }

    if (showCountdown !== lastLcdVisible) {
      lastLcdVisible = showCountdown;
      cachedLcdEl.classList.toggle('show', showCountdown);
    }
    if (isPaused !== lastLcdPaused) {
      lastLcdPaused = isPaused;
      cachedLcdEl.classList.toggle('paused', isPaused);
    }
    if (isBreak !== lastLcdBreak) {
      lastLcdBreak = isBreak;
      cachedLcdEl.classList.toggle('break-mode', isBreak);
    }

    if (showCountdown) {
      if (cachedLcdTime) {
        const txt = fmtCD(remainSec);
        if (cachedLcdTime.textContent !== txt) cachedLcdTime.textContent = txt;
      }
      if (cachedLcdLabel && cachedLcdLabel.textContent !== label) {
        cachedLcdLabel.textContent = label;
      }
      if (cachedLcdRing) {
        const frac = Math.min(1, remainSec / totalSec);
        cachedLcdRing.setAttribute('stroke-dashoffset', String(CIRC * (1 - frac)));
        cachedLcdRing.style.stroke = isBreak ? '#00e676' : '#ff3344';
      }
    }
  }

  function checkAndShowSessionPrompt() {
    if (settings.showSessionPrompt === false) {
      hideSessionPrompt();
      return;
    }
    if (sessionPromptDismissed) return;
    if (timerState.running || timerState.blocked || pomodoroState.active ||
        (getTimerRemaining() > 0 && timerState.running)) {
      hideSessionPrompt(); return;
    }
    showSessionPrompt();
  }

  function showSessionPrompt() {
    if (!document.body) return;
    let ov = document.getElementById('ytf-session-prompt-overlay');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'ytf-session-prompt-overlay';
      ov.innerHTML = `
        <div class="ytf-prompt-card">
          <div class="ytf-prompt-icon">🎯</div>
          <h2>How long do you want to use YouTube right now?</h2>
          <p>Set your session limit before watching to prevent mindless doom-scrolling.</p>
          <div class="ytf-prompt-chips">
            <button class="ytf-prompt-chip" data-min="10">10m</button>
            <button class="ytf-prompt-chip active" data-min="15">15m</button>
            <button class="ytf-prompt-chip" data-min="30">30m</button>
            <button class="ytf-prompt-chip" data-min="60">1h</button>
          </div>
          <div class="ytf-prompt-input-row">
            <input type="number" id="ytf-prompt-custom-min" placeholder="Or custom minutes (e.g. 45)" min="1" max="480">
            <span>min</span>
          </div>
          <button class="ytf-prompt-start-btn" id="ytf-prompt-start">🚀 Start Session</button>
          <button class="ytf-prompt-skip-btn" id="ytf-prompt-skip">Browse without limit</button>
        </div>`;
      document.body.appendChild(ov);

      ov.querySelectorAll('.ytf-prompt-chip').forEach(chip => {
        chip.addEventListener('click', () => {
          ov.querySelectorAll('.ytf-prompt-chip').forEach(c => c.classList.remove('active'));
          chip.classList.add('active');
          const inp = document.getElementById('ytf-prompt-custom-min');
          if (inp) inp.value = '';
        });
      });
      document.getElementById('ytf-prompt-custom-min')?.addEventListener('input', () => {
        ov.querySelectorAll('.ytf-prompt-chip').forEach(c => c.classList.remove('active'));
      });
      document.getElementById('ytf-prompt-start')?.addEventListener('click', () => {
        const custom = parseInt(document.getElementById('ytf-prompt-custom-min')?.value, 10);
        const chip = ov.querySelector('.ytf-prompt-chip.active');
        const mins = (custom > 0) ? custom : (parseInt(chip?.dataset.min, 10) || 15);
        safeSendMessage({ action: 'START_TIMER', minutes: mins });
        hideSessionPrompt();
      });
      document.getElementById('ytf-prompt-skip')?.addEventListener('click', () => {
        sessionPromptDismissed = true; hideSessionPrompt();
      });
    }
    ov.classList.add('show');
    pauseActiveVideo();
  }
  function hideSessionPrompt() {
    document.getElementById('ytf-session-prompt-overlay')?.classList.remove('show');
  }

  function showTimerBlockScreen() {
    let ov = document.getElementById('ytf-timeup-overlay');
    const q = MOTIVATIONAL_QUOTES[currentQuoteIndex % MOTIVATIONAL_QUOTES.length];
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'ytf-timeup-overlay';
      document.body.appendChild(ov);
    }
    ov.innerHTML = `
      <div class="ytf-timeup-icon-badge">⏰</div>
      <div class="ytf-timeup-title">Time's Up — Session Finished!</div>
      <div class="ytf-quote-container">
        <div class="ytf-quote-mark">"</div>
        <div class="ytf-quote-text" id="ytf-quote-text">${q.text}</div>
        <div class="ytf-quote-author" id="ytf-quote-author">— ${q.author}</div>
        <button class="ytf-change-quote-btn" id="ytf-change-quote-btn">🔄 Change Quote</button>
      </div>
      <div class="ytf-timeup-stats-bar">
        <div class="ytf-timeup-stat-item"><div class="val t">${fmt(stats.watchTimeSeconds)}</div><div class="lbl">Watch Time</div></div>
        <div class="ytf-timeup-stat-item"><div class="val c">${stats.playedVideoIds?.length || 0}</div><div class="lbl">Videos</div></div>
      </div>
      <button class="ytf-timeup-action-btn" id="ytf-timeup-new-session">🎯 Start New Session</button>`;
    ov.classList.add('show');
    document.getElementById('ytf-change-quote-btn')?.addEventListener('click', cycleQuote);
    document.getElementById('ytf-timeup-new-session')?.addEventListener('click', () => {
      safeSendMessage({ action: 'STOP_TIMER' });
      hideTimerBlockScreen();
      sessionPromptDismissed = false;
      showSessionPrompt();
    });
    pauseActiveVideo();
  }
  function hideTimerBlockScreen() {
    document.getElementById('ytf-timeup-overlay')?.classList.remove('show');
  }
  function cycleQuote() {
    let next = Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length);
    if (next === currentQuoteIndex) next = (next + 1) % MOTIVATIONAL_QUOTES.length;
    currentQuoteIndex = next;
    const q = MOTIVATIONAL_QUOTES[next];
    const t = document.getElementById('ytf-quote-text');
    const a = document.getElementById('ytf-quote-author');
    if (t) { t.style.opacity = '0'; setTimeout(() => { t.textContent = q.text; t.style.opacity = '1'; }, 160); }
    if (a) { a.style.opacity = '0'; setTimeout(() => { a.textContent = `— ${q.author}`; a.style.opacity = '1'; }, 160); }
  }

  function syncPomodoroUI() {
    if (pomodoroState.active && pomodoroState.phase === 'study') {
      showPomodoroStudyOverlay();
    } else {
      hidePomodoroStudyOverlay();
    }
  }

  function showPomodoroStudyOverlay() {
    let ov = document.getElementById('ytf-pomodoro-study-overlay');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'ytf-pomodoro-study-overlay';
      ov.innerHTML = `
        <div class="ytf-pom-icon">🍅</div>
        <div class="ytf-pom-title">Pomodoro — Study Time</div>
        <div class="ytf-pom-countdown-wrap">
          <div class="ytf-pom-countdown" id="ytf-pom-time">25:00</div>
          <div class="ytf-pom-sub">YouTube will unlock when your study phase ends</div>
        </div>
        <div class="ytf-pom-cycle" id="ytf-pom-cycle">Cycle 1</div>
        <div class="ytf-pom-quote" id="ytf-pom-quote"></div>
        <div class="ytf-pom-actions">
          <button class="ytf-pom-stop-btn" id="ytf-pom-stop">Stop Pomodoro</button>
        </div>`;
      document.body.appendChild(ov);
      document.getElementById('ytf-pom-stop')?.addEventListener('click', () => {
        if (settings.strictMode) {
          showTypingChallengeModal('pomodoro');
        } else {
          safeSendMessage({ action: 'STOP_POMODORO' });
        }
      });
      const q = MOTIVATIONAL_QUOTES[Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length)];
      const qEl = document.getElementById('ytf-pom-quote');
      if (qEl) qEl.innerHTML = `"${q.text}"<br><span>— ${q.author}</span>`;
    }
    ov.classList.add('show');
    updatePomodoroOverlay();
    pauseActiveVideo();
  }

  function updatePomodoroOverlay() {
    const timeEl = document.getElementById('ytf-pom-time');
    const cycleEl = document.getElementById('ytf-pom-cycle');
    if (timeEl && pomodoroState.active) {
      timeEl.textContent = fmtCD(getPomodoroRemaining());
    }
    if (cycleEl) {
      cycleEl.textContent = `Cycle ${(pomodoroState.cycleCount || 0) + 1}`;
    }
  }

  function hidePomodoroStudyOverlay() {
    document.getElementById('ytf-pomodoro-study-overlay')?.classList.remove('show');
  }

  function showTypingChallengeModal(target) {
    if (document.getElementById('ytf-typing-modal')) return;

    const para = TYPING_PARAGRAPHS[Math.floor(Math.random() * TYPING_PARAGRAPHS.length)];

    const modal = document.createElement('div');
    modal.id = 'ytf-typing-modal';
    modal.innerHTML = `
      <div class="ytf-typing-card">
        <div class="ytf-typing-header">
          <div class="ytf-typing-lock-icon">🔒</div>
          <h2>Strict Mode — Typing Challenge</h2>
          <p>Type the paragraph below <strong>exactly</strong> to unlock. No copy-paste.</p>
        </div>
        <div class="ytf-typing-para" id="ytf-typing-target">${para}</div>
        <div class="ytf-typing-progress-bar"><div class="ytf-typing-progress-fill" id="ytf-typing-fill"></div></div>
        <textarea
          id="ytf-typing-input"
          class="ytf-typing-textarea"
          placeholder="Start typing here..."
          autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
          rows="4"
        ></textarea>
        <div class="ytf-typing-status" id="ytf-typing-status"></div>
        <div class="ytf-typing-actions">
          <button class="ytf-typing-cancel-btn" id="ytf-typing-cancel">Cancel</button>
          <button class="ytf-typing-submit-btn" id="ytf-typing-submit" disabled>✅ Unlock</button>
        </div>
      </div>`;

    document.body.appendChild(modal);

    const textarea = document.getElementById('ytf-typing-input');
    const submitBtn = document.getElementById('ytf-typing-submit');
    const statusEl = document.getElementById('ytf-typing-status');
    const fillEl = document.getElementById('ytf-typing-fill');

    textarea.addEventListener('paste', (e) => { e.preventDefault(); showStatus('❌ Copy-paste is disabled!', 'error'); });
    textarea.addEventListener('copy', (e) => e.preventDefault());
    textarea.addEventListener('cut',  (e) => e.preventDefault());
    textarea.addEventListener('contextmenu', (e) => e.preventDefault());
    textarea.addEventListener('drop', (e) => e.preventDefault());

    textarea.addEventListener('input', () => {
      const typed = textarea.value;
      const target = para;
      const pct = Math.min(100, (typed.length / target.length) * 100);
      fillEl.style.width = pct + '%';

      if (typed === target) {
        submitBtn.disabled = false;
        showStatus('✅ Perfect! Click Unlock to continue.', 'success');
        fillEl.style.background = '#00e676';
      } else if (target.startsWith(typed)) {
        submitBtn.disabled = true;
        showStatus(`${typed.length} / ${target.length} chars`, 'neutral');
        fillEl.style.background = 'linear-gradient(90deg,#00e676,#ffeb3b)';
      } else {
        submitBtn.disabled = true;
        showStatus('❌ Typo detected — keep typing carefully', 'error');
        fillEl.style.background = '#ff4444';
      }
    });

    document.getElementById('ytf-typing-submit')?.addEventListener('click', () => {
      if (textarea.value === para) {
        safeSendMessage({ action: 'TYPING_CHALLENGE_PASSED', target });
        closeTypingModal();
      }
    });

    document.getElementById('ytf-typing-cancel')?.addEventListener('click', closeTypingModal);

    function showStatus(msg, type) {
      statusEl.textContent = msg;
      statusEl.className = `ytf-typing-status ytf-status-${type}`;
    }

    setTimeout(() => { modal.classList.add('show'); textarea.focus(); }, 10);
  }

  function closeTypingModal() {
    const m = document.getElementById('ytf-typing-modal');
    if (!m) return;
    m.classList.remove('show');
    setTimeout(() => m.remove(), Math.max(0, Math.round(220 * getAnimScale())));
  }

  function isLocked() {
    return settings.strictMode && (timerState.running || timerState.blocked ||
      (pomodoroState.active && pomodoroState.phase === 'study'));
  }

  function buildPopupPanel() {
    if (document.getElementById('ytf-popup-overlay')) return;
    const ov = document.createElement('div'); ov.id = 'ytf-popup-overlay';
    if (IS_SPOTIFY) {
      ov.innerHTML = `
      <div class="ytf-backdrop" id="ytf-backdrop"></div>
      <div id="ytf-popup-panel" class="ytf-spotify-panel">
        <div class="ytf-panel-header">
          <div class="ytf-logo-icon ytf-sp-logo-icon"><svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm4.58 14.42a.62.62 0 0 1-.86.21c-2.35-1.44-5.31-1.76-8.8-.96a.62.62 0 1 1-.28-1.21c3.82-.87 7.1-.5 9.73 1.11a.62.62 0 0 1 .21.85zm1.22-2.72a.78.78 0 0 1-1.07.26c-2.69-1.65-6.79-2.13-9.97-1.17a.78.78 0 1 1-.45-1.49c3.63-1.1 8.15-.57 11.23 1.33a.78.78 0 0 1 .26 1.07zm.1-2.83c-3.23-1.92-8.55-2.1-11.63-1.16a.93.93 0 1 1-.54-1.78c3.54-1.07 9.42-.87 13.13 1.34a.93.93 0 0 1-.96 1.6z"/></svg></div>
          <div class="ytf-title-group"><h2>Spotify Focus</h2><p>Clean Player · Distraction-Free Listening</p></div>
          <button class="ytf-panel-close-btn" id="ytf-close-panel">✕</button>
        </div>

        <div class="ytf-stats-row">
          <div class="ytf-stat-box"><div class="ytf-stat-icon">🌐</div><div class="ytf-stat-val open-clr" id="ytf-panel-open-time">0m 0s</div><div class="ytf-stat-label">Open Time</div></div>
          <div class="ytf-stat-box"><div class="ytf-stat-icon">🎧</div><div class="ytf-stat-val time-clr" id="ytf-sp-status">Ready</div><div class="ytf-stat-label">Player</div></div>
          <div class="ytf-stat-box"><div class="ytf-stat-icon">⏳</div><div class="ytf-stat-val count-clr" id="ytf-sp-timer">Off</div><div class="ytf-stat-label">Focus Timer</div></div>
        </div>

        <div class="ytf-section-title">🎵 Now Playing</div>
        <div class="ytf-live-channels-box ytf-sp-now-playing" id="ytf-sp-now-playing">
          <div style="font-size:11px; color:#777; text-align:center;">No track playing</div>
        </div>

        <div class="ytf-section-title">🎨 Desktop Theme</div>
        <div class="ytf-theme-chips" id="ytf-sp-themes">
          <button class="ytf-theme-chip" data-theme="spotify-dark">🟢 Dark</button>
          <button class="ytf-theme-chip" data-theme="midnight-blue">🔵 Blue</button>
          <button class="ytf-theme-chip" data-theme="royal-purple">🟣 Purple</button>
          <button class="ytf-theme-chip" data-theme="pure-white">🤍 White</button>
        </div>

        <div class="ytf-section-title">Spotify Controls <span class="ytf-lock-badge" id="ytf-lock-badge" style="display:none">🔒 Strict Mode</span></div>
        <div class="ytf-controls" id="ytf-controls-wrap">
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">✨ Clean Spotify UI</span><span class="ytf-ctrl-desc">Hide Explore Premium, Install App &amp; upsells</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-sp-clean"><span class="ytf-slider"></span></label></div>
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">🎯 Center Search &amp; Logo</span><span class="ytf-ctrl-desc">Reposition Spotify logo &amp; center the search bar</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-sp-reposition"><span class="ytf-slider"></span></label></div>
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">🧘 Zen Focus Mode</span><span class="ytf-ctrl-desc">Hide right Now-Playing sidebar for clean focus</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-sp-zen"><span class="ytf-slider"></span></label></div>
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">🚀 Hide Promos &amp; Banners</span><span class="ytf-ctrl-desc">Remove onboarding &amp; promotional banners</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-sp-promos"><span class="ytf-slider"></span></label></div>
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">🎙️ Hide Podcasts &amp; Audiobooks</span><span class="ytf-ctrl-desc">Keep home filters focused on music only</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-sp-podcasts"><span class="ytf-slider"></span></label></div>
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">🖼️ Blur Album &amp; Cover Art</span><span class="ytf-ctrl-desc">Uses blur intensity from settings</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-sp-blur-covers"><span class="ytf-slider"></span></label></div>
        </div>

        <div class="ytf-section-title">⏳ Focus Time Limit</div>
        <div class="ytf-timer-section">
          <div class="ytf-timer-row">
            <div class="ytf-timer-input-wrap"><input type="number" id="ytf-p-timer-min" min="1" max="480" placeholder="60"><span class="ytf-unit">min</span></div>
            <button class="ytf-timer-btn ytf-timer-start" id="ytf-p-start">Start</button>
            <button class="ytf-timer-btn ytf-timer-stop" id="ytf-p-stop" style="display:none">Stop</button>
          </div>
          <div class="ytf-presets"><span class="ytf-preset-chip" data-min="10">10m</span><span class="ytf-preset-chip" data-min="15">15m</span><span class="ytf-preset-chip" data-min="30">30m</span><span class="ytf-preset-chip" data-min="60">1h</span></div>
        </div>

        <div class="ytf-panel-footer">
          <button class="ytf-history-btn" id="ytf-open-history-btn">📊 Open History &amp; Settings Tab ↗</button>
        </div>
      </div>`;
    } else {
      ov.innerHTML = `
      <div class="ytf-backdrop" id="ytf-backdrop"></div>
      <div id="ytf-popup-panel">
        <div class="ytf-panel-header">
          <div class="ytf-logo-icon"><svg viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14.5v-9l6 4.5-6 4.5z"/></svg></div>
          <div class="ytf-title-group"><h2>YouTube Focus</h2><p>Channel Tracker · Animated Video Focus</p></div>
          <button class="ytf-panel-close-btn" id="ytf-close-panel">✕</button>
        </div>

        <div class="ytf-stats-row">
          <div class="ytf-stat-box"><div class="ytf-stat-icon">⏱️</div><div class="ytf-stat-val time-clr" id="ytf-panel-time">0m 0s</div><div class="ytf-stat-label">Watch Time</div></div>
          <div class="ytf-stat-box"><div class="ytf-stat-icon">🌐</div><div class="ytf-stat-val open-clr" id="ytf-panel-open-time">0m 0s</div><div class="ytf-stat-label">Total Open</div></div>
          <div class="ytf-stat-box"><div class="ytf-stat-icon">🎬</div><div class="ytf-stat-val count-clr" id="ytf-panel-count">0</div><div class="ytf-stat-label">Videos</div></div>
        </div>

        <div class="ytf-section-title">📺 Channel Ka Naam — Kitna Time Play Hua</div>
        <div class="ytf-live-channels-box" id="ytf-live-channels-box">
          <div style="font-size:11px; color:#777; text-align:center;">Koi video play karein — Channel Name &amp; Play Time yahan dikhega</div>
        </div>

        <div class="ytf-section-title">Controls <span class="ytf-lock-badge" id="ytf-lock-badge" style="display:none">🔒 Strict Mode</span></div>
        <div class="ytf-controls" id="ytf-controls-wrap">
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">🎬 Keval Video Mode (Animated)</span><span class="ytf-ctrl-desc">Video play hone par animation ke saath keval video dikhe aur kuch nahi</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-p-purevideo"><span class="ytf-slider"></span></label></div>
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">Ask Timer Popup on Open</span><span class="ytf-ctrl-desc">YouTube open karte samay timer popup dikhaye</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-p-sessionprompt"><span class="ytf-slider"></span></label></div>
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">Block Shorts</span><span class="ytf-ctrl-desc">Hide shelves, links &amp; redirect /shorts</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-p-shorts"><span class="ytf-slider"></span></label></div>
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">Block Infinite Scroll</span><span class="ytf-ctrl-desc">Stop endless feed loading</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-p-scroll"><span class="ytf-slider"></span></label></div>
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">Blur Thumbnails</span><span class="ytf-ctrl-desc">Hide clickbait images, show titles only</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-p-blur"><span class="ytf-slider"></span></label></div>
          <div class="ytf-control-row ytf-range-row" id="ytf-p-blur-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">Blur Strength</span><span class="ytf-ctrl-desc" id="ytf-p-blur-val">14px</span></div><input type="range" class="ytf-range-input" id="ytf-p-blur-range" min="2" max="32" step="1" value="14"></div>
          <div class="ytf-control-row ytf-mini-chips-row"><label class="ytf-mini-chk"><input type="checkbox" id="ytf-p-blur-home"> Home</label><label class="ytf-mini-chk"><input type="checkbox" id="ytf-p-blur-side"> Sidebar</label><label class="ytf-mini-chk"><input type="checkbox" id="ytf-p-blur-end"> End</label><label class="ytf-mini-chk"><input type="checkbox" id="ytf-p-blur-av"> Avatar</label><label class="ytf-mini-chk"><input type="checkbox" id="ytf-p-blur-hover"> Hover</label><label class="ytf-mini-chk"><input type="checkbox" id="ytf-p-blur-ui"> UI</label></div>
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">Hide Recommended Sidebar</span><span class="ytf-ctrl-desc">Cleanly hide related videos on /watch</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-p-sidebar"><span class="ytf-slider"></span></label></div>
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">Hide Comments</span><span class="ytf-ctrl-desc">Cleanly hide comments below player</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-p-comments"><span class="ytf-slider"></span></label></div>
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">Hide Home Feed</span><span class="ytf-ctrl-desc">Search-only YouTube home page</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-p-homefeed"><span class="ytf-slider"></span></label></div>
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">Auto-Pause on Tab Switch</span><span class="ytf-ctrl-desc">Pause video when leaving this tab</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-p-autopause"><span class="ytf-slider"></span></label></div>
          <div class="ytf-control-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">Auto PiP (Tab / Minimize)</span><span class="ytf-ctrl-desc">Video switches to floating PiP window</span></div><label class="ytf-switch"><input type="checkbox" id="ytf-p-autopip"><span class="ytf-slider"></span></label></div>
          <div class="ytf-control-row ytf-range-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">PiP Size</span><span class="ytf-ctrl-desc" id="ytf-p-pip-val">480×270</span></div><input type="range" class="ytf-range-input" id="ytf-p-pip-range" min="240" max="960" step="20" value="480"></div>
          <div class="ytf-control-row ytf-range-row"><div class="ytf-ctrl-text"><span class="ytf-ctrl-label">Animation Scale</span><span class="ytf-ctrl-desc" id="ytf-p-anim-val">1x</span></div><input type="range" class="ytf-range-input" id="ytf-p-anim-range" min="0" max="2.5" step="0.25" value="1"></div>
        </div>

        <div class="ytf-section-title">⏳ Time Limit</div>
        <div class="ytf-timer-section">
          <div class="ytf-timer-row">
            <div class="ytf-timer-input-wrap"><input type="number" id="ytf-p-timer-min" min="1" max="480" placeholder="60"><span class="ytf-unit">min</span></div>
            <button class="ytf-timer-btn ytf-timer-start" id="ytf-p-start">Start</button>
            <button class="ytf-timer-btn ytf-timer-stop" id="ytf-p-stop" style="display:none">Stop</button>
          </div>
          <div class="ytf-presets"><span class="ytf-preset-chip" data-min="10">10m</span><span class="ytf-preset-chip" data-min="15">15m</span><span class="ytf-preset-chip" data-min="30">30m</span><span class="ytf-preset-chip" data-min="60">1h</span></div>
        </div>

        <div class="ytf-past-history-wrap">
          <button class="ytf-past-toggle-btn" id="ytf-past-toggle-btn">
            <span>📅 Pichle Din Ka Watch History Dekhein (Click)</span>
            <span id="ytf-past-arrow">▼</span>
          </button>
          <div class="ytf-past-drawer" id="ytf-past-drawer"></div>
        </div>

        <div class="ytf-panel-footer">
          <button class="ytf-history-btn" id="ytf-open-history-btn">📊 Open History &amp; Settings Tab ↗</button>
        </div>
      </div>`;
    }

    document.body.appendChild(ov);

    document.getElementById('ytf-backdrop')?.addEventListener('click', closePanel);
    document.getElementById('ytf-close-panel')?.addEventListener('click', closePanel);

    const tog = (id, key) => {
      const el = document.getElementById(id); if (!el) return;
      el.addEventListener('change', (e) => {
        if (isLocked() && key !== 'strictMode') { e.preventDefault(); el.checked = !e.target.checked; showTypingChallengeModal('settings'); return; }
        settings[key] = e.target.checked;
        safeStorageSet({ yt_focus_settings: settings });
        applyClasses(); redirectShorts(); handleScroll();
      });
    };
    if (IS_SPOTIFY) {
      tog('ytf-sp-clean', 'spCleanUi');
      tog('ytf-sp-reposition', 'spRepositionHeader');
      tog('ytf-sp-zen', 'spZenMode');
      tog('ytf-sp-promos', 'spHidePromos');
      tog('ytf-sp-podcasts', 'spHidePodcasts');
      const spBlurEl = document.getElementById('ytf-sp-blur-covers');
      if (spBlurEl) {
        spBlurEl.addEventListener('change', (e) => {
          settings.blurSpotifyCovers = e.target.checked;
          if (e.target.checked && !settings.blurThumbnails) settings.blurThumbnails = true;
          safeStorageSet({ yt_focus_settings: settings });
          applyBlurThumbnails();
        });
      }
      document.getElementById('ytf-sp-themes')?.addEventListener('click', (e) => {
        const chip = e.target.closest('.ytf-theme-chip');
        if (!chip) return;
        const theme = chip.dataset.theme || 'spotify-dark';
        settings.spTheme = theme;
        safeStorageSet({ yt_focus_settings: settings });
        applyClasses();
        syncPanelState();
      });
    } else {
      tog('ytf-p-purevideo', 'onlyVideoOnPlay');
      tog('ytf-p-sessionprompt', 'showSessionPrompt');
      tog('ytf-p-shorts', 'blockShorts'); tog('ytf-p-scroll', 'blockInfiniteScroll');
      tog('ytf-p-blur', 'blurThumbnails'); tog('ytf-p-sidebar', 'hideRecommended');
      tog('ytf-p-blur-home', 'blurHomeThumbnails'); tog('ytf-p-blur-side', 'blurSidebarThumbnails');
      tog('ytf-p-blur-end', 'blurEndScreens'); tog('ytf-p-blur-av', 'blurAvatars');
      tog('ytf-p-blur-hover', 'blurHoverReveal'); tog('ytf-p-blur-ui', 'blurUiOverlays');
      tog('ytf-p-comments', 'hideComments');
      tog('ytf-p-homefeed', 'hideHomeFeed');
      tog('ytf-p-autopause', 'autoPauseOnTabSwitch');
      tog('ytf-p-autopip', 'autoPipOnTabSwitch');
      const pBlurRange = document.getElementById('ytf-p-blur-range');
      const pBlurVal = document.getElementById('ytf-p-blur-val');
      if (pBlurRange) {
        let blurSaveTimer = null;
        pBlurRange.addEventListener('input', (e) => {
          const v = Math.max(2, Math.min(32, parseInt(e.target.value, 10) || 14));
          if (pBlurVal) pBlurVal.textContent = `${v}px`;
          settings.blurIntensity = v;
          if (!settings.blurThumbnails) {
            settings.blurThumbnails = true;
            const cb = document.getElementById('ytf-p-blur');
            if (cb) cb.checked = true;
          }
          applyBlurThumbnails();
          if (blurSaveTimer) clearTimeout(blurSaveTimer);
          blurSaveTimer = setTimeout(() => safeStorageSet({ yt_focus_settings: settings }), 90);
        });
      }
      const pPipRange = document.getElementById('ytf-p-pip-range');
      const pPipVal = document.getElementById('ytf-p-pip-val');
      if (pPipRange) {
        let pipSaveTimer = null;
        pPipRange.addEventListener('input', (e) => {
          const w = Math.max(240, Math.min(960, parseInt(e.target.value, 10) || 480));
          const h = Math.round(w * 9 / 16);
          if (pPipVal) pPipVal.textContent = `${w}×${h}`;
          settings.pipWidth = w;
          settings.pipHeight = h;
          resizeActivePip();
          if (pipSaveTimer) clearTimeout(pipSaveTimer);
          pipSaveTimer = setTimeout(() => safeStorageSet({ yt_focus_settings: settings }), 90);
        });
      }
      const pAnimRange = document.getElementById('ytf-p-anim-range');
      const pAnimVal = document.getElementById('ytf-p-anim-val');
      if (pAnimRange) {
        let animSaveTimer = null;
        pAnimRange.addEventListener('input', (e) => {
          const sc = Math.max(0, Math.min(2.5, parseFloat(e.target.value)));
          if (pAnimVal) pAnimVal.textContent = sc === 0 ? 'Off' : `${sc}x`;
          settings.animationScale = sc;
          applyAnimationScale();
          if (animSaveTimer) clearTimeout(animSaveTimer);
          animSaveTimer = setTimeout(() => safeStorageSet({ yt_focus_settings: settings }), 90);
        });
      }
    }

    document.querySelector('#ytf-popup-panel .ytf-presets')?.addEventListener('click', (e) => {
      const chip = e.target.closest('.ytf-preset-chip');
      if (chip) { const inp = document.getElementById('ytf-p-timer-min'); if (inp) inp.value = chip.dataset.min; }
    });

    document.getElementById('ytf-p-start')?.addEventListener('click', () => {
      const mins = parseInt(document.getElementById('ytf-p-timer-min')?.value, 10);
      if (mins > 0) { safeSendMessage({ action: 'START_TIMER', minutes: mins }); closePanel(); }
    });

    document.getElementById('ytf-p-stop')?.addEventListener('click', () => {
      if (isLocked()) { showTypingChallengeModal('timer'); }
      else { safeSendMessage({ action: 'STOP_TIMER' }); }
    });

    document.getElementById('ytf-past-toggle-btn')?.addEventListener('click', () => {
      const drawer = document.getElementById('ytf-past-drawer');
      const arrow = document.getElementById('ytf-past-arrow');
      if (!drawer) return;
      const isOpen = drawer.classList.toggle('open');
      if (arrow) arrow.textContent = isOpen ? '▲' : '▼';
      if (isOpen) renderInPagePastHistory();
    });

    document.getElementById('ytf-open-history-btn')?.addEventListener('click', () => {
      safeSendMessage({ action: 'OPEN_HISTORY_WINDOW' });
      closePanel();
    });
  }

  function renderInPagePastHistory() {
    const drawer = document.getElementById('ytf-past-drawer');
    if (!drawer) return;
    safeStorageGet('yt_focus_history', (data) => {
      const history = data.yt_focus_history || {};
      const td = today();
      const pastDates = Object.keys(history).filter(d => d !== td).sort().reverse();

      if (pastDates.length === 0) {
        drawer.innerHTML = `<div style="font-size:11px; color:#888; text-align:center; padding:8px;">Pichle kisi din ka record abhi nahi hai.</div>`;
        return;
      }

      drawer.innerHTML = pastDates.map((d) => {
        const item = history[d] || {};
        const wSec = item.watchTimeSeconds || 0;
        const vCount = item.videosWatched || 0;
        const chEntries = Object.entries(item.channels || {}).filter(([, c]) => (c.watchSeconds || 0) > 0);
        const chHtml = chEntries.length > 0
          ? chEntries.map(([name, c]) => `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>📺 ${escapeHtml(name)}</span><strong style="color:#00e676;">— ⏱️ ${fmt(c.watchSeconds || 0)}</strong></div>`).join('')
          : `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>📺 Recorded Channel (${vCount} videos)</span><strong style="color:#00e676;">— ⏱️ ${fmt(wSec)}</strong></div>`;

        return `
          <div>
            <button class="ytf-past-day-btn" data-pastdate="${d}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>🗓️ ${d}</strong>
                <span style="color:#00e676;font-weight:700;">⏱️ ${fmt(wSec)} (${vCount} vids) 👉 Click</span>
              </div>
            </button>
            <div class="ytf-past-day-detail" id="ytf-pdetail-${d}">
              ${chHtml}
            </div>
          </div>
        `;
      }).join('');

      drawer.querySelectorAll('.ytf-past-day-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const dt = btn.getAttribute('data-pastdate');
          const detailEl = document.getElementById(`ytf-pdetail-${dt}`);
          if (detailEl) detailEl.classList.toggle('open');
        });
      });
    });
  }

  function syncPanelState() {
    const locked = isLocked();
    const badge = document.getElementById('ytf-lock-badge');
    const wrap = document.getElementById('ytf-controls-wrap');
    if (badge) badge.style.display = locked ? 'inline' : 'none';
    if (wrap) wrap.style.opacity = locked ? '0.6' : '1';

    const setTog = (id, key, defTrue = false) => {
      const el = document.getElementById(id);
      if (el) el.checked = defTrue ? (settings[key] !== false) : !!settings[key];
    };
    if (IS_SPOTIFY) {
      setTog('ytf-sp-clean', 'spCleanUi', true);
      setTog('ytf-sp-reposition', 'spRepositionHeader', true);
      setTog('ytf-sp-zen', 'spZenMode', false);
      setTog('ytf-sp-promos', 'spHidePromos', true);
      setTog('ytf-sp-podcasts', 'spHidePodcasts', false);
      setTog('ytf-sp-blur-covers', 'blurSpotifyCovers', false);
      const curTheme = settings.spTheme || 'spotify-dark';
      document.querySelectorAll('#ytf-sp-themes .ytf-theme-chip').forEach((ch) => {
        ch.classList.toggle('active', ch.dataset.theme === curTheme);
      });
    } else {
      setTog('ytf-p-purevideo', 'onlyVideoOnPlay', true);
      setTog('ytf-p-sessionprompt', 'showSessionPrompt', true);
      setTog('ytf-p-shorts', 'blockShorts'); setTog('ytf-p-scroll', 'blockInfiniteScroll');
      setTog('ytf-p-blur', 'blurThumbnails'); setTog('ytf-p-sidebar', 'hideRecommended');
      setTog('ytf-p-blur-home', 'blurHomeThumbnails', true);
      setTog('ytf-p-blur-side', 'blurSidebarThumbnails', true);
      setTog('ytf-p-blur-end', 'blurEndScreens', true);
      setTog('ytf-p-blur-av', 'blurAvatars', false);
      setTog('ytf-p-blur-hover', 'blurHoverReveal', false);
      setTog('ytf-p-blur-ui', 'blurUiOverlays', false);
      setTog('ytf-p-comments', 'hideComments');
      setTog('ytf-p-homefeed', 'hideHomeFeed');
      setTog('ytf-p-autopause', 'autoPauseOnTabSwitch');
      setTog('ytf-p-autopip', 'autoPipOnTabSwitch');
      const bVal = Number.isFinite(Number(settings.blurIntensity)) ? Math.round(Number(settings.blurIntensity)) : 14;
      const pBlurRange = document.getElementById('ytf-p-blur-range');
      const pBlurVal = document.getElementById('ytf-p-blur-val');
      if (pBlurRange) pBlurRange.value = String(bVal);
      if (pBlurVal) pBlurVal.textContent = `${bVal}px`;
      const { width: pw, height: ph } = getPipDimensions();
      const pPipRange = document.getElementById('ytf-p-pip-range');
      const pPipVal = document.getElementById('ytf-p-pip-val');
      if (pPipRange) pPipRange.value = String(pw);
      if (pPipVal) pPipVal.textContent = `${pw}×${ph}`;
      const animSc = getAnimScale();
      const pAnimRange = document.getElementById('ytf-p-anim-range');
      const pAnimVal = document.getElementById('ytf-p-anim-val');
      if (pAnimRange) pAnimRange.value = String(animSc);
      if (pAnimVal) pAnimVal.textContent = animSc === 0 ? 'Off' : `${animSc}x`;
    }

    const startBtn = document.getElementById('ytf-p-start');
    const stopBtn = document.getElementById('ytf-p-stop');
    if (startBtn && stopBtn) {
      if (timerState.running) { startBtn.style.display = 'none'; stopBtn.style.display = ''; }
      else { startBtn.style.display = ''; stopBtn.style.display = 'none'; }
    }
  }

  function togglePanel() { panelOpen ? closePanel() : openPanel(); }
  function openPanel() {
    buildPopupPanel();
    const ov = document.getElementById('ytf-popup-overlay');
    const panel = document.getElementById('ytf-popup-panel');
    if (!ov) return;
    const btn = document.getElementById('ytf-trigger-btn');
    if (btn && panel) {
      const r = btn.getBoundingClientRect();
      const topPos = Math.max(12, Math.min(r.bottom + 8, window.innerHeight - 120));
      panel.style.top = `${topPos}px`;
      panel.style.left = `${Math.max(12, Math.min(r.left - 20, window.innerWidth - 395))}px`;
      panel.style.maxHeight = `${Math.max(260, window.innerHeight - topPos - 16)}px`;
    }
    ov.classList.add('open'); panel?.classList.remove('closing'); panelOpen = true;
    syncPanelState(); updatePopupPanelStats();
    safeStorageGet('yt_focus_stats', (d) => {
      const incoming = d.yt_focus_stats;
      if (incoming && incoming.todayDate === stats.todayDate) {
        stats.totalOpenTimeSeconds = Math.max(stats.totalOpenTimeSeconds || 0, incoming.totalOpenTimeSeconds || 0);
        stats.watchTimeSeconds = Math.max(stats.watchTimeSeconds || 0, incoming.watchTimeSeconds || 0);
        if (Array.isArray(incoming.playedVideoIds) && incoming.playedVideoIds.length > (stats.playedVideoIds?.length || 0)) {
          stats.playedVideoIds = Array.from(new Set([...(stats.playedVideoIds || []), ...incoming.playedVideoIds]));
        }
        if (incoming.channels) {
          stats.channels = mergeChannels(stats.channels || {}, incoming.channels);
        }
        if (panelOpen) updatePopupPanelStats();
      }
    });
  }
  function closePanel() {
    const p = document.getElementById('ytf-popup-panel');
    const ov = document.getElementById('ytf-popup-overlay');
    const delay = Math.max(0, Math.round(140 * getAnimScale()));
    if (p && delay > 0) { p.classList.add('closing'); setTimeout(() => { ov?.classList.remove('open'); panelOpen = false; }, delay); }
    else { ov?.classList.remove('open'); panelOpen = false; }
  }
  function updatePopupPanelStats() {
    if (!panelOpen) return;
    if (!cachedPanelTime || !cachedPanelTime.isConnected) {
      cachedPanelTime = document.getElementById('ytf-panel-time');
      cachedPanelOpen = document.getElementById('ytf-panel-open-time');
      cachedPanelCount = document.getElementById('ytf-panel-count');
      cachedPanelChBox = document.getElementById('ytf-live-channels-box');
    }
    if (cachedPanelTime) {
      const wt = fmt(stats.watchTimeSeconds);
      if (cachedPanelTime.textContent !== wt) cachedPanelTime.textContent = wt;
    }
    if (cachedPanelOpen) {
      const ot = fmt(stats.totalOpenTimeSeconds || 0);
      if (cachedPanelOpen.textContent !== ot) cachedPanelOpen.textContent = ot;
    }
    if (cachedPanelCount) {
      const vc = String(stats.playedVideoIds?.length || 0);
      if (cachedPanelCount.textContent !== vc) cachedPanelCount.textContent = vc;
    }

    if (IS_SPOTIFY) {
      const np = getSpotifyNowPlaying();
      const stEl = document.getElementById('ytf-sp-status');
      const tmEl = document.getElementById('ytf-sp-timer');
      const npBox = document.getElementById('ytf-sp-now-playing');
      if (stEl) stEl.textContent = np.playing ? 'Playing' : 'Ready';
      const rem = getTimerRemaining();
      if (tmEl) tmEl.textContent = (timerState.running && rem > 0) ? fmtCD(rem) : 'Off';
      if (npBox) {
        const safeTitle = escapeHtml(np.title);
        const safeArtist = escapeHtml(np.artist);
        const nextHtml = np.artist
          ? `<div class="ytf-lc-row"><span class="ytf-lc-name" title="${safeTitle}">🎵 ${safeTitle}</span><span class="ytf-lc-time">${safeArtist}</span></div>`
          : `<div style="font-size:11px; color:#b3b3b3; text-align:center;">🎵 ${safeTitle}</div>`;
        if (npBox.dataset.sig !== nextHtml) {
          npBox.dataset.sig = nextHtml;
          npBox.innerHTML = nextHtml;
        }
      }
      return;
    }

    if (cachedPanelChBox) {
      const entries = Object.entries(stats.channels || {})
        .filter(([, ch]) => (ch.watchSeconds || 0) > 0)
        .sort((a, b) => (b[1].watchSeconds || 0) - (a[1].watchSeconds || 0));

      const sig = entries.map(([n, c]) => `${n}:${Math.floor(c.watchSeconds || 0)}`).join('|');
      if (sig === lastRenderedChannelsSig) return;
      lastRenderedChannelsSig = sig;

      if (entries.length === 0) {
        cachedPanelChBox.innerHTML = `<div style="font-size:11px; color:#777; text-align:center;">Koi video play karein — Channel Name &amp; Play Time yahan dikhega</div>`;
      } else {
        cachedPanelChBox.innerHTML = entries.map(([name, ch]) => {
          const safeName = escapeHtml(name);
          return `
          <div class="ytf-lc-row">
            <span class="ytf-lc-name" title="${safeName}">📺 ${safeName}</span>
            <span class="ytf-lc-time">— ⏱️ ${fmt(ch.watchSeconds || 0)}</span>
          </div>
        `;
        }).join('');
      }
    }
  }

  function loadStoredData() {
    safeStorageGet(
      ['yt_focus_settings','yt_focus_stats','yt_focus_timer','yt_focus_pomodoro'],
      (d) => {
        if (d.yt_focus_settings) settings = { ...settings, ...d.yt_focus_settings };
        if (d.yt_focus_stats) {
          const td = today();
          if (d.yt_focus_stats.todayDate === td) {
            stats = { ...stats, ...d.yt_focus_stats };
          } else {
            stats = { todayDate: td, watchTimeSeconds: 0, totalOpenTimeSeconds: 0, playedVideoIds: [], channels: {} };
            persistStats();
          }
        }
        if (d.yt_focus_timer) timerState = d.yt_focus_timer;
        if (d.yt_focus_pomodoro) pomodoroState = d.yt_focus_pomodoro;

        applyClasses(); redirectShorts(); handleScroll();
        injectMastheadElements(); createOrUpdateLiveCountdown();

        if (timerState.blocked) showTimerBlockScreen();
        else if (pomodoroState.active && pomodoroState.phase === 'study') showPomodoroStudyOverlay();
        else if (IS_YOUTUBE) checkAndShowSessionPrompt();
      }
    );
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.yt_focus_settings) {
      settings = { ...settings, ...changes.yt_focus_settings.newValue };
      applyClasses(); redirectShorts(); handleScroll();
      if (settings.showSessionPrompt === false) hideSessionPrompt();
      if (panelOpen) syncPanelState();
    }
    if (changes.yt_focus_stats && changes.yt_focus_stats.newValue) {
      const incoming = changes.yt_focus_stats.newValue;
      if (incoming.todayDate !== stats.todayDate) {
        stats = incoming;
      } else {
        stats.totalOpenTimeSeconds = Math.max(stats.totalOpenTimeSeconds || 0, incoming.totalOpenTimeSeconds || 0);
        stats.watchTimeSeconds = Math.max(stats.watchTimeSeconds || 0, incoming.watchTimeSeconds || 0);
        if (Array.isArray(incoming.playedVideoIds) && incoming.playedVideoIds.length > (stats.playedVideoIds?.length || 0)) {
          stats.playedVideoIds = Array.from(new Set([...(stats.playedVideoIds || []), ...incoming.playedVideoIds]));
        }
        if (incoming.channels && panelOpen) {
          stats.channels = mergeChannels(stats.channels || {}, incoming.channels);
        }
      }
      if (!document.hidden) {
        if (!wasPureVideoPlaying || lastMastheadHover) updateTopbarStats();
        if (panelOpen) updatePopupPanelStats();
      }
    }
    if (changes.yt_focus_timer) {
      timerState = changes.yt_focus_timer.newValue;
      createOrUpdateLiveCountdown(); injectMastheadElements();
      if (timerState.blocked) { hideSessionPrompt(); showTimerBlockScreen(); }
      else if (!timerState.running) { hideTimerBlockScreen(); if (IS_YOUTUBE && !pomodoroState.active) checkAndShowSessionPrompt(); }
      if (panelOpen) syncPanelState();
    }
    if (changes.yt_focus_pomodoro) {
      pomodoroState = changes.yt_focus_pomodoro.newValue;
      createOrUpdateLiveCountdown(); syncPomodoroUI(); updatePomodoroOverlay();
      if (!pomodoroState.active) { hidePomodoroStudyOverlay(); }
    }
  });

  window.addEventListener('yt-navigate-finish', () => {
    redirectShorts(); extractVid(); handleScroll(); injectMastheadElements(); syncPureVideoFocusMode();
  });
  window.addEventListener('popstate', () => { redirectShorts(); extractVid(); syncPureVideoFocusMode(); });

  const mainTickTimer = setInterval(() => {
    if (!isContextValid()) { clearInterval(mainTickTimer); clearInterval(scrollTickTimer); return; }
    if (IS_YOUTUBE) {
      tickWatchTracker();
      if (!document.hidden) {
        injectMastheadElements();
        if (!wasPureVideoPlaying || lastMastheadHover) updateTopbarStats();
        if (panelOpen) updatePopupPanelStats();
      }
    }
    if (!document.hidden) {
      createOrUpdateLiveCountdown();
      if (pomodoroState.active && pomodoroState.phase === 'study') updatePomodoroOverlay();
    }
  }, 1000);

  const scrollTickTimer = setInterval(() => {
    if (!isContextValid()) { clearInterval(mainTickTimer); clearInterval(scrollTickTimer); return; }
    if (IS_YOUTUBE && !document.hidden && !location.pathname.startsWith('/watch')) handleScroll();
  }, 3000);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (IS_YOUTUBE && activeVideoEl && !activeVideoEl.paused && !activeVideoEl.ended) {
        if (settings.autoPipOnTabSwitch) {
          enterCustomPip(true);
        } else if (settings.autoPauseOnTabSwitch) {
          activeVideoEl.pause();
        }
      }
      if (dirtyWatchStats) persistStats();
    } else if (IS_YOUTUBE) {
      if (settings.autoPipOnTabSwitch && (activePipWindow || document.pictureInPictureElement)) {
        exitCustomPip();
      }
      updateTopbarStats();
      createOrUpdateLiveCountdown();
      if (panelOpen) updatePopupPanelStats();
      if (pomodoroState.active && pomodoroState.phase === 'study') updatePomodoroOverlay();
    }
  });

  if (isContextValid() && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg?.action === 'AUTO_PIP_TRIGGER') {
        if (IS_YOUTUBE && settings.autoPipOnTabSwitch) {
          enterCustomPip(true).then((res) => sendResponse(res));
          return true;
        }
        sendResponse({ status: 'disabled' });
      } else if (msg?.action === 'ENTER_PIP_NOW') {
        if (IS_YOUTUBE) {
          enterCustomPip(false).then((res) => sendResponse(res));
          return true;
        }
        sendResponse({ status: 'not_yt' });
      }
    });
  }

  // Apply default header cleanup immediately at document_start to avoid flicker
  if (IS_YOUTUBE) {
    document.documentElement.classList.add('yt-hide-mic', 'yt-hide-create', 'yt-hide-notif-btn');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadStoredData);
  else loadStoredData();

  window.addEventListener('beforeunload', () => {
    if (dirtyWatchStats) persistStats();
  });
})();
