/**
 * YouTube Focus — Analytics, Watch History & Settings Dashboard Script
 */

document.addEventListener('DOMContentLoaded', () => {
  const TYPING_PARAGRAPHS = [
    "Discipline is the bridge between goals and accomplishment. Every moment you choose to study instead of scroll, you are investing in your future self. Great minds are built not by talent alone but by consistent daily effort and the courage to resist immediate gratification when greater rewards await ahead.",
    "Your future self is watching the choices you make today. Every hour spent learning instead of wasting time is a gift to the person you will become. Champions are not born with extraordinary talent; they are built through extraordinary dedication and relentless daily practice without excuses or shortcuts whatsoever.",
    "The difference between ordinary and extraordinary is practice. When everyone else is resting, the great ones are studying. When everyone else gives up, the resilient ones push harder. You have the potential to achieve anything you desire if you are willing to work for it every single day.",
    "Success in any field demands sacrifice. Giving up short-term entertainment for long-term achievement is the only path forward. Every question you solve today, every concept you master this week, compounds into mastery over months. Trust the process, embrace difficulty, and become who you are truly meant to be.",
    "Focus is the most powerful tool you possess. In a world of endless distractions, the ability to concentrate deeply on what matters most is your greatest competitive advantage. Guard your attention fiercely. Every moment of deep work counts. Your dreams are worth more than any video you will watch.",
  ];

  const kpiTotalWatchTime = document.getElementById('kpiTotalWatchTime');
  const kpiTotalOpenTime = document.getElementById('kpiTotalOpenTime');
  const kpiTotalVideos = document.getElementById('kpiTotalVideos');
  const kpiDaysTracked = document.getElementById('kpiDaysTracked');
  const pastDaysCountBadge = document.getElementById('pastDaysCountBadge');

  const btnShowTodayView = document.getElementById('btnShowTodayView');
  const btnShowPastView = document.getElementById('btnShowPastView');
  const btnShowSettingsView = document.getElementById('btnShowSettingsView');
  const btnHeaderSettings = document.getElementById('btnHeaderSettings');
  const btnRefresh = document.getElementById('btnRefresh');
  const dashLockBadge = document.getElementById('dashLockBadge');

  const todaySection = document.getElementById('todaySection');
  const pastDaysSection = document.getElementById('pastDaysSection');
  const settingsSection = document.getElementById('settingsSection');

  const todayContainer = document.getElementById('todayContainer');
  const pastDateSelectorList = document.getElementById('pastDateSelectorList');
  const selectedPastDayReport = document.getElementById('selectedPastDayReport');

  // Settings elements
  const dashYtControlsCard = document.getElementById('dashYtControlsCard');
  const dashControlsLockNote = document.getElementById('dashControlsLockNote');
  const dashPureVideoMode = document.getElementById('dashPureVideoMode');
  const dashSessionPrompt = document.getElementById('dashSessionPrompt');
  const dashBlockShorts = document.getElementById('dashBlockShorts');
  const dashBlockScroll = document.getElementById('dashBlockScroll');
  const dashBlurThumbnails = document.getElementById('dashBlurThumbnails');
  const dashBlurIntensity = document.getElementById('dashBlurIntensity');
  const dashBlurVal = document.getElementById('dashBlurVal');
  const dashBlurPreview = document.getElementById('dashBlurPreview');
  const dashBlurGrayscale = document.getElementById('dashBlurGrayscale');
  const dashBlurGrayVal = document.getElementById('dashBlurGrayVal');
  const dashBlurHome = document.getElementById('dashBlurHome');
  const dashBlurSidebar = document.getElementById('dashBlurSidebar');
  const dashBlurEnd = document.getElementById('dashBlurEnd');
  const dashBlurAvatars = document.getElementById('dashBlurAvatars');
  const dashBlurSpotify = document.getElementById('dashBlurSpotify');
  const dashBlurHover = document.getElementById('dashBlurHover');
  const dashBlurUi = document.getElementById('dashBlurUi');
  const dashHideRecommended = document.getElementById('dashHideRecommended');
  const dashHideComments = document.getElementById('dashHideComments');
  const dashHideHomeFeed = document.getElementById('dashHideHomeFeed');
  const dashHideEndScreens = document.getElementById('dashHideEndScreens');
  const dashHideLiveChat = document.getElementById('dashHideLiveChat');
  const dashHideNotif = document.getElementById('dashHideNotif');
  const dashHideMic = document.getElementById('dashHideMic');
  const dashHideCreate = document.getElementById('dashHideCreate');
  const dashHideNotifBtn = document.getElementById('dashHideNotifBtn');
  const dashShowQuickTools = document.getElementById('dashShowQuickTools');
  const dashStrictMode = document.getElementById('dashStrictMode');

  // Playback optimization, PiP & Animation elements
  const dashSpeedPills = document.getElementById('dashSpeedPills');
  const dashAutoPause = document.getElementById('dashAutoPause');
  const dashPureVideoToast = document.getElementById('dashPureVideoToast');
  const dashShowHud = document.getElementById('dashShowHud');
  const dashAutoPip = document.getElementById('dashAutoPip');
  const dashOpenPipBtn = document.getElementById('dashOpenPipBtn');
  const dashPipModePills = document.getElementById('dashPipModePills');
  const dashPipWidth = document.getElementById('dashPipWidth');
  const dashPipWidthVal = document.getElementById('dashPipWidthVal');
  const dashPipHeight = document.getElementById('dashPipHeight');
  const dashPipHeightVal = document.getElementById('dashPipHeightVal');
  const dashPipSizePresets = document.getElementById('dashPipSizePresets');
  const dashAnimScale = document.getElementById('dashAnimScale');
  const dashAnimVal = document.getElementById('dashAnimVal');
  const dashAnimBadge = document.getElementById('dashAnimBadge');
  const dashAnimPresets = document.getElementById('dashAnimPresets');
  const dashApplyAnimPage = document.getElementById('dashApplyAnimPage');

  // Timer elements
  const dashTimerBadge = document.getElementById('dashTimerBadge');
  const dashTimerDisplay = document.getElementById('dashTimerDisplay');
  const dashTimerInputGroup = document.getElementById('dashTimerInputGroup');
  const dashTimerInput = document.getElementById('dashTimerInput');
  const dashStartTimerBtn = document.getElementById('dashStartTimerBtn');
  const dashStopTimerBtn = document.getElementById('dashStopTimerBtn');
  const dashTimerChips = document.getElementById('dashTimerChips');

  // Pomodoro elements
  const dashPomCard = document.getElementById('dashPomCard');
  const dashPomBadge = document.getElementById('dashPomBadge');
  const dashPomCycle = document.getElementById('dashPomCycle');
  const dashPomDisplay = document.getElementById('dashPomDisplay');
  const dashPomStudyInput = document.getElementById('dashPomStudyInput');
  const dashPomBreakInput = document.getElementById('dashPomBreakInput');
  const dashPomPresets = document.getElementById('dashPomPresets');
  const dashStartPomBtn = document.getElementById('dashStartPomBtn');
  const dashStopPomBtn = document.getElementById('dashStopPomBtn');

  // Theme & Spotify elements
  const dashThemeChips = document.getElementById('dashThemeChips');
  const dashOpenSpotifyBtn = document.getElementById('dashOpenSpotifyBtn');
  const dashSpCleanUi = document.getElementById('dashSpCleanUi');
  const dashSpReposition = document.getElementById('dashSpReposition');
  const dashSpZenMode = document.getElementById('dashSpZenMode');
  const dashSpHidePromos = document.getElementById('dashSpHidePromos');
  const dashSpHidePodcasts = document.getElementById('dashSpHidePodcasts');

  // Strict typing challenge elements
  const dashTypingOverlay = document.getElementById('dashTypingOverlay');
  const dashTypingTarget = document.getElementById('dashTypingTarget');
  const dashTypingFill = document.getElementById('dashTypingFill');
  const dashTypingInput = document.getElementById('dashTypingInput');
  const dashTypingMsg = document.getElementById('dashTypingMsg');
  const dashTypingCancel = document.getElementById('dashTypingCancel');
  const dashTypingUnlock = document.getElementById('dashTypingUnlock');
  const dashToast = document.getElementById('dashToast');

  let currentView = location.hash === '#past-days'
    ? 'past'
    : (location.hash === '#settings' ? 'settings' : 'today');
  let selectedPastDate = null;
  let cachedState = {};
  let currentChallengeTarget = 'settings';
  let currentChallengePara = '';
  let toastTimeout = null;

  function showToast(msg) {
    if (!dashToast) return;
    dashToast.textContent = msg;
    dashToast.classList.add('show');
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => dashToast.classList.remove('show'), 1800);
  }

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
  }

  function mergeChannels(existing = {}, incoming = {}) {
    const merged = { ...existing };
    for (const [chName, chData] of Object.entries(incoming || {})) {
      if (!chData) continue;
      if (!merged[chName]) {
        merged[chName] = { ...chData };
      } else {
        const prevIds = Array.isArray(merged[chName].videoIds) ? merged[chName].videoIds : [];
        const nextIds = Array.isArray(chData.videoIds) ? chData.videoIds : [];
        const unionIds = Array.from(new Set([...prevIds, ...nextIds]));
        const mergedVids = { ...(merged[chName].videos || {}) };
        for (const [vidId, vObj] of Object.entries(chData.videos || {})) {
          if (!mergedVids[vidId]) mergedVids[vidId] = { ...vObj };
          else mergedVids[vidId] = { title: vObj.title || mergedVids[vidId].title || 'Video', watchSeconds: Math.max(mergedVids[vidId].watchSeconds || 0, vObj.watchSeconds || 0) };
        }
        merged[chName] = {
          watchSeconds: Math.max(merged[chName].watchSeconds || 0, chData.watchSeconds || 0),
          videosCount: Math.max(merged[chName].videosCount || 0, chData.videosCount || 0, unionIds.length),
          videoIds: unionIds,
          videos: mergedVids
        };
      }
    }
    return merged;
  }

  function getTodayDateString() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function formatTime(totalSeconds) {
    if (!totalSeconds || totalSeconds < 0) totalSeconds = 0;
    totalSeconds = Math.floor(totalSeconds);
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
    return `${mins}m ${secs}s`;
  }

  function formatCountdown(sec) {
    if (!sec || sec <= 0) return '0:00';
    sec = Math.ceil(sec);
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  }

  function getTimerRemaining(t) {
    if (!t) return 0;
    if (t.running && !t.paused && !t.blocked && t.endTime) {
      return Math.max(0, Math.ceil((t.endTime - Date.now()) / 1000));
    }
    return Math.max(0, t.remainingSeconds || 0);
  }

  function getPomodoroRemaining(p) {
    if (!p) return 0;
    if (p.active && p.endTime) {
      return Math.max(0, Math.ceil((p.endTime - Date.now()) / 1000));
    }
    return Math.max(0, p.remainingSeconds || 0);
  }

  function isStrictlyLocked(data) {
    const strict = !!data.yt_focus_settings?.strictMode;
    const timerRunning = !!data.yt_focus_timer?.running && !data.yt_focus_timer?.paused;
    const timerBlocked = !!data.yt_focus_timer?.blocked;
    const pomodoroStudy = !!data.yt_focus_pomodoro?.active && data.yt_focus_pomodoro?.phase === 'study';
    return strict && (timerRunning || timerBlocked || pomodoroStudy);
  }

  function formatDateFriendly(dateStr) {
    const today = getTodayDateString();
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        const formatted = d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
        return dateStr === today ? `Aaj (Today) — ${formatted}` : formatted;
      }
    } catch (_) {}
    return dateStr;
  }

  function switchDashboardView(view) {
    currentView = view;
    btnShowTodayView?.classList.toggle('active', view === 'today');
    btnShowPastView?.classList.toggle('active', view === 'past');
    btnShowSettingsView?.classList.toggle('active', view === 'settings');
    if (todaySection) todaySection.style.display = view === 'today' ? 'block' : 'none';
    if (pastDaysSection) pastDaysSection.style.display = view === 'past' ? 'block' : 'none';
    if (settingsSection) settingsSection.style.display = view === 'settings' ? 'block' : 'none';

    const targetHash = view === 'past' ? '#past-days' : (view === 'settings' ? '#settings' : '');
    if (location.hash !== targetHash) {
      try { history.replaceState(null, '', location.pathname + targetHash); } catch (_) {}
    }

    if (view === 'settings') renderSettingsView(cachedState);
    else loadAndRenderHistory();
  }

  btnShowTodayView?.addEventListener('click', () => switchDashboardView('today'));
  btnShowPastView?.addEventListener('click', () => switchDashboardView('past'));
  btnShowSettingsView?.addEventListener('click', () => switchDashboardView('settings'));
  btnHeaderSettings?.addEventListener('click', () => switchDashboardView('settings'));

  window.addEventListener('hashchange', () => {
    const v = location.hash === '#past-days'
      ? 'past'
      : (location.hash === '#settings' ? 'settings' : 'today');
    if (v !== currentView) switchDashboardView(v);
  });

  function renderSettingsView(data) {
    const s = data.yt_focus_settings || {};
    const curTheme = s.spTheme || 'spotify-dark';
    document.documentElement.setAttribute('data-theme', curTheme);

    if (dashThemeChips) {
      dashThemeChips.querySelectorAll('.dash-theme-chip').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.theme === curTheme);
      });
    }

    if (dashPureVideoMode) dashPureVideoMode.checked = s.onlyVideoOnPlay !== false;
    if (dashSessionPrompt) dashSessionPrompt.checked = s.showSessionPrompt !== false;
    if (dashBlockShorts) dashBlockShorts.checked = s.blockShorts !== false;
    if (dashBlockScroll) dashBlockScroll.checked = s.blockInfiniteScroll !== false;
    if (dashBlurThumbnails) dashBlurThumbnails.checked = !!s.blurThumbnails;
    const blurPx = Number.isFinite(Number(s.blurIntensity)) ? Math.max(2, Math.min(32, Math.round(Number(s.blurIntensity)))) : 14;
    const grayPct = Number.isFinite(Number(s.blurGrayscale)) ? Math.max(0, Math.min(100, Math.round(Number(s.blurGrayscale)))) : 70;
    if (dashBlurIntensity) dashBlurIntensity.value = String(blurPx);
    if (dashBlurVal) dashBlurVal.textContent = `${blurPx}px`;
    if (dashBlurGrayscale) dashBlurGrayscale.value = String(grayPct);
    if (dashBlurGrayVal) dashBlurGrayVal.textContent = `${grayPct}%`;
    if (dashBlurPreview) {
      dashBlurPreview.style.filter = s.blurThumbnails ? `blur(${Math.round(blurPx * 0.45)}px) grayscale(${grayPct}%)` : 'none';
    }
    if (dashBlurHome) dashBlurHome.checked = s.blurHomeThumbnails !== false;
    if (dashBlurSidebar) dashBlurSidebar.checked = s.blurSidebarThumbnails !== false;
    if (dashBlurEnd) dashBlurEnd.checked = s.blurEndScreens !== false;
    if (dashBlurAvatars) dashBlurAvatars.checked = !!s.blurAvatars;
    if (dashBlurSpotify) dashBlurSpotify.checked = !!s.blurSpotifyCovers;
    if (dashBlurHover) dashBlurHover.checked = !!s.blurHoverReveal;
    if (dashBlurUi) dashBlurUi.checked = !!s.blurUiOverlays;
    if (dashHideRecommended) dashHideRecommended.checked = s.hideRecommended !== false;
    if (dashHideComments) dashHideComments.checked = s.hideComments !== false;
    if (dashHideHomeFeed) dashHideHomeFeed.checked = !!s.hideHomeFeed;
    if (dashHideEndScreens) dashHideEndScreens.checked = s.hideEndScreens !== false;
    if (dashHideLiveChat) dashHideLiveChat.checked = !!s.hideLiveChat;
    if (dashHideNotif) dashHideNotif.checked = !!s.hideNotifications;
    if (dashHideMic) dashHideMic.checked = s.hideMicButton !== false;
    if (dashHideCreate) dashHideCreate.checked = s.hideCreateButton !== false;
    if (dashHideNotifBtn) dashHideNotifBtn.checked = s.hideNotificationButton !== false;
    if (dashShowQuickTools) dashShowQuickTools.checked = s.showHeaderQuickTools !== false;
    if (dashStrictMode) dashStrictMode.checked = !!s.strictMode;

    const defSpeed = Number(s.defaultPlaybackSpeed) || 1;
    dashSpeedPills?.querySelectorAll('.dash-chip').forEach((btn) => {
      btn.classList.toggle('active', Math.abs(parseFloat(btn.dataset.speed) - defSpeed) < 0.01);
    });
    if (dashAutoPause) dashAutoPause.checked = !!s.autoPauseOnTabSwitch;
    if (dashPureVideoToast) dashPureVideoToast.checked = s.showPureVideoToast !== false;
    if (dashShowHud) dashShowHud.checked = s.showHud !== false;

    // PiP
    if (dashAutoPip) dashAutoPip.checked = !!s.autoPipOnTabSwitch;
    const pipMode = s.pipMode === 'native' ? 'native' : 'auto';
    dashPipModePills?.querySelectorAll('.dash-chip').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === pipMode);
    });
    const pw = Number.isFinite(Number(s.pipWidth)) ? Math.max(240, Math.min(960, Math.round(Number(s.pipWidth)))) : 480;
    const ph = Number.isFinite(Number(s.pipHeight)) ? Math.max(135, Math.min(540, Math.round(Number(s.pipHeight)))) : 270;
    if (dashPipWidth) dashPipWidth.value = String(pw);
    if (dashPipWidthVal) dashPipWidthVal.textContent = `${pw}px`;
    if (dashPipHeight) dashPipHeight.value = String(ph);
    if (dashPipHeightVal) dashPipHeightVal.textContent = `${ph}px`;
    dashPipSizePresets?.querySelectorAll('.dash-chip').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.w) === pw && Number(btn.dataset.h) === ph);
    });

    // Animation Scale
    const animSc = Number.isFinite(Number(s.animationScale)) ? Math.max(0, Math.min(2.5, Number(s.animationScale))) : 1;
    document.documentElement.style.setProperty('--ytf-anim-scale', String(animSc));
    if (dashAnimScale) dashAnimScale.value = String(animSc);
    const animLabel = animSc === 0 ? 'Off' : `${animSc}x`;
    if (dashAnimVal) dashAnimVal.textContent = animLabel;
    if (dashAnimBadge) dashAnimBadge.textContent = animSc === 0 ? '0x Instant' : (animSc < 1 ? `${animSc}x Fast` : (animSc === 1 ? '1x Normal' : `${animSc}x Slow`));
    dashAnimPresets?.querySelectorAll('.dash-chip').forEach((btn) => {
      btn.classList.toggle('active', Math.abs(parseFloat(btn.dataset.anim) - animSc) < 0.01);
    });
    if (dashApplyAnimPage) dashApplyAnimPage.checked = !!s.applyAnimScaleToPage;

    if (dashSpCleanUi) dashSpCleanUi.checked = s.spCleanUi !== false;
    if (dashSpReposition) dashSpReposition.checked = s.spRepositionHeader !== false;
    if (dashSpZenMode) dashSpZenMode.checked = !!s.spZenMode;
    if (dashSpHidePromos) dashSpHidePromos.checked = s.spHidePromos !== false;
    if (dashSpHidePodcasts) dashSpHidePodcasts.checked = !!s.spHidePodcasts;

    const locked = isStrictlyLocked(data);
    if (dashLockBadge) dashLockBadge.style.display = locked ? 'inline-block' : 'none';
    if (dashControlsLockNote) dashControlsLockNote.style.display = locked ? 'inline' : 'none';
    if (dashYtControlsCard) dashYtControlsCard.classList.toggle('locked', locked);

    // Timer
    const timer = data.yt_focus_timer;
    if (timer && timer.running && !timer.blocked) {
      if (dashTimerDisplay) dashTimerDisplay.textContent = formatCountdown(getTimerRemaining(timer));
      if (dashTimerBadge) {
        dashTimerBadge.textContent = timer.paused ? 'Paused' : 'Active';
        dashTimerBadge.className = `dash-status-badge ${timer.paused ? 'paused' : 'active'}`;
      }
      if (dashTimerInputGroup) dashTimerInputGroup.style.display = 'none';
      if (dashTimerChips) dashTimerChips.style.display = 'none';
      if (dashStopTimerBtn) dashStopTimerBtn.style.display = 'block';
    } else if (timer && timer.blocked) {
      if (dashTimerDisplay) dashTimerDisplay.textContent = '0:00';
      if (dashTimerBadge) {
        dashTimerBadge.textContent = 'Blocked';
        dashTimerBadge.className = 'dash-status-badge active';
      }
      if (dashTimerInputGroup) dashTimerInputGroup.style.display = 'none';
      if (dashTimerChips) dashTimerChips.style.display = 'none';
      if (dashStopTimerBtn) dashStopTimerBtn.style.display = 'block';
    } else {
      if (dashTimerDisplay) dashTimerDisplay.textContent = '--:--';
      if (dashTimerBadge) {
        dashTimerBadge.textContent = 'Inactive';
        dashTimerBadge.className = 'dash-status-badge';
      }
      if (dashTimerInputGroup) dashTimerInputGroup.style.display = 'flex';
      if (dashTimerChips) dashTimerChips.style.display = 'flex';
      if (dashStopTimerBtn) dashStopTimerBtn.style.display = 'none';
    }

    // Pomodoro
    const pom = data.yt_focus_pomodoro || { active: false, phase: 'study' };
    if (pom.active) {
      if (dashPomBadge) {
        dashPomBadge.textContent = pom.phase === 'study' ? 'Study Phase' : 'Break Time';
        dashPomBadge.className = `dash-status-badge ${pom.phase === 'study' ? 'active' : 'break'}`;
      }
      if (dashPomCard) dashPomCard.classList.toggle('break-active', pom.phase === 'break');
      if (dashPomCycle) dashPomCycle.textContent = `Cycle ${(pom.cycleCount || 0) + 1}`;
      if (dashPomDisplay) dashPomDisplay.textContent = formatCountdown(getPomodoroRemaining(pom));
      if (dashStartPomBtn) dashStartPomBtn.style.display = 'none';
      if (dashStopPomBtn) dashStopPomBtn.style.display = 'block';
    } else {
      if (dashPomBadge) {
        dashPomBadge.textContent = 'Inactive';
        dashPomBadge.className = 'dash-status-badge';
      }
      if (dashPomCard) dashPomCard.classList.remove('break-active');
      if (dashPomCycle) dashPomCycle.textContent = 'Ready to start';
      const stMin = parseInt(dashPomStudyInput?.value, 10) || 25;
      if (dashPomDisplay) dashPomDisplay.textContent = `${stMin}:00`;
      if (dashStartPomBtn) dashStartPomBtn.style.display = 'block';
      if (dashStopPomBtn) dashStopPomBtn.style.display = 'none';
    }
  }

  function updateSetting(key, val) {
    const nextSettings = { ...(cachedState.yt_focus_settings || {}), [key]: val };
    cachedState.yt_focus_settings = nextSettings;
    chrome.storage.local.set({ yt_focus_settings: nextSettings }, () => {
      void chrome.runtime?.lastError;
      showToast('Settings saved');
    });
  }

  function bindToggle(el, key) {
    if (!el) return;
    el.addEventListener('change', (e) => {
      if (isStrictlyLocked(cachedState)) {
        e.preventDefault();
        el.checked = !e.target.checked;
        openTypingChallenge('settings');
        return;
      }
      updateSetting(key, e.target.checked);
      renderSettingsView(cachedState);
    });
  }

  bindToggle(dashPureVideoMode, 'onlyVideoOnPlay');
  bindToggle(dashSessionPrompt, 'showSessionPrompt');
  bindToggle(dashBlockShorts, 'blockShorts');
  bindToggle(dashBlockScroll, 'blockInfiniteScroll');
  bindToggle(dashBlurThumbnails, 'blurThumbnails');
  bindToggle(dashBlurHome, 'blurHomeThumbnails');
  bindToggle(dashBlurSidebar, 'blurSidebarThumbnails');
  bindToggle(dashBlurEnd, 'blurEndScreens');
  bindToggle(dashBlurAvatars, 'blurAvatars');
  bindToggle(dashBlurSpotify, 'blurSpotifyCovers');
  bindToggle(dashBlurHover, 'blurHoverReveal');
  bindToggle(dashBlurUi, 'blurUiOverlays');
  bindToggle(dashHideRecommended, 'hideRecommended');
  bindToggle(dashHideComments, 'hideComments');
  bindToggle(dashHideHomeFeed, 'hideHomeFeed');
  bindToggle(dashHideEndScreens, 'hideEndScreens');
  bindToggle(dashHideLiveChat, 'hideLiveChat');
  bindToggle(dashHideNotif, 'hideNotifications');
  bindToggle(dashHideMic, 'hideMicButton');
  bindToggle(dashHideCreate, 'hideCreateButton');
  bindToggle(dashHideNotifBtn, 'hideNotificationButton');
  bindToggle(dashShowQuickTools, 'showHeaderQuickTools');
  bindToggle(dashStrictMode, 'strictMode');
  bindToggle(dashAutoPause, 'autoPauseOnTabSwitch');
  bindToggle(dashPureVideoToast, 'showPureVideoToast');
  bindToggle(dashShowHud, 'showHud');
  bindToggle(dashAutoPip, 'autoPipOnTabSwitch');
  bindToggle(dashApplyAnimPage, 'applyAnimScaleToPage');

  if (dashBlurIntensity) {
    let blurSaveTimer = null;
    dashBlurIntensity.addEventListener('input', (e) => {
      if (isStrictlyLocked(cachedState)) {
        const prev = Number.isFinite(Number(cachedState.yt_focus_settings?.blurIntensity))
          ? Math.round(Number(cachedState.yt_focus_settings.blurIntensity)) : 14;
        e.target.value = String(prev);
        if (dashBlurVal) dashBlurVal.textContent = `${prev}px`;
        openTypingChallenge('settings');
        return;
      }
      const val = Math.max(2, Math.min(32, parseInt(e.target.value, 10) || 14));
      const gPct = Number.isFinite(Number(cachedState.yt_focus_settings?.blurGrayscale))
        ? Math.round(Number(cachedState.yt_focus_settings.blurGrayscale)) : 70;
      if (dashBlurVal) dashBlurVal.textContent = `${val}px`;
      if (dashBlurPreview) {
        dashBlurPreview.style.filter = `blur(${Math.round(val * 0.45)}px) grayscale(${gPct}%)`;
      }
      if (blurSaveTimer) clearTimeout(blurSaveTimer);
      blurSaveTimer = setTimeout(() => {
        const nextSettings = { ...(cachedState.yt_focus_settings || {}), blurIntensity: val, blurThumbnails: true };
        cachedState.yt_focus_settings = nextSettings;
        if (dashBlurThumbnails) dashBlurThumbnails.checked = true;
        chrome.storage.local.set({ yt_focus_settings: nextSettings }, () => {
          void chrome.runtime?.lastError;
          showToast(`Blur set to ${val}px`);
        });
      }, 90);
    });
  }

  if (dashBlurGrayscale) {
    let graySaveTimer = null;
    dashBlurGrayscale.addEventListener('input', (e) => {
      if (isStrictlyLocked(cachedState)) {
        const prev = Number.isFinite(Number(cachedState.yt_focus_settings?.blurGrayscale))
          ? Math.round(Number(cachedState.yt_focus_settings.blurGrayscale)) : 70;
        e.target.value = String(prev);
        if (dashBlurGrayVal) dashBlurGrayVal.textContent = `${prev}%`;
        openTypingChallenge('settings');
        return;
      }
      const val = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
      const bPx = Number.isFinite(Number(cachedState.yt_focus_settings?.blurIntensity))
        ? Math.round(Number(cachedState.yt_focus_settings.blurIntensity)) : 14;
      if (dashBlurGrayVal) dashBlurGrayVal.textContent = `${val}%`;
      if (dashBlurPreview) {
        dashBlurPreview.style.filter = `blur(${Math.round(bPx * 0.45)}px) grayscale(${val}%)`;
      }
      if (graySaveTimer) clearTimeout(graySaveTimer);
      graySaveTimer = setTimeout(() => updateSetting('blurGrayscale', val), 90);
    });
  }

  dashPipModePills?.addEventListener('click', (e) => {
    const btn = e.target.closest('.dash-chip');
    if (!btn) return;
    updateSetting('pipMode', btn.dataset.mode === 'native' ? 'native' : 'auto');
    renderSettingsView(cachedState);
  });

  if (dashPipWidth) {
    let wTimer = null;
    dashPipWidth.addEventListener('input', (e) => {
      const w = Math.max(240, Math.min(960, parseInt(e.target.value, 10) || 480));
      if (dashPipWidthVal) dashPipWidthVal.textContent = `${w}px`;
      if (wTimer) clearTimeout(wTimer);
      wTimer = setTimeout(() => updateSetting('pipWidth', w), 90);
    });
  }

  if (dashPipHeight) {
    let hTimer = null;
    dashPipHeight.addEventListener('input', (e) => {
      const h = Math.max(135, Math.min(540, parseInt(e.target.value, 10) || 270));
      if (dashPipHeightVal) dashPipHeightVal.textContent = `${h}px`;
      if (hTimer) clearTimeout(hTimer);
      hTimer = setTimeout(() => updateSetting('pipHeight', h), 90);
    });
  }

  dashPipSizePresets?.addEventListener('click', (e) => {
    const btn = e.target.closest('.dash-chip');
    if (!btn) return;
    const w = parseInt(btn.dataset.w, 10) || 480;
    const h = parseInt(btn.dataset.h, 10) || 270;
    const nextSettings = { ...(cachedState.yt_focus_settings || {}), pipWidth: w, pipHeight: h };
    cachedState.yt_focus_settings = nextSettings;
    chrome.storage.local.set({ yt_focus_settings: nextSettings }, () => {
      void chrome.runtime?.lastError;
      showToast(`PiP size set to ${w}×${h}`);
      renderSettingsView(cachedState);
    });
  });

  dashOpenPipBtn?.addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: 'TRIGGER_PIP_ON_YT' }, (res) => {
      void chrome.runtime?.lastError;
      if (res?.status === 'ok') showToast(`PiP opened (${res.mode || 'auto'})`);
      else if (res?.status === 'no_tab') showToast('Pehle YouTube video tab open karein');
      else showToast('YouTube tab par 📌 PiP button click karein');
    });
  });

  if (dashAnimScale) {
    let animTimer = null;
    dashAnimScale.addEventListener('input', (e) => {
      const sc = Math.max(0, Math.min(2.5, parseFloat(e.target.value)));
      document.documentElement.style.setProperty('--ytf-anim-scale', String(sc));
      if (dashAnimVal) dashAnimVal.textContent = sc === 0 ? 'Off' : `${sc}x`;
      if (dashAnimBadge) dashAnimBadge.textContent = sc === 0 ? '0x Instant' : (sc < 1 ? `${sc}x Fast` : (sc === 1 ? '1x Normal' : `${sc}x Slow`));
      if (animTimer) clearTimeout(animTimer);
      animTimer = setTimeout(() => updateSetting('animationScale', sc), 90);
    });
  }

  dashAnimPresets?.addEventListener('click', (e) => {
    const btn = e.target.closest('.dash-chip');
    if (!btn) return;
    const sc = Math.max(0, Math.min(2.5, parseFloat(btn.dataset.anim)));
    document.documentElement.style.setProperty('--ytf-anim-scale', String(sc));
    updateSetting('animationScale', sc);
    renderSettingsView(cachedState);
  });

  dashSpeedPills?.addEventListener('click', (e) => {
    const btn = e.target.closest('.dash-chip');
    if (!btn) return;
    if (isStrictlyLocked(cachedState)) { openTypingChallenge('settings'); return; }
    const speed = parseFloat(btn.dataset.speed) || 1;
    updateSetting('defaultPlaybackSpeed', speed);
    renderSettingsView(cachedState);
  });

  bindToggle(dashSpCleanUi, 'spCleanUi');
  bindToggle(dashSpReposition, 'spRepositionHeader');
  bindToggle(dashSpZenMode, 'spZenMode');
  bindToggle(dashSpHidePromos, 'spHidePromos');
  bindToggle(dashSpHidePodcasts, 'spHidePodcasts');

  dashThemeChips?.addEventListener('click', (e) => {
    const btn = e.target.closest('.dash-theme-chip');
    if (!btn) return;
    const theme = btn.dataset.theme || 'spotify-dark';
    document.documentElement.setAttribute('data-theme', theme);
    updateSetting('spTheme', theme);
    renderSettingsView(cachedState);
  });

  dashOpenSpotifyBtn?.addEventListener('click', () => {
    chrome.tabs.query({ url: '*://open.spotify.com/*' }, (tabs) => {
      if (chrome.runtime?.lastError) return;
      if (tabs && tabs.length > 0) {
        chrome.tabs.update(tabs[0].id, { active: true });
        if (tabs[0].windowId) chrome.windows?.update(tabs[0].windowId, { focused: true });
      } else {
        chrome.tabs.create({ url: 'https://open.spotify.com/' });
      }
    });
  });

  dashTimerChips?.addEventListener('click', (e) => {
    const chip = e.target.closest('.dash-chip');
    if (chip && dashTimerInput) dashTimerInput.value = chip.dataset.min;
  });

  dashStartTimerBtn?.addEventListener('click', () => {
    const raw = parseInt(dashTimerInput?.value, 10);
    const mins = Math.max(1, Math.min(480, Number.isFinite(raw) ? raw : 15));
    chrome.runtime.sendMessage({ action: 'START_TIMER', minutes: mins }, () => {
      void chrome.runtime?.lastError;
      showToast(`Timer started (${mins}m)`);
    });
  });

  dashStopTimerBtn?.addEventListener('click', () => {
    if (isStrictlyLocked(cachedState)) {
      openTypingChallenge('timer');
    } else {
      chrome.runtime.sendMessage({ action: 'STOP_TIMER' }, () => {
        void chrome.runtime?.lastError;
        showToast('Timer stopped');
      });
    }
  });

  dashPomPresets?.addEventListener('click', (e) => {
    const chip = e.target.closest('.dash-chip');
    if (!chip) return;
    dashPomPresets.querySelectorAll('.dash-chip').forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
    if (dashPomStudyInput) dashPomStudyInput.value = chip.dataset.study;
    if (dashPomBreakInput) dashPomBreakInput.value = chip.dataset.break;
    if (!cachedState.yt_focus_pomodoro?.active && dashPomDisplay) {
      dashPomDisplay.textContent = `${chip.dataset.study}:00`;
    }
  });

  dashStartPomBtn?.addEventListener('click', () => {
    const rawS = parseInt(dashPomStudyInput?.value, 10);
    const rawB = parseInt(dashPomBreakInput?.value, 10);
    const studyMinutes = Math.max(5, Math.min(180, Number.isFinite(rawS) ? rawS : 25));
    const breakMinutes = Math.max(1, Math.min(60, Number.isFinite(rawB) ? rawB : 5));
    chrome.runtime.sendMessage({ action: 'START_POMODORO', studyMinutes, breakMinutes }, () => {
      void chrome.runtime?.lastError;
      showToast(`Pomodoro started (${studyMinutes}/${breakMinutes}m)`);
    });
  });

  dashStopPomBtn?.addEventListener('click', () => {
    if (isStrictlyLocked(cachedState)) {
      openTypingChallenge('pomodoro');
    } else {
      chrome.runtime.sendMessage({ action: 'STOP_POMODORO' }, () => {
        void chrome.runtime?.lastError;
        showToast('Pomodoro stopped');
      });
    }
  });

  // Strict Mode typing challenge modal
  function showTypingMsg(msg, type) {
    if (!dashTypingMsg) return;
    dashTypingMsg.textContent = msg;
    dashTypingMsg.className = `dash-typing-msg msg-${type}`;
  }

  function openTypingChallenge(target) {
    currentChallengeTarget = target;
    currentChallengePara = TYPING_PARAGRAPHS[Math.floor(Math.random() * TYPING_PARAGRAPHS.length)];
    if (dashTypingTarget) dashTypingTarget.textContent = currentChallengePara;
    if (dashTypingInput) dashTypingInput.value = '';
    if (dashTypingFill) dashTypingFill.style.width = '0%';
    if (dashTypingUnlock) dashTypingUnlock.disabled = true;
    showTypingMsg('Type the paragraph above accurately', 'neutral');
    dashTypingOverlay?.classList.add('show');
    setTimeout(() => dashTypingInput?.focus(), 80);
  }

  function closeTypingChallenge() {
    dashTypingOverlay?.classList.remove('show');
    if (dashTypingInput) dashTypingInput.value = '';
  }

  dashTypingCancel?.addEventListener('click', closeTypingChallenge);
  if (dashTypingInput) {
    ['paste', 'copy', 'cut', 'contextmenu', 'drop'].forEach((evt) => {
      dashTypingInput.addEventListener(evt, (e) => {
        e.preventDefault();
        showTypingMsg('❌ Copy-paste is disabled!', 'error');
      });
    });
    dashTypingInput.addEventListener('input', () => {
      const typed = dashTypingInput.value;
      const pct = Math.min(100, Math.round((typed.length / currentChallengePara.length) * 100));
      if (dashTypingFill) dashTypingFill.style.width = `${pct}%`;
      if (typed === currentChallengePara) {
        if (dashTypingUnlock) dashTypingUnlock.disabled = false;
        if (dashTypingFill) dashTypingFill.style.background = '#00e676';
        showTypingMsg('✅ Perfect match! Click Unlock.', 'success');
      } else if (currentChallengePara.startsWith(typed)) {
        if (dashTypingUnlock) dashTypingUnlock.disabled = true;
        if (dashTypingFill) dashTypingFill.style.background = 'linear-gradient(90deg, #00e676, #ffeb3b)';
        showTypingMsg(`${typed.length} / ${currentChallengePara.length} characters`, 'neutral');
      } else {
        if (dashTypingUnlock) dashTypingUnlock.disabled = true;
        if (dashTypingFill) dashTypingFill.style.background = '#ff4444';
        showTypingMsg('❌ Typo detected!', 'error');
      }
    });
  }

  dashTypingUnlock?.addEventListener('click', () => {
    if (dashTypingInput && dashTypingInput.value === currentChallengePara) {
      chrome.runtime.sendMessage({ action: 'TYPING_CHALLENGE_PASSED', target: currentChallengeTarget }, () => {
        void chrome.runtime?.lastError;
        closeTypingChallenge();
        showToast('Unlocked');
      });
    }
  });

  function buildDayCardHTML(d, item, isToday) {
    const watchSec = item.watchTimeSeconds || 0;
    const openSec = Math.max(item.totalOpenTimeSeconds || 0, watchSec);
    const vidCount = item.videosWatched || 0;

    const channelsObj = item.channels || {};
    let channelsList = Object.entries(channelsObj).map(([name, ch]) => ({
      name,
      watchSeconds: ch.watchSeconds || 0,
      videosCount: ch.videosCount || (ch.videoIds?.length || 0),
      videos: ch.videos || {},
      isLegacyFallback: false
    })).filter(ch => ch.watchSeconds > 0 || ch.videosCount > 0).sort((a, b) => b.watchSeconds - a.watchSeconds);

    if (channelsList.length === 0 && (watchSec > 0 || vidCount > 0)) {
      channelsList = [{
        name: `YouTube Channel (${vidCount} ${vidCount === 1 ? 'Video' : 'Videos'})`,
        watchSeconds: watchSec,
        videosCount: vidCount,
        videos: {},
        isLegacyFallback: true
      }];
    }

    const maxChannelSec = channelsList.length > 0 ? (channelsList[0].watchSeconds || 1) : 1;

    let sessionsList = Array.isArray(item.sessions) ? [...item.sessions] : [];
    if (sessionsList.length === 0 && (watchSec > 0 || openSec > 0)) {
      sessionsList = [{
        openedAt: 'Recorded Session',
        closedAt: isToday ? null : 'Completed',
        durationSeconds: openSec,
        active: false
      }];
    }
    const hasActiveSession = sessionsList.some(s => s.active);

    return `
      <div class="day-card">
        <div class="day-header">
          <div class="day-title-group">
            <span class="day-title ${isToday ? 'is-today' : ''}">${formatDateFriendly(d)}</span>
            ${hasActiveSession ? '<span class="active-pulse-badge">Active Session</span>' : ''}
          </div>
          <div class="day-summary-badges">
            <div class="summary-pill time" title="Video Watch Time">
              <span>⏱️ Play Time:</span>
              <span>${formatTime(watchSec)}</span>
            </div>
            <div class="summary-pill open" title="Total YouTube Open Time">
              <span>🌐 Open Time:</span>
              <span>${formatTime(openSec)}</span>
            </div>
            <div class="summary-pill count" title="Unique Videos Watched">
              <span>🎬</span>
              <span>${vidCount} ${vidCount === 1 ? 'video' : 'videos'}</span>
            </div>
          </div>
        </div>

        <div class="day-details-grid">
          <div class="sub-panel">
            <div class="sub-panel-title">
              <span>📺 Channel Ka Naam</span>
              <span style="color:#00e676;">⏱️ Kitna Time Video Play Hua</span>
            </div>
            ${channelsList.length === 0
              ? '<div class="empty-state">Abhi koi video play nahi hua hai. YouTube par video chalate hi Channel ka naam aur Play Time yahan dikhega.</div>'
              : `<div class="channel-list">
                  ${channelsList.map((ch, idx) => {
                    const pct = Math.min(100, Math.round((ch.watchSeconds / maxChannelSec) * 100));
                    const vidEntries = Object.values(ch.videos || {}).filter(v => (v.watchSeconds || 0) > 0);
                    return `
                      <div class="channel-item">
                        <div class="channel-row">
                          <div class="channel-name-wrap">
                            <span class="channel-rank">#${idx + 1}</span>
                            <span title="${escapeHtml(ch.name)}">📺 ${escapeHtml(ch.name)}</span>
                          </div>
                          <div class="channel-playtime-badge">
                            — &nbsp; ⏱️ ${formatTime(ch.watchSeconds)} Play Hua (${ch.videosCount || 1} ${ch.videosCount === 1 ? 'vid' : 'vids'})
                          </div>
                        </div>
                        ${vidEntries.length > 0 ? `
                          <div class="channel-vids-sublist">
                            ${vidEntries.map(v => `
                              <div class="channel-vid-row">
                                <span title="${escapeHtml(v.title)}">▶️ ${escapeHtml(v.title)}</span>
                                <strong>— ⏱️ ${formatTime(v.watchSeconds)}</strong>
                              </div>
                            `).join('')}
                          </div>
                        ` : ''}
                        <div class="channel-bar-bg">
                          <div class="channel-bar-progress" style="width: ${pct}%;"></div>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>`
            }
          </div>

          <div class="sub-panel">
            <div class="sub-panel-title">
              <span>⏳ Session Timeline (Open &amp; Close Log)</span>
            </div>
            ${sessionsList.length === 0
              ? '<div class="empty-state">No sessions logged for this day.</div>'
              : `<div class="session-table-wrap">
                  <table class="session-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Opened</th>
                        <th>Closed</th>
                        <th>Duration</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${sessionsList.map((s, idx) => {
                        const isActive = s.active;
                        const closedDisplay = isActive
                          ? '<span class="session-active-cell">🟢 Active Now</span>'
                          : (s.closedAt || '--');
                        return `
                          <tr>
                            <td>${idx + 1}</td>
                            <td>${s.openedAt || '--'}</td>
                            <td>${closedDisplay}</td>
                            <td><span class="session-dur-badge">${formatTime(s.durationSeconds || 0)}</span></td>
                          </tr>
                        `;
                      }).join('')}
                    </tbody>
                  </table>
                </div>`
            }
          </div>
        </div>
      </div>
    `;
  }

  function loadAndRenderHistory() {
    if (typeof chrome === 'undefined' || !chrome.storage?.local) return;
    chrome.storage.local.get(
      ['yt_focus_history', 'yt_focus_stats', 'yt_focus_settings', 'yt_focus_timer', 'yt_focus_pomodoro'],
      (data) => {
        if (chrome.runtime?.lastError || !data) return;
        cachedState = data;
        renderSettingsView(cachedState);

        const history = (data.yt_focus_history && typeof data.yt_focus_history === 'object') ? { ...data.yt_focus_history } : {};
        const stats = (data.yt_focus_stats && typeof data.yt_focus_stats === 'object') ? data.yt_focus_stats : {};
        const today = getTodayDateString();
        const playedIds = Array.isArray(stats.playedVideoIds) ? stats.playedVideoIds : [];

        history[today] = {
          watchTimeSeconds: Math.max(history[today]?.watchTimeSeconds || 0, stats.todayDate === today ? (stats.watchTimeSeconds || 0) : 0),
          totalOpenTimeSeconds: Math.max(history[today]?.totalOpenTimeSeconds || 0, stats.todayDate === today ? (stats.totalOpenTimeSeconds || 0) : 0),
          videosWatched: Math.max(history[today]?.videosWatched || 0, stats.todayDate === today ? playedIds.length : 0),
          channels: mergeChannels(history[today]?.channels || {}, stats.todayDate === today ? (stats.channels || {}) : {}),
          sessions: Array.isArray(history[today]?.sessions) ? history[today].sessions : []
        };

        const dateKeys = Object.keys(history).sort().reverse();
        const pastDateKeys = dateKeys.filter(d => d !== today);

        let totalAllWatch = 0;
        let totalAllOpen = 0;
        let totalAllVideos = 0;

        for (const d of dateKeys) {
          const wSec = history[d].watchTimeSeconds || 0;
          const oSec = Math.max(history[d].totalOpenTimeSeconds || 0, wSec);
          totalAllWatch += wSec;
          totalAllOpen += oSec;
          totalAllVideos += history[d].videosWatched || 0;
        }

        if (kpiTotalWatchTime) kpiTotalWatchTime.textContent = formatTime(totalAllWatch);
        if (kpiTotalOpenTime) kpiTotalOpenTime.textContent = formatTime(totalAllOpen);
        if (kpiTotalVideos) kpiTotalVideos.textContent = String(totalAllVideos);
        if (kpiDaysTracked) kpiDaysTracked.textContent = String(dateKeys.length);
        if (pastDaysCountBadge) pastDaysCountBadge.textContent = `${pastDateKeys.length} ${pastDateKeys.length === 1 ? 'Day' : 'Days'}`;

        if (todayContainer) {
          let todayHtml = buildDayCardHTML(today, history[today], true);
          if (pastDateKeys.length > 0) {
            todayHtml += `
              <button class="open-past-banner-btn" id="btnJumpToPastDays">
                <span>📅 Pichle Din Ka Watch History Dekhne Ke Liye Yahan Click Karein (${pastDateKeys.length} Previous ${pastDateKeys.length === 1 ? 'Day' : 'Days'})</span>
                <span style="color:#ffb74d;">Click to Open ➔</span>
              </button>
            `;
          }
          todayContainer.innerHTML = todayHtml;
          document.getElementById('btnJumpToPastDays')?.addEventListener('click', () => switchDashboardView('past'));
        }

        if (pastDateSelectorList && selectedPastDayReport) {
          if (pastDateKeys.length === 0) {
            pastDateSelectorList.innerHTML = '';
            selectedPastDayReport.innerHTML = `
              <div class="empty-state" style="padding: 45px 20px; background: var(--surface); border-radius: 14px; border: 1px solid var(--border);">
                <p style="font-size: 14px; margin-bottom: 6px;">Abhi pichle kisi din ka watch history record nahi hai.</p>
                <p style="font-size: 12px; color: #666;">Aaj ka record kal se automatically is section mein dikhega!</p>
              </div>
            `;
          } else {
            pastDateSelectorList.innerHTML = pastDateKeys.map(d => {
              const pItem = history[d] || {};
              const wSec = pItem.watchTimeSeconds || 0;
              const vCnt = pItem.videosWatched || 0;
              const isSel = d === selectedPastDate;
              return `
                <button class="past-date-card-btn ${isSel ? 'selected' : ''}" data-date="${d}">
                  <div class="pdc-top">
                    <span>🗓️ ${formatDateFriendly(d)}</span>
                    <span class="pdc-click-tag">${isSel ? '▼ Report Khula Hai (Click to Close)' : '👉 Click Karein Report Dekhne Ke Liye'}</span>
                  </div>
                  <div class="pdc-metrics">
                    <span class="t">⏱️ Play Time: ${formatTime(wSec)}</span>
                    <span class="v">🎬 ${vCnt} ${vCnt === 1 ? 'Video' : 'Videos'}</span>
                  </div>
                </button>
              `;
            }).join('');

            pastDateSelectorList.querySelectorAll('.past-date-card-btn').forEach(btn => {
              btn.addEventListener('click', () => {
                const clickedDate = btn.getAttribute('data-date');
                selectedPastDate = (selectedPastDate === clickedDate) ? null : clickedDate;
                loadAndRenderHistory();
              });
            });

            if (selectedPastDate && history[selectedPastDate]) {
              selectedPastDayReport.innerHTML = buildDayCardHTML(selectedPastDate, history[selectedPastDate], false);
            } else {
              selectedPastDayReport.innerHTML = `
                <div class="empty-state" style="padding: 28px 20px; background: var(--surface); border-radius: 14px; border: 1px dashed rgba(255, 183, 77, 0.35); color: #ffb74d;">
                  👆 Upar diye gaye kisi bhi pichle din (Date) par click karein us din ka Watch History aur Channel Play Time kholne ke liye.
                </div>
              `;
            }
          }
        }
      }
    );
  }

  function tickLocalCountdowns() {
    if (currentView !== 'settings') return;
    const t = cachedState.yt_focus_timer;
    if (t && t.running && !t.paused && !t.blocked && dashTimerDisplay) {
      dashTimerDisplay.textContent = formatCountdown(getTimerRemaining(t));
    }
    const p = cachedState.yt_focus_pomodoro;
    if (p && p.active && dashPomDisplay) {
      dashPomDisplay.textContent = formatCountdown(getPomodoroRemaining(p));
    }
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.yt_focus_settings) cachedState.yt_focus_settings = changes.yt_focus_settings.newValue;
    if (changes.yt_focus_timer) cachedState.yt_focus_timer = changes.yt_focus_timer.newValue;
    if (changes.yt_focus_pomodoro) cachedState.yt_focus_pomodoro = changes.yt_focus_pomodoro.newValue;
    if (changes.yt_focus_settings || changes.yt_focus_timer || changes.yt_focus_pomodoro) {
      renderSettingsView(cachedState);
    }
    if ((changes.yt_focus_history || changes.yt_focus_stats) && currentView !== 'settings') {
      loadAndRenderHistory();
    }
  });

  btnRefresh?.addEventListener('click', loadAndRenderHistory);

  switchDashboardView(currentView);
  if (currentView === 'settings') loadAndRenderHistory();
  setInterval(tickLocalCountdowns, 1000);
});
