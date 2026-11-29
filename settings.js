/**
 * 共享的非敏感配置辅助函数。
 *
 * API 密钥存储在 chrome.storage.local 中，由 options.js 管理。
 * 此文件仅包含默认值和验证逻辑，可以安全发布。
 */
var YTD_SETTINGS = (() => {
  const STORAGE_KEY = "ytd_settings";
  const DEFAULTS = Object.freeze({
    provider: "custom",
    aiApiKey: "",
    aiBaseUrl: "https://api.deepseek.com",
    aiModel: "deepseek-chat",
    supadataApiKey: "",
  });

  /**
   * 验证 URL 是否为有效的 HTTP/HTTPS 地址
   * @param {string} url - 待验证的 URL
   * @returns {boolean} - 是否为有效 URL
   */
  function isValidUrl(url) {
    if (!url || typeof url !== "string") return false;
    try {
      const parsed = new URL(url);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }

  /**
   * 清理 baseURL，移除末尾斜杠
   * @param {string} url - 原始 URL
   * @returns {string} - 清理后的 URL
   */
  function normalizeBaseUrl(url) {
    if (!url || typeof url !== "string") return DEFAULTS.aiBaseUrl;
    const trimmed = url.trim().replace(/\/+$/, "");
    return isValidUrl(trimmed) ? trimmed : DEFAULTS.aiBaseUrl;
  }

  /**
   * 清理模型名称
   * @param {string} model - 原始模型名称
   * @returns {string} - 清理后的模型名称
   */
  function normalizeModel(model) {
    if (!model || typeof model !== "string") return DEFAULTS.aiModel;
    const trimmed = model.trim();
    return trimmed.length > 0 ? trimmed : DEFAULTS.aiModel;
  }

  function normalize(input = {}) {
    return {
      provider: DEFAULTS.provider,
      aiApiKey: typeof input.aiApiKey === "string"
        ? input.aiApiKey.trim()
        : "",
      aiBaseUrl: normalizeBaseUrl(input.aiBaseUrl),
      aiModel: normalizeModel(input.aiModel),
      supadataApiKey:
        typeof input.supadataApiKey === "string"
          ? input.supadataApiKey.trim()
          : "",
    };
  }

  /**
   * 旧版自定义配置迁移（向后兼容）
   * 现在所有自定义设置都直接支持，无需清除密钥
   * @param {Object} input - 原始配置
   * @returns {Object} - { settings, migrated: false }
   */
  function migrateLegacyCustom(input = {}) {
    return {
      settings: normalize(input),
      migrated: false, // 不再需要迁移，直接规范化
    };
  }

  /**
   * 获取 chat completions API 的完整 URL
   * @param {Object} settings - 配置对象，包含 aiBaseUrl
   * @returns {string} - 完整的 API endpoint URL
   */
  function chatCompletionsUrl(settings) {
    const baseUrl = settings?.aiBaseUrl || DEFAULTS.aiBaseUrl;
    return `${baseUrl}/chat/completions`;
  }

  function canonicalYouTubeUrl(videoId) {
    const normalized = String(videoId || "").trim();
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(normalized)) {
      throw new Error("Invalid YouTube video ID.");
    }
    return `https://www.youtube.com/watch?v=${normalized}`;
  }

  return {
    STORAGE_KEY,
    DEFAULTS,
    isValidUrl,
    normalizeBaseUrl,
    normalizeModel,
    normalize,
    migrateLegacyCustom,
    chatCompletionsUrl,
    canonicalYouTubeUrl,
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = YTD_SETTINGS;
}
