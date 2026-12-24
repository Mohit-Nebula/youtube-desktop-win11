/**
 * blocked.js — Logic for YouTube Focus Strict Mode Tab Guard
 */

(function () {
  'use strict';

  const TYPING_PARAGRAPHS = [
    "Discipline is the bridge between goals and accomplishment. Every moment you choose to study instead of scroll, you are investing in your future self. Great minds are built not by talent alone but by consistent daily effort and the courage to resist immediate gratification when greater rewards await ahead.",
    "Your future self is watching the choices you make today. Every hour spent learning instead of wasting time is a gift to the person you will become. Champions are not born with extraordinary talent; they are built through extraordinary dedication and relentless daily practice without excuses or shortcuts whatsoever.",
    "The difference between ordinary and extraordinary is practice. When everyone else is resting, the great ones are studying. When everyone else gives up, the resilient ones push harder. You have the potential to achieve anything you desire if you are willing to work for it every single day.",
    "Success in any field demands sacrifice. Giving up short-term entertainment for long-term achievement is the only path forward. Every question you solve today, every concept you master this week, compounds into mastery over months. Trust the process, embrace difficulty, and become who you are truly meant to be.",
    "Focus is the most powerful tool you possess. In a world of endless distractions, the ability to concentrate deeply on what matters most is your greatest competitive advantage. Guard your attention fiercely. Every moment of deep work counts. Your dreams are worth more than any video you will watch.",
  ];

  const MOTIVATIONAL_FOOTERS = [
    "\"The pain of discipline is far less than the pain of regret.\" — Jim Rohn",
    "\"Dream is that which does not let you sleep.\" — Dr. A.P.J. Abdul Kalam",
    "\"Arise, awake, and stop not till the goal is reached.\" — Swami Vivekananda",
    "\"You could be good today. But instead you choose tomorrow.\" — Marcus Aurelius",
  ];

  function fmtCD(sec) {
    if (!sec || sec <= 0) return '0:00';
    sec = Math.ceil(sec);
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  }

  function initStars() {
    const starContainer = document.getElementById('stars');
    if (!starContainer) return;
    const count = 40;
    for (let i = 0; i < count; i++) {
      const s = document.createElement('div');
      s.className = 'star';
      s.style.left = `${Math.random() * 100}%`;
      s.style.top = `${Math.random() * 100}%`;
      const size = Math.random() * 2 + 1;
      s.style.width = `${size}px`;
      s.style.height = `${size}px`;
      s.style.setProperty('--dur', `${Math.random() * 3 + 2}s`);
      s.style.setProperty('--delay', `${Math.random() * 3}s`);
      s.style.setProperty('--op', `${Math.random() * 0.7 + 0.3}`);
      starContainer.appendChild(s);
    }
  }

  const selectedPara = TYPING_PARAGRAPHS[Math.floor(Math.random() * TYPING_PARAGRAPHS.length)];

  const statusLabel = document.getElementById('statusLabel');
  const statusCountdown = document.getElementById('statusCountdown');
  const statusHint = document.getElementById('statusHint');
  const challengePara = document.getElementById('challengePara');
  const progressFill = document.getElementById('progressFill');
  const progressLabel = document.getElementById('progressLabel');
  const typingArea = document.getElementById('typingArea');
  const challengeStatus = document.getElementById('challengeStatus');
  const btnClose = document.getElementById('btnClose');
  const btnSubmit = document.getElementById('btnSubmit');
  const footerQuote = document.getElementById('footerQuote');

  initStars();

  if (challengePara) challengePara.textContent = selectedPara;
  if (footerQuote) {
    footerQuote.textContent = MOTIVATIONAL_FOOTERS[Math.floor(Math.random() * MOTIVATIONAL_FOOTERS.length)];
  }

  function updateSessionStatus() {
    chrome.storage.local.get(['yt_focus_timer', 'yt_focus_pomodoro', 'yt_focus_settings'], (data) => {
      const timer = data.yt_focus_timer;
      const pomodoro = data.yt_focus_pomodoro;

      if (pomodoro && pomodoro.active && pomodoro.phase === 'study') {
        if (statusLabel) statusLabel.textContent = `🍅 Pomodoro Study Session (Cycle ${(pomodoro.cycleCount || 0) + 1})`;
        if (statusCountdown) statusCountdown.textContent = fmtCD(pomodoro.remainingSeconds);
        if (statusHint) statusHint.textContent = 'YouTube and extension settings are locked until study time ends.';
      } else if (timer && (timer.running || timer.blocked)) {
        if (statusLabel) statusLabel.textContent = timer.blocked ? '⏰ Time Expired — YouTube Blocked' : '⏱️ Active Focus Session';
        if (statusCountdown) statusCountdown.textContent = timer.blocked ? '0:00' : fmtCD(timer.remainingSeconds);
        if (statusHint) statusHint.textContent = timer.blocked
          ? 'Daily session limit reached. Take a break and study!'
          : 'Settings and extensions are locked during your active countdown.';
      } else {
        if (statusLabel) statusLabel.textContent = '🔒 Strict Mode Guard';
        if (statusCountdown) statusCountdown.textContent = 'Active';
        if (statusHint) statusHint.textContent = 'Pass the typing challenge to close this guard.';
      }
    });
  }

  updateSessionStatus();
  chrome.storage.onChanged.addListener(updateSessionStatus);

  if (typingArea) {
    ['paste', 'copy', 'cut', 'contextmenu', 'drop'].forEach((evt) => {
      typingArea.addEventListener(evt, (e) => {
        e.preventDefault();
        showStatus('❌ Copy-paste is strictly disabled!', 'error');
      });
    });

    typingArea.addEventListener('input', () => {
      const typed = typingArea.value;
      const target = selectedPara;
      const pct = Math.min(100, Math.round((typed.length / target.length) * 100));

      if (progressFill) progressFill.style.width = `${pct}%`;
      if (progressLabel) progressLabel.textContent = `${pct}% (${typed.length}/${target.length} chars)`;

      if (typed === target) {
        typingArea.className = 'challenge-textarea success';
        if (btnSubmit) btnSubmit.disabled = false;
        showStatus('✅ 100% Match! Click Unlock Settings to proceed.', 'success');
        if (progressFill) progressFill.style.background = 'var(--green)';
      } else if (target.startsWith(typed)) {
        typingArea.className = 'challenge-textarea';
        if (btnSubmit) btnSubmit.disabled = true;
        showStatus(`${typed.length} / ${target.length} characters matched`, 'neutral');
        if (progressFill) progressFill.style.background = 'linear-gradient(90deg, var(--green), var(--yellow))';
      } else {
        typingArea.className = 'challenge-textarea error';
        if (btnSubmit) btnSubmit.disabled = true;
        showStatus('❌ Typo detected! Backspace to correct your mistakes.', 'error');
        if (progressFill) progressFill.style.background = 'var(--accent)';
      }
    });
  }

  function showStatus(msg, type) {
    if (!challengeStatus) return;
    challengeStatus.textContent = msg;
    challengeStatus.className = `challenge-status status-${type}`;
  }

  if (btnSubmit) {
    btnSubmit.addEventListener('click', () => {
      if (typingArea && typingArea.value === selectedPara) {
        chrome.runtime.sendMessage({ action: 'TYPING_CHALLENGE_PASSED', target: 'all' }, () => {
          showStatus('🎉 Unlocked! Closing guard...', 'success');
          setTimeout(() => {
            chrome.tabs.getCurrent((tab) => {
              if (tab && tab.id) {
                chrome.tabs.remove(tab.id);
              } else {
                window.close();
              }
            });
          }, 600);
        });
      }
    });
  }

  if (btnClose) {
    btnClose.addEventListener('click', () => {
      chrome.tabs.getCurrent((tab) => {
        if (tab && tab.id) {
          chrome.tabs.remove(tab.id);
        } else {
          window.close();
        }
      });
    });
  }
})();
