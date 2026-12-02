// CrazyGames SDK v3 wrapper with graceful local fallback

class CrazyGamesBridge {
  constructor() {
    this.initialized = false;
    this.hasSDK = false;
    this.isGameplayActive = false;
    this.muted = false;
    this.onMuteChange = null;
  }

  async init(onMuteChange) {
    this.onMuteChange = onMuteChange;
    if (this.initialized) return;
    this.initialized = true;

    try {
      if (window.CrazyGames && window.CrazyGames.SDK) {
        await window.CrazyGames.SDK.init();
        this.hasSDK = true;

        const settings = window.CrazyGames.SDK.game?.settings;
        if (settings && typeof settings.muteAudio === 'boolean') {
          this.muted = settings.muteAudio;
          if (this.onMuteChange) this.onMuteChange(this.muted);
        }

        window.CrazyGames.SDK.game?.addSettingsChangeListener?.((newSettings) => {
          if (typeof newSettings.muteAudio === 'boolean') {
            this.muted = newSettings.muteAudio;
            if (this.onMuteChange) this.onMuteChange(this.muted);
          }
        });
      }
    } catch (err) {
      // Local / offline environment fallback
      this.hasSDK = false;
    }
  }

  gameplayStart() {
    if (this.isGameplayActive) return;
    this.isGameplayActive = true;
    try {
      if (this.hasSDK) {
        window.CrazyGames.SDK.game.gameplayStart();
      }
    } catch (_) {}
  }

  gameplayStop() {
    if (!this.isGameplayActive) return;
    this.isGameplayActive = false;
    try {
      if (this.hasSDK) {
        window.CrazyGames.SDK.game.gameplayStop();
      }
    } catch (_) {}
  }

  happytime() {
    try {
      if (this.hasSDK) {
        window.CrazyGames.SDK.game.happytime();
      }
    } catch (_) {}
  }

  showMidgameAd(onPause, onResume) {
    if (!this.hasSDK || !window.CrazyGames?.SDK?.ad) {
      if (onResume) onResume();
      return;
    }
    try {
      window.CrazyGames.SDK.ad.requestAd('midgame', {
        adStarted: () => {
          if (onPause) onPause();
        },
        adFinished: () => {
          if (onResume) onResume();
        },
        adError: () => {
          if (onResume) onResume();
        },
      });
    } catch (_) {
      if (onResume) onResume();
    }
  }

  showRewardedAd(onPause, onReward, onResume) {
    if (!this.hasSDK || !window.CrazyGames?.SDK?.ad) {
      // Local fallback so rewarded buttons work in standalone testing
      if (onReward) onReward();
      if (onResume) onResume();
      return;
    }
    try {
      window.CrazyGames.SDK.ad.requestAd('rewarded', {
        adStarted: () => {
          if (onPause) onPause();
        },
        adFinished: () => {
          if (onReward) onReward();
          if (onResume) onResume();
        },
        adError: () => {
          if (onResume) onResume();
        },
      });
    } catch (_) {
      if (onResume) onResume();
    }
  }
}

export const sdk = new CrazyGamesBridge();
