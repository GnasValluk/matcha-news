export const THEME_STORAGE_KEY = "mn-theme";

/**
 * Script inline nhỏ chạy trước paint để tránh nháy nền sáng khi người đọc
 * chọn "Quán đêm". CSP nonce sẽ được thêm khi cấu hình CSP (Phase 2/5).
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="dark"&&t!=="light"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="light"}})();`;
