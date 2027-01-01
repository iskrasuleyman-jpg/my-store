// Android-only AdMob settings. Keep testing:true until the final release build —
// real ads must never be shown (or tapped) on development devices.
window.RUSHTIME_ADMOB = {
  rewardedId: 'ca-app-pub-6223178138452908/6146641254',
  // full-screen ad between runs: create this unit in AdMob; empty = off
  interstitialId: '',
  // Google's public sample units: they always fill, even before the AdMob account
  // is approved, so development builds request these.
  testRewardedId: 'ca-app-pub-3940256099942544/5224354917',
  testInterstitialId: 'ca-app-pub-3940256099942544/1033173712',
  testing: true,
};
