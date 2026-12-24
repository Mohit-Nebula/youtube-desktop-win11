/**
 * YouTube Focus & Tracker - Popup Script (v3.3.0)
 * - Displays Today's Channel Name + Video Play Time live in Today tab
 * - Separates Past Days Watch History into clickable date cards (closed by default, opens when clicked)
 * - Includes Pure Video Mode (Animated) toggle
 */

document.addEventListener('DOMContentLoaded', () => {
  const TYPING_PARAGRAPHS = [
    "Discipline is the bridge between goals and accomplishment. Every moment you choose to study instead of scroll, you are investing in your future self. Great minds are built not by talent alone but by consistent daily effort and the courage to resist immediate gratification when greater rewards await ahead.",
    "Your future self is watching the choices you make today. Every hour spent learning instead of wasting time is a gift to the person you will become. Champions are not born with extraordinary talent; they are built through extraordinary dedication and relentless daily practice without excuses or shortcuts whatsoever.",
    "The difference between ordinary and extraordinary is practice. When everyone else is resting, the great ones are studying. When everyone else gives up, the resilient ones push harder. You have the potential to achieve anything you desire if you are willing to work for it every single day.",
    "Success in any field demands sacrifice. Giving up short-term entertainment for long-term achievement is the only path forward. Every question you solve today, every concept you master this week, compounds into mastery over months. Trust the process, embrace difficulty, and become who you are truly meant to be.",
    "Focus is the most powerful tool you possess. In a world of endless distractions, the ability to concentrate deeply on what matters most is your greatest competitive advantage. Guard your attention fiercely. Every moment of deep work counts. Your dreams are worth more than any video you will watch.",
  ];

  const tabBtnToday = document.getElementById('tabBtnToday');
  const tabBtnSpotify = document.getElementById('tabBtnSpotify');
  const tabBtnPomodoro = document.getElementById('tabBtnPomodoro');
  const tabBtnHistory = document.getElementById('tabBtnHistory');
  const tabContentToday = document.getElementById('tabContentToday');
  const tabContentSpotify = document.getElementById('tabContentSpotify');
  const tabContentPomodoro = document.getElementById('tabContentPomodoro');
  const tabContentHistory = document.getElementById('tabContentHistory');

  const headerThemeBtn = document.getElementById('headerThemeBtn');
  const headerHistoryBtn = document.getElementById('headerHistoryBtn');

  const openSpotifyTabBtn = document.getElementById('openSpotifyTabBtn');
  const popupThemeChips = document.getElementById('popupThemeChips');
  const popupSpCleanUi = document.getElementById('popupSpCleanUi');
  const popupSpReposition = document.getElementById('popupSpReposition');
  const popupSpZenMode = document.getElementById('popupSpZenMode');
  const popupSpHidePromos = document.getElementById('popupSpHidePromos');
  const popupSpHidePodcasts = document.getElementById('popupSpHidePodcasts');
  const headerLockBadge = document.getElementById('headerLockBadge');
  const controlsLockIndicator = document.getElementById('controlsLockIndicator');
  const controlsSettingsList = document.getElementById('controlsSettingsList');

  const todayWatchTime = document.getElementById('todayWatchTime');
  const todayOpenTime = document.getElementById('todayOpenTime');
  const todayVideoCount = document.getElementById('todayVideoCount');
  const popupTodayChannelsList = document.getElementById('popupTodayChannelsList');
  const popupTodayOpenHistoryBtn = document.getElementById('popupTodayOpenHistoryBtn');

  const timerBadge = document.getElementById('timerBadge');
  const timerRemainingDisplay = document.getElementById('timerRemainingDisplay');
  const timerInputGroup = document.getElementById('timerInputGroup');
  const popupTimerInput = document.getElementById('popupTimerInput');
  const popupStartTimerBtn = document.getElementById('popupStartTimerBtn');
  const popupStopTimerBtn = document.getElementById('popupStopTimerBtn');
  const popupTimerChips = document.getElementById('popupTimerChips');

  const popupPureVideoMode = document.getElementById('popupPureVideoMode');
  const popupSessionPrompt = document.getElementById('popupSessionPrompt');
  const popupBlockShorts = document.getElementById('popupBlockShorts');
  const popupBlockScroll = document.getElementById('popupBlockScroll');
  const popupBlurThumbnails = document.getElementById('popupBlurThumbnails');
  const popupBlurIntensity = document.getElementById('popupBlurIntensity');
  const popupBlurVal = document.getElementById('popupBlurVal');
  const popupBlurGrayscale = document.getElementById('popupBlurGrayscale');
  const popupBlurGrayVal = document.getElementById('popupBlurGrayVal');
  const popupBlurHome = document.getElementById('popupBlurHome');
  const popupBlurSidebar = document.getElementById('popupBlurSidebar');
  const popupBlurEnd = document.getElementById('popupBlurEnd');
  const popupBlurAvatars = document.getElementById('popupBlurAvatars');
  const popupBlurSpotify = document.getElementById('popupBlurSpotify');
  const popupBlurHover = document.getElementById('popupBlurHover');
  const popupBlurUi = document.getElementById('popupBlurUi');
  const popupHideRecommended = document.getElementById('popupHideRecommended');
  const popupHideComments = document.getElementById('popupHideComments');
  const popupHideHomeFeed = document.getElementById('popupHideHomeFeed');
  const popupHideEndScreens = document.getElementById('popupHideEndScreens');
  const popupAutoPause = document.getElementById('popupAutoPause');
  const popupAutoPip = document.getElementById('popupAutoPip');
  const popupPipWidth = document.getElementById('popupPipWidth');
  const popupPipVal = document.getElementById('popupPipVal');
  const popupAnimScale = document.getElementById('popupAnimScale');
  const popupAnimVal = document.getElementById('popupAnimVal');
  const popupStrictMode = document.getElementById('popupStrictMode');

  const pomCard = document.getElementById('pomCard');
  const pomBadge = document.getElementById('pomBadge');
  const pomCycleBadge = document.getElementById('pomCycleBadge');
  const pomCountdownDisplay = document.getElementById('pomCountdownDisplay');
  const pomPhaseDesc = document.getElementById('pomPhaseDesc');
  const popupStartPomodoroBtn = document.getElementById('popupStartPomodoroBtn');
  const popupStopPomodoroBtn = document.getElementById('popupStopPomodoroBtn');
  const pomStudyInput = document.getElementById('pomStudyInput');
  const pomBreakInput = document.getElementById('pomBreakInput');
  const pomPresets = document.querySelector('.pom-presets');

  const historyListContainer = document.getElementById('historyListContainer');
  const popupOpenFullHistoryBtn = document.getElementById('popupOpenFullHistoryBtn');
  const popupOpenFullHistoryBtnBottom = document.getElementById('popupOpenFullHistoryBtnBottom');

  const popupTypingOverlay = document.getElementById('popupTypingOverlay');
  const popupTypingTarget = document.getElementById('popupTypingTarget');
  const popupTypingFill = document.getElementById('popupTypingFill');
  const popupTypingInput = document.getElementById('popupTypingInput');
  const popupTypingMsg = document.getElementById('popupTypingMsg');
  const popupTypingCancel = document.getElementById('popupTypingCancel');
  const popupTypingUnlock = document.getElementById('popupTypingUnlock');

  let currentChallengeTarget = 'all';
  let currentChallengePara = '';
  let cachedPopupData = {};
  let lastChannelsSig = '';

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

  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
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
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  function formatDateFriendly(dateStr) {
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
      }
    } catch (_) {}
    return dateStr;
  }

  function isStrictlyLocked(data) {
    const strict = !!data.yt_focus_settings?.strictMode;
    const timerRunning = !!data.yt_focus_timer?.running && !data.yt_focus_timer?.paused;
    const timerBlocked = !!data.yt_focus_timer?.blocked;
    const pomodoroStudy = !!data.yt_focus_pomodoro?.active && data.yt_focus_pomodoro?.phase === 'study';
    return strict && (timerRunning || timerBlocked || pomodoroStudy);
  }

  function openDedicatedHistoryWindow(view = 'today') {
    const baseHistoryUrl = chrome.runtime.getURL('history.html');
    const hashMap = { past: '#past-days', settings: '#settings' };
    const targetHash = hashMap[view] || '';
    const historyUrl = baseHistoryUrl + targetHash;

    if (chrome.tabs && chrome.tabs.query && chrome.tabs.create) {
      chrome.tabs.query({}, (allTabs) => {
        if (chrome.runtime?.lastError || !Array.isArray(allTabs)) {
          chrome.tabs.create({ url: historyUrl, active: true });
          return;
        }
        const existing = allTabs.find((t) => t.url && t.url.startsWith(baseHistoryUrl));
        if (existing) {
          const updateProps = { active: true };
          if (targetHash && existing.url !== historyUrl) updateProps.url = historyUrl;
          else if (!targetHash && existing.url && existing.url.includes('#')) updateProps.url = baseHistoryUrl;
          chrome.tabs.update(existing.id, updateProps, () => {
            void chrome.runtime?.lastError;
            if (chrome.windows && existing.windowId != null) {
              chrome.windows.update(existing.windowId, { focused: true }, () => { void chrome.runtime?.lastError; });
            }
          });
        } else {
          chrome.tabs.query({ active: true, currentWindow: true }, (activeTabs) => {
            const activeTab = !chrome.runtime?.lastError && Array.isArray(activeTabs) ? activeTabs[0] : null;
            const createOpts = { url: historyUrl, active: true };
            if (activeTab && activeTab.windowId != null) {
              createOpts.windowId = activeTab.windowId;
              if (typeof activeTab.index === 'number') createOpts.index = activeTab.index + 1;
            }
            chrome.tabs.create(createOpts, () => {
              if (chrome.runtime?.lastError) chrome.tabs.create({ url: historyUrl, active: true });
            });
          });
        }
      });
      return;
    }
    chrome.runtime.sendMessage({ action: 'OPEN_HISTORY_WINDOW', view }, () => { void chrome.runtime?.lastError; });
  }

  if (headerHistoryBtn) headerHistoryBtn.addEventListener('click', () => openDedicatedHistoryWindow('today'));
  if (popupOpenFullHistoryBtn) popupOpenFullHistoryBtn.addEventListener('click', () => openDedicatedHistoryWindow('past'));
  if (popupOpenFullHistoryBtnBottom) popupOpenFullHistoryBtnBottom.addEventListener('click', () => openDedicatedHistoryWindow('past'));
  if (popupTodayOpenHistoryBtn) popupTodayOpenHistoryBtn.addEventListener('click', () => switchTab('history'));

  function switchTab(target) {
    tabBtnToday.classList.toggle('active', target === 'today');
    if (tabBtnSpotify) tabBtnSpotify.classList.toggle('active', target === 'spotify');
    tabBtnPomodoro.classList.toggle('active', target === 'pomodoro');
    tabBtnHistory.classList.toggle('active', target === 'history');

    tabContentToday.classList.toggle('active', target === 'today');
    if (tabContentSpotify) tabContentSpotify.classList.toggle('active', target === 'spotify');
    tabContentPomodoro.classList.toggle('active', target === 'pomodoro');
    tabContentHistory.classList.toggle('active', target === 'history');

    if (target === 'history') renderPastHistory();
  }

  tabBtnToday.addEventListener('click', () => switchTab('today'));
  if (tabBtnSpotify) tabBtnSpotify.addEventListener('click', () => switchTab('spotify'));
  tabBtnPomodoro.addEventListener('click', () => switchTab('pomodoro'));
  tabBtnHistory.addEventListener('click', () => switchTab('history'));

  function showInPopupChallenge(target) {
    currentChallengeTarget = target;
    currentChallengePara = TYPING_PARAGRAPHS[Math.floor(Math.random() * TYPING_PARAGRAPHS.length)];

    if (popupTypingTarget) popupTypingTarget.textContent = currentChallengePara;
    if (popupTypingInput) {
      popupTypingInput.value = '';
      popupTypingInput.className = 'popup-typing-textarea';
    }
    if (popupTypingFill) popupTypingFill.style.width = '0%';
    if (popupTypingUnlock) popupTypingUnlock.disabled = true;
    showChallengeMsg('Type above paragraph with 100% accuracy', 'neutral');

    if (popupTypingOverlay) popupTypingOverlay.classList.add('show');
    setTimeout(() => popupTypingInput?.focus(), 100);
  }

  function closeInPopupChallenge() {
    if (popupTypingOverlay) popupTypingOverlay.classList.remove('show');
    if (popupTypingInput) popupTypingInput.value = '';
  }

  function showChallengeMsg(msg, type) {
    if (!popupTypingMsg) return;
    popupTypingMsg.textContent = msg;
    popupTypingMsg.className = `popup-typing-msg msg-${type}`;
  }

  if (popupTypingCancel) popupTypingCancel.addEventListener('click', closeInPopupChallenge);

  if (popupTypingInput) {
    ['paste', 'copy', 'cut', 'contextmenu', 'drop'].forEach((evt) => {
      popupTypingInput.addEventListener(evt, (e) => {
        e.preventDefault();
        showChallengeMsg('❌ Copy-paste is disabled!', 'error');
      });
    });

    popupTypingInput.addEventListener('input', () => {
      const typed = popupTypingInput.value;
      const target = currentChallengePara;
      const pct = Math.min(100, Math.round((typed.length / target.length) * 100));

      if (popupTypingFill) popupTypingFill.style.width = `${pct}%`;

      if (typed === target) {
        if (popupTypingUnlock) popupTypingUnlock.disabled = false;
        showChallengeMsg('✅ Match! Click Unlock to continue.', 'success');
        if (popupTypingFill) popupTypingFill.style.background = '#00e676';
      } else if (target.startsWith(typed)) {
        if (popupTypingUnlock) popupTypingUnlock.disabled = true;
        showChallengeMsg(`${typed.length} / ${target.length} characters`, 'neutral');
        if (popupTypingFill) popupTypingFill.style.background = 'linear-gradient(90deg, #00e676, #ffeb3b)';
      } else {
        if (popupTypingUnlock) popupTypingUnlock.disabled = true;
        showChallengeMsg('❌ Typo detected!', 'error');
        if (popupTypingFill) popupTypingFill.style.background = '#ff4444';
      }
    });
  }

  if (popupTypingUnlock) {
    popupTypingUnlock.addEventListener('click', () => {
      if (popupTypingInput && popupTypingInput.value === currentChallengePara) {
        chrome.runtime.sendMessage({ action: 'TYPING_CHALLENGE_PASSED', target: currentChallengeTarget }, () => {
          void chrome.runtime?.lastError;
          closeInPopupChallenge();
          refreshData();
        });
      }
    });
  }

  function renderTodayView(data) {
    const today = getTodayDateString();
    const stats = (data.yt_focus_stats && data.yt_focus_stats.todayDate === today)
      ? data.yt_focus_stats
      : { watchTimeSeconds: 0, totalOpenTimeSeconds: 0, playedVideoIds: [], channels: {} };

    todayWatchTime.textContent = formatTime(stats.watchTimeSeconds || 0);
    todayOpenTime.textContent = formatTime(stats.totalOpenTimeSeconds || 0);

    const count = (stats.playedVideoIds && Array.isArray(stats.playedVideoIds)) ? stats.playedVideoIds.length : 0;
    todayVideoCount.textContent = String(count);

    // Render Today's Channel Name + Play Time
    if (popupTodayChannelsList) {
      const chEntries = Object.entries(stats.channels || {})
        .filter(([, ch]) => (ch.watchSeconds || 0) > 0)
        .sort((a, b) => (b[1].watchSeconds || 0) - (a[1].watchSeconds || 0));

      const sig = chEntries.map(([n, c]) => `${n}:${Math.floor(c.watchSeconds || 0)}`).join('|');
      if (sig !== lastChannelsSig) {
        lastChannelsSig = sig;
        if (chEntries.length === 0) {
          popupTodayChannelsList.innerHTML = `<div class="empty-ch-note">Koi video play karein — Channel Name &amp; Play Time yahan dikhega</div>`;
        } else {
          popupTodayChannelsList.innerHTML = chEntries.map(([name, ch]) => {
            const safeName = escapeHtml(name);
            return `
            <div class="popup-ch-row">
              <span class="popup-ch-name" title="${safeName}">📺 ${safeName}</span>
              <span class="popup-ch-time">⏱️ ${formatTime(ch.watchSeconds || 0)}</span>
            </div>
          `;
          }).join('');
        }
      }
    }

    const settings = data.yt_focus_settings || {};
    const curTheme = settings.spTheme || 'spotify-dark';
    document.documentElement.setAttribute('data-theme', curTheme);
    const animSc = Number.isFinite(Number(settings.animationScale)) ? Math.max(0, Math.min(2.5, Number(settings.animationScale))) : 1;
    document.documentElement.style.setProperty('--ytf-anim-scale', String(animSc));
    if (popupAnimScale) popupAnimScale.value = String(animSc);
    if (popupAnimVal) popupAnimVal.textContent = animSc === 0 ? 'Off' : `${animSc}x`;
    if (popupThemeChips) {
      popupThemeChips.querySelectorAll('.popup-theme-chip').forEach((c) => {
        c.classList.toggle('active', c.dataset.theme === curTheme);
      });
    }
    if (popupPureVideoMode) popupPureVideoMode.checked = settings.onlyVideoOnPlay !== false;
    if (popupSessionPrompt) popupSessionPrompt.checked = settings.showSessionPrompt !== false;
    popupBlockShorts.checked = settings.blockShorts !== false;
    popupBlockScroll.checked = settings.blockInfiniteScroll !== false;
    popupBlurThumbnails.checked = !!settings.blurThumbnails;
    const blurPx = Number.isFinite(Number(settings.blurIntensity)) ? Math.round(Number(settings.blurIntensity)) : 14;
    if (popupBlurIntensity) popupBlurIntensity.value = String(blurPx);
    if (popupBlurVal) popupBlurVal.textContent = `${blurPx}px`;
    const grayPct = Number.isFinite(Number(settings.blurGrayscale)) ? Math.round(Number(settings.blurGrayscale)) : 70;
    if (popupBlurGrayscale) popupBlurGrayscale.value = String(grayPct);
    if (popupBlurGrayVal) popupBlurGrayVal.textContent = `${grayPct}%`;
    if (popupBlurHome) popupBlurHome.checked = settings.blurHomeThumbnails !== false;
    if (popupBlurSidebar) popupBlurSidebar.checked = settings.blurSidebarThumbnails !== false;
    if (popupBlurEnd) popupBlurEnd.checked = settings.blurEndScreens !== false;
    if (popupBlurAvatars) popupBlurAvatars.checked = !!settings.blurAvatars;
    if (popupBlurSpotify) popupBlurSpotify.checked = !!settings.blurSpotifyCovers;
    if (popupBlurHover) popupBlurHover.checked = !!settings.blurHoverReveal;
    if (popupBlurUi) popupBlurUi.checked = !!settings.blurUiOverlays;
    popupHideRecommended.checked = !!settings.hideRecommended;
    popupHideComments.checked = !!settings.hideComments;
    if (popupHideHomeFeed) popupHideHomeFeed.checked = !!settings.hideHomeFeed;
    if (popupHideEndScreens) popupHideEndScreens.checked = settings.hideEndScreens !== false;
    if (popupAutoPause) popupAutoPause.checked = !!settings.autoPauseOnTabSwitch;
    if (popupAutoPip) popupAutoPip.checked = !!settings.autoPipOnTabSwitch;
    const pipW = Number.isFinite(Number(settings.pipWidth)) ? Math.max(240, Math.min(960, Math.round(Number(settings.pipWidth)))) : 480;
    const pipH = Number.isFinite(Number(settings.pipHeight)) ? Math.max(135, Math.min(540, Math.round(Number(settings.pipHeight)))) : Math.round(pipW * 9 / 16);
    if (popupPipWidth) popupPipWidth.value = String(pipW);
    if (popupPipVal) popupPipVal.textContent = `${pipW}×${pipH}`;
    popupStrictMode.checked = !!settings.strictMode;

    if (popupSpCleanUi) popupSpCleanUi.checked = settings.spCleanUi !== false;
    if (popupSpReposition) popupSpReposition.checked = settings.spRepositionHeader !== false;
    if (popupSpZenMode) popupSpZenMode.checked = !!settings.spZenMode;
    if (popupSpHidePromos) popupSpHidePromos.checked = settings.spHidePromos !== false;
    if (popupSpHidePodcasts) popupSpHidePodcasts.checked = !!settings.spHidePodcasts;

    const locked = isStrictlyLocked(data);
    if (headerLockBadge) headerLockBadge.style.display = locked ? 'inline-block' : 'none';
    if (controlsLockIndicator) controlsLockIndicator.style.display = locked ? 'inline' : 'none';
    if (controlsSettingsList) controlsSettingsList.classList.toggle('locked', locked);

    const timer = data.yt_focus_timer;
    if (timer && timer.running && !timer.blocked) {
      timerRemainingDisplay.textContent = formatCountdown(getTimerRemaining(timer));
      if (timer.paused) {
        timerBadge.textContent = 'Paused';
        timerBadge.className = 'timer-badge paused';
      } else {
        timerBadge.textContent = 'Active';
        timerBadge.className = 'timer-badge active';
      }
      timerInputGroup.style.display = 'none';
      popupTimerChips.style.display = 'none';
      popupStopTimerBtn.style.display = 'block';
    } else if (timer && timer.blocked) {
      timerRemainingDisplay.textContent = '0:00';
      timerBadge.textContent = 'Blocked';
      timerBadge.className = 'timer-badge active';
      timerInputGroup.style.display = 'none';
      popupTimerChips.style.display = 'none';
      popupStopTimerBtn.style.display = 'block';
    } else {
      timerRemainingDisplay.textContent = '--:--';
      timerBadge.textContent = 'Inactive';
      timerBadge.className = 'timer-badge';
      timerInputGroup.style.display = 'flex';
      popupTimerChips.style.display = 'flex';
      popupStopTimerBtn.style.display = 'none';
    }
  }

  function renderPomodoroView(data) {
    const pom = data.yt_focus_pomodoro || { active: false, phase: 'study', remainingSeconds: 0 };

    if (pom.active) {
      if (pom.phase === 'study') {
        pomBadge.textContent = 'Study Phase';
        pomBadge.className = 'pom-badge study';
        pomCard.classList.remove('break-active');
        pomPhaseDesc.innerHTML = 'YouTube is currently <strong>blocked</strong>. Focus deeply on your studies!';
      } else {
        pomBadge.textContent = 'Break Time';
        pomBadge.className = 'pom-badge break';
        pomCard.classList.add('break-active');
        pomPhaseDesc.innerHTML = 'YouTube is <strong>unlocked</strong> for a quick break! Enjoy your rest.';
      }
      pomCycleBadge.textContent = `Cycle ${(pom.cycleCount || 0) + 1}`;
      pomCountdownDisplay.textContent = formatCountdown(getPomodoroRemaining(pom));
      popupStartPomodoroBtn.style.display = 'none';
      popupStopPomodoroBtn.style.display = 'block';
    } else {
      pomBadge.textContent = 'Inactive';
      pomBadge.className = 'pom-badge';
      pomCard.classList.remove('break-active');
      pomCycleBadge.textContent = 'Ready to start';
      const defaultStudy = parseInt(pomStudyInput.value, 10) || 25;
      pomCountdownDisplay.textContent = `${defaultStudy}:00`;
      pomPhaseDesc.innerHTML = 'YouTube will be <strong>blocked</strong> during Study time and <strong>unlocked</strong> during Break time.';
      popupStartPomodoroBtn.style.display = 'block';
      popupStopPomodoroBtn.style.display = 'none';
    }
  }

  // Render Past Days Watch History (Closed by default, opens when user clicks a date)
  function renderPastHistory() {
    chrome.storage.local.get(['yt_focus_history'], (data) => {
      const history = data.yt_focus_history || {};
      const today = getTodayDateString();
      const pastDateKeys = Object.keys(history).filter(d => d !== today).sort().reverse();

      if (pastDateKeys.length === 0) {
        historyListContainer.innerHTML = `<div class="history-empty">Pichle kisi din ka watch history abhi nahi hai.<br>Aaj ka watch record kal se yahan dikhega!</div>`;
        return;
      }

      let html = '';
      for (const d of pastDateKeys) {
        const item = history[d];
        const watchSec = item.watchTimeSeconds || 0;
        const openSec = Math.max(item.totalOpenTimeSeconds || 0, watchSec);
        const vidCount = item.videosWatched || 0;

        const channelsObj = item.channels || {};
        let channelsList = Object.entries(channelsObj).map(([name, ch]) => ({
          name,
          watchSeconds: ch.watchSeconds || 0,
          videosCount: ch.videosCount || (ch.videoIds?.length || 0)
        })).filter(ch => ch.watchSeconds > 0 || ch.videosCount > 0).sort((a, b) => b.watchSeconds - a.watchSeconds);

        if (channelsList.length === 0 && (watchSec > 0 || vidCount > 0)) {
          channelsList = [{
            name: `YouTube Videos (${vidCount} vids)`,
            watchSeconds: watchSec,
            videosCount: vidCount
          }];
        }

        const maxChannelSec = channelsList.length > 0 ? (channelsList[0].watchSeconds || 1) : 1;

        html += `
          <div class="history-card-accordion" data-date="${d}">
            <div class="history-card-header">
              <span class="history-date">🗓️ ${formatDateFriendly(d)}</span>
              <div class="history-stats-pills">
                <span class="hist-pill time">⏱️ ${formatTime(watchSec)}</span>
                <span class="hist-pill count">🎬 ${vidCount} 👉 Click</span>
              </div>
            </div>

            <div class="history-card-body">
              <div class="hist-sub-title">📺 Channel Name • Play Time</div>
              ${channelsList.map(ch => {
                const pct = Math.min(100, Math.round((ch.watchSeconds / maxChannelSec) * 100));
                const safeName = escapeHtml(ch.name);
                const shortName = escapeHtml(ch.name.length > 22 ? ch.name.slice(0, 22) + '…' : ch.name);
                return `
                  <div class="channel-mini-row">
                    <span title="${safeName}">📺 ${shortName}</span>
                    <span style="color:#00e676;"><strong>⏱️ ${formatTime(ch.watchSeconds)}</strong></span>
                  </div>
                  <div class="channel-bar-wrap">
                    <div class="channel-bar-fill" style="width: ${pct}%;"></div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }

      historyListContainer.innerHTML = html;

      historyListContainer.querySelectorAll('.history-card-header').forEach(header => {
        header.addEventListener('click', () => {
          const card = header.closest('.history-card-accordion');
          card.classList.toggle('expanded');
        });
      });
    });
  }

  popupTimerChips.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) popupTimerInput.value = chip.dataset.min;
  });

  popupStartTimerBtn.addEventListener('click', () => {
    const raw = parseInt(popupTimerInput.value, 10);
    const mins = Math.max(1, Math.min(480, Number.isFinite(raw) ? raw : 15));
    chrome.runtime.sendMessage({ action: 'START_TIMER', minutes: mins }, () => { void chrome.runtime?.lastError; refreshData(); });
  });

  popupStopTimerBtn.addEventListener('click', () => {
    chrome.storage.local.get(['yt_focus_settings', 'yt_focus_timer', 'yt_focus_pomodoro'], (data) => {
      if (chrome.runtime?.lastError || !data) return;
      if (isStrictlyLocked(data)) {
        showInPopupChallenge('timer');
      } else {
        chrome.runtime.sendMessage({ action: 'STOP_TIMER' }, () => { void chrome.runtime?.lastError; refreshData(); });
      }
    });
  });

  if (pomPresets) {
    pomPresets.addEventListener('click', (e) => {
      const chip = e.target.closest('.pom-preset-chip');
      if (chip) {
        pomPresets.querySelectorAll('.pom-preset-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        if (pomStudyInput) pomStudyInput.value = chip.dataset.study;
        if (pomBreakInput) pomBreakInput.value = chip.dataset.break;
        pomCountdownDisplay.textContent = `${chip.dataset.study}:00`;
      }
    });
  }

  popupStartPomodoroBtn.addEventListener('click', () => {
    const rawStudy = parseInt(pomStudyInput.value, 10);
    const rawBreak = parseInt(pomBreakInput.value, 10);
    const studyMin = Math.max(5, Math.min(180, Number.isFinite(rawStudy) ? rawStudy : 25));
    const breakMin = Math.max(1, Math.min(60, Number.isFinite(rawBreak) ? rawBreak : 5));
    chrome.runtime.sendMessage({ action: 'START_POMODORO', studyMinutes: studyMin, breakMinutes: breakMin }, () => { void chrome.runtime?.lastError; refreshData(); });
  });

  popupStopPomodoroBtn.addEventListener('click', () => {
    chrome.storage.local.get(['yt_focus_settings', 'yt_focus_timer', 'yt_focus_pomodoro'], (data) => {
      if (chrome.runtime?.lastError || !data) return;
      if (isStrictlyLocked(data)) {
        showInPopupChallenge('pomodoro');
      } else {
        chrome.runtime.sendMessage({ action: 'STOP_POMODORO' }, () => { void chrome.runtime?.lastError; refreshData(); });
      }
    });
  });

  function setupToggle(el, key) {
    if (!el) return;
    el.addEventListener('change', (e) => {
      if (isStrictlyLocked(cachedPopupData)) {
        e.preventDefault();
        el.checked = !e.target.checked;
        showInPopupChallenge('settings');
        return;
      }
      updateSetting(key, e.target.checked);
    });
  }

  setupToggle(popupPureVideoMode, 'onlyVideoOnPlay');
  setupToggle(popupSessionPrompt, 'showSessionPrompt');
  setupToggle(popupBlockShorts, 'blockShorts');
  setupToggle(popupBlockScroll, 'blockInfiniteScroll');
  setupToggle(popupBlurThumbnails, 'blurThumbnails');
  setupToggle(popupBlurHome, 'blurHomeThumbnails');
  setupToggle(popupBlurSidebar, 'blurSidebarThumbnails');
  setupToggle(popupBlurEnd, 'blurEndScreens');
  setupToggle(popupBlurAvatars, 'blurAvatars');
  setupToggle(popupBlurSpotify, 'blurSpotifyCovers');
  setupToggle(popupBlurHover, 'blurHoverReveal');
  setupToggle(popupBlurUi, 'blurUiOverlays');
  setupToggle(popupHideRecommended, 'hideRecommended');
  setupToggle(popupHideComments, 'hideComments');
  setupToggle(popupHideHomeFeed, 'hideHomeFeed');
  setupToggle(popupHideEndScreens, 'hideEndScreens');
  setupToggle(popupAutoPause, 'autoPauseOnTabSwitch');
  setupToggle(popupAutoPip, 'autoPipOnTabSwitch');
  setupToggle(popupStrictMode, 'strictMode');

  if (popupBlurGrayscale) {
    let graySaveTimer = null;
    popupBlurGrayscale.addEventListener('input', (e) => {
      if (isStrictlyLocked(cachedPopupData)) {
        const prev = Number.isFinite(Number(cachedPopupData.yt_focus_settings?.blurGrayscale))
          ? Math.round(Number(cachedPopupData.yt_focus_settings.blurGrayscale)) : 70;
        e.target.value = String(prev);
        if (popupBlurGrayVal) popupBlurGrayVal.textContent = `${prev}%`;
        showInPopupChallenge('settings');
        return;
      }
      const val = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
      if (popupBlurGrayVal) popupBlurGrayVal.textContent = `${val}%`;
      if (graySaveTimer) clearTimeout(graySaveTimer);
      graySaveTimer = setTimeout(() => updateSetting('blurGrayscale', val), 90);
    });
  }

  if (popupPipWidth) {
    let pipSaveTimer = null;
    popupPipWidth.addEventListener('input', (e) => {
      const w = Math.max(240, Math.min(960, parseInt(e.target.value, 10) || 480));
      const h = Math.round(w * 9 / 16);
      if (popupPipVal) popupPipVal.textContent = `${w}×${h}`;
      if (pipSaveTimer) clearTimeout(pipSaveTimer);
      pipSaveTimer = setTimeout(() => {
        const nextSettings = { ...(cachedPopupData.yt_focus_settings || {}), pipWidth: w, pipHeight: h };
        cachedPopupData.yt_focus_settings = nextSettings;
        chrome.storage.local.set({ yt_focus_settings: nextSettings });
      }, 90);
    });
  }

  if (popupAnimScale) {
    let animSaveTimer = null;
    popupAnimScale.addEventListener('input', (e) => {
      const sc = Math.max(0, Math.min(2.5, parseFloat(e.target.value)));
      if (popupAnimVal) popupAnimVal.textContent = sc === 0 ? 'Off' : `${sc}x`;
      document.documentElement.style.setProperty('--ytf-anim-scale', String(sc));
      if (animSaveTimer) clearTimeout(animSaveTimer);
      animSaveTimer = setTimeout(() => updateSetting('animationScale', sc), 90);
    });
  }

  if (popupBlurIntensity) {
    let blurSaveTimer = null;
    popupBlurIntensity.addEventListener('input', (e) => {
      if (isStrictlyLocked(cachedPopupData)) {
        const prev = Number.isFinite(Number(cachedPopupData.yt_focus_settings?.blurIntensity))
          ? Math.round(Number(cachedPopupData.yt_focus_settings.blurIntensity)) : 14;
        e.target.value = String(prev);
        if (popupBlurVal) popupBlurVal.textContent = `${prev}px`;
        showInPopupChallenge('settings');
        return;
      }
      const val = Math.max(2, Math.min(32, parseInt(e.target.value, 10) || 14));
      if (popupBlurVal) popupBlurVal.textContent = `${val}px`;
      if (blurSaveTimer) clearTimeout(blurSaveTimer);
      blurSaveTimer = setTimeout(() => {
        const nextSettings = { ...(cachedPopupData.yt_focus_settings || {}), blurIntensity: val, blurThumbnails: true };
        cachedPopupData.yt_focus_settings = nextSettings;
        if (popupBlurThumbnails) popupBlurThumbnails.checked = true;
        chrome.storage.local.set({ yt_focus_settings: nextSettings });
      }, 90);
    });
  }

  setupToggle(popupSpCleanUi, 'spCleanUi');
  setupToggle(popupSpReposition, 'spRepositionHeader');
  setupToggle(popupSpZenMode, 'spZenMode');
  setupToggle(popupSpHidePromos, 'spHidePromos');
  setupToggle(popupSpHidePodcasts, 'spHidePodcasts');

  const THEMES = ['spotify-dark', 'midnight-blue', 'royal-purple', 'pure-white'];
  function applyPopupThemeSetting(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    updateSetting('spTheme', theme);
  }
  if (popupThemeChips) {
    popupThemeChips.addEventListener('click', (e) => {
      const chip = e.target.closest('.popup-theme-chip');
      if (chip) applyPopupThemeSetting(chip.dataset.theme || 'spotify-dark');
    });
  }
  if (headerThemeBtn) {
    headerThemeBtn.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme') || 'spotify-dark';
      const next = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
      applyPopupThemeSetting(next);
    });
  }
  if (openSpotifyTabBtn) {
    openSpotifyTabBtn.addEventListener('click', () => {
      chrome.tabs.query({ url: '*://open.spotify.com/*' }, (tabs) => {
        if (chrome.runtime?.lastError) return;
        if (tabs && tabs.length > 0) {
          chrome.tabs.update(tabs[0].id, { active: true });
        } else {
          chrome.tabs.create({ url: 'https://open.spotify.com/' });
        }
      });
    });
  }

  // Auto-open Spotify tab if user opens popup while actively viewing Spotify
  if (chrome.tabs && chrome.tabs.query) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (chrome.runtime?.lastError) return;
      const curUrl = tabs?.[0]?.url || '';
      if (curUrl.includes('open.spotify.com')) switchTab('spotify');
    });
  }

  function updateSetting(key, val) {
    const nextSettings = { ...(cachedPopupData.yt_focus_settings || {}), [key]: val };
    cachedPopupData.yt_focus_settings = nextSettings;
    chrome.storage.local.set({ yt_focus_settings: nextSettings });
  }

  function refreshData() {
    chrome.storage.local.get(
      ['yt_focus_settings', 'yt_focus_stats', 'yt_focus_timer', 'yt_focus_pomodoro'],
      (data) => {
        if (chrome.runtime?.lastError || !data) return;
        cachedPopupData = data;
        renderTodayView(data);
        renderPomodoroView(data);
      }
    );
  }

  function tickLocalCountdowns() {
    const t = cachedPopupData.yt_focus_timer;
    if (t && t.running && !t.paused && !t.blocked) {
      timerRemainingDisplay.textContent = formatCountdown(getTimerRemaining(t));
    }
    const p = cachedPopupData.yt_focus_pomodoro;
    if (p && p.active) {
      pomCountdownDisplay.textContent = formatCountdown(getPomodoroRemaining(p));
    }
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    let shouldRenderToday = false;
    let shouldRenderPom = false;
    if (changes.yt_focus_settings) {
      cachedPopupData.yt_focus_settings = changes.yt_focus_settings.newValue;
      shouldRenderToday = true;
    }
    if (changes.yt_focus_stats) {
      cachedPopupData.yt_focus_stats = changes.yt_focus_stats.newValue;
      shouldRenderToday = true;
    }
    if (changes.yt_focus_timer) {
      cachedPopupData.yt_focus_timer = changes.yt_focus_timer.newValue;
      shouldRenderToday = true;
    }
    if (changes.yt_focus_pomodoro) {
      cachedPopupData.yt_focus_pomodoro = changes.yt_focus_pomodoro.newValue;
      shouldRenderPom = true;
      shouldRenderToday = true;
    }
    if (shouldRenderToday) renderTodayView(cachedPopupData);
    if (shouldRenderPom) renderPomodoroView(cachedPopupData);
    if (tabContentHistory.classList.contains('active') && changes.yt_focus_history) {
      renderPastHistory();
    }
  });

  refreshData();
  setInterval(tickLocalCountdowns, 1000);
});
