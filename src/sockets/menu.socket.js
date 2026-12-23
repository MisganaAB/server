const { supabase } = require("../config/supabase");

function registerMenuRealtime(io) {
  supabase
    .channel("menu-data-changes")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "menu_items" },
      () => io.emit("menu-data-updated", { table: "menu_items" }),
    )
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "categories" },
      () => io.emit("menu-data-updated", { table: "categories" }),
    )
    .subscribe((status, error) => {
      if (error || status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        console.error("[Realtime] Menu subscription failed:", error || status);
        return;
      }
      if (status === "SUBSCRIBED") {
        console.log("[Realtime] Listening for menu and category changes");
      }
    });
}

module.exports = { registerMenuRealtime };
