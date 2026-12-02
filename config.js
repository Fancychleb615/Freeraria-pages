// Photon Realtime settings.
// Get a free App ID at https://dashboard.photonengine.com (create a "Realtime" app)
// and paste it below. Solo Offline Test works without one.
// Note: on a public GitHub Pages site this ID is visible to anyone, which is normal for Photon client apps.
window.PHOTON_CONFIG = {
  APP_ID: "d57b33c2-53f6-4b10-adf2-59ec1513f925",
  // Bump APP_VERSION whenever the network format changes, so old cached
  // copies of the game can't join rooms made by the new version.
  APP_VERSION: "1.21.1",
  REGION: "eu",
  MAX_PLAYERS: 5
};

// World size in tiles. The host's size is sent to everyone who joins, so players
// with a different config.js still get the same world. Width 1000-4000, height 260-400.
window.WORLD_CONFIG = {
  WIDTH: 2400,
  HEIGHT: 300
};
