(() => {
  "use strict";
  const gameEvents = {
    "com.pupperhelm.fusionascent": "fusion_ascent_preregister_click",
    "com.pupperhelm.insuranceadjuster.demo": "insurance_fraud_demo_play_store_click",
    "com.pupperhelm.rabbitpoop": "rabbit_poop_play_store_click"
  };
  const socialPlatforms = {
    "youtube.com": "youtube", "youtu.be": "youtube",
    "instagram.com": "instagram", "tiktok.com": "tiktok",
    "facebook.com": "facebook", "bsky.app": "bluesky"
  };
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("a[href]");
    if (!link || typeof window.gtag !== "function" || link.hasAttribute("onclick")) return;
    let url;
    try { url = new URL(link.href, location.href); } catch { return; }
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const params = { send_to: "G-4042REDT00", page_path: location.pathname };
    if (host === "play.google.com" && url.pathname === "/store/apps/details") {
      const app = url.searchParams.get("id");
      if (!app || !/^[a-zA-Z0-9_.]+$/.test(app)) return;
      window.gtag("event", gameEvents[app] || "google_play_click", { ...params, app_id: app });
    } else if (url.protocol === "mailto:") {
      // Do not transmit recipient, mail subject or body.
      window.gtag("event", "support_click", params);
    } else if (host === "store.steampowered.com" && /^\/app\/\d+(?:\/|$)/.test(url.pathname)) {
      window.gtag("event", "steam_wishlist_click", params);
    } else if (socialPlatforms[host]) {
      window.gtag("event", "social_click", { ...params, platform: socialPlatforms[host] });
    }
  }, { capture: true });
})();
