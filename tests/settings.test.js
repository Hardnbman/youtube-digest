const test = require("node:test");
const assert = require("node:assert/strict");

const settings = require("../settings.js");

test("自定义 API 配置使用用户提供的值", () => {
  const normalized = settings.normalize({
    provider: "custom",
    aiApiKey: "  example-key  ",
    aiBaseUrl: "https://api.openai.com/v1",
    aiModel: "gpt-4o",
    supadataApiKey: "  example-supadata  ",
  });

  assert.equal(normalized.provider, "custom");
  assert.equal(normalized.aiBaseUrl, "https://api.openai.com/v1");
  assert.equal(normalized.aiModel, "gpt-4o");
  assert.equal(normalized.aiApiKey, "example-key");
  assert.equal(normalized.supadataApiKey, "example-supadata");
  assert.equal(
    settings.chatCompletionsUrl(normalized),
    "https://api.openai.com/v1/chat/completions",
  );
});

test("默认值使用 DeepSeek", () => {
  const normalized = settings.normalize({});

  assert.equal(normalized.provider, "custom");
  assert.equal(normalized.aiBaseUrl, "https://api.deepseek.com");
  assert.equal(normalized.aiModel, "deepseek-chat");
  assert.equal(
    settings.chatCompletionsUrl(normalized),
    "https://api.deepseek.com/chat/completions",
  );
});

test("无效的 API 地址回退到默认值", () => {
  const normalized = settings.normalize({
    aiBaseUrl: "not-a-valid-url",
  });
  assert.equal(normalized.aiBaseUrl, "https://api.deepseek.com");

  const normalized2 = settings.normalize({
    aiBaseUrl: "ftp://invalid-protocol.com",
  });
  assert.equal(normalized2.aiBaseUrl, "https://api.deepseek.com");
});

test("URL 末尾斜杠被移除", () => {
  const normalized = settings.normalize({
    aiBaseUrl: "https://api.example.com///",
  });
  assert.equal(normalized.aiBaseUrl, "https://api.example.com");
});

test("空模型名称回退到默认值", () => {
  const normalized = settings.normalize({
    aiModel: "   ",
  });
  assert.equal(normalized.aiModel, "deepseek-chat");
});

test("migrateLegacyCustom 保留所有设置（向后兼容）", () => {
  const legacy = {
    provider: "custom",
    aiApiKey: "custom-secret",
    aiBaseUrl: "https://api.example.com/v1",
    aiModel: "example-model",
    supadataApiKey: " supadata-secret ",
  };
  const result = settings.migrateLegacyCustom(legacy);

  // 现在不再标记为迁移，直接规范化
  assert.equal(result.migrated, false);
  assert.equal(result.settings.provider, "custom");
  assert.equal(result.settings.aiBaseUrl, "https://api.example.com/v1");
  assert.equal(result.settings.aiModel, "example-model");
  assert.equal(result.settings.aiApiKey, "custom-secret");
  assert.equal(result.settings.supadataApiKey, "supadata-secret");

  const configured = settings.normalize({
    ...result.settings,
    aiApiKey: "new-api-key",
  });
  assert.equal(configured.aiApiKey, "new-api-key");
});

test("Supadata receives a canonical YouTube URL", () => {
  assert.equal(
    settings.canonicalYouTubeUrl("ydTeb_I0b94"),
    "https://www.youtube.com/watch?v=ydTeb_I0b94",
  );
  assert.throws(
    () => settings.canonicalYouTubeUrl('"><script>'),
    /Invalid YouTube video ID/,
  );
});

test("isValidUrl 验证 URL 格式", () => {
  assert.equal(settings.isValidUrl("https://api.example.com"), true);
  assert.equal(settings.isValidUrl("http://localhost:8080"), true);
  assert.equal(settings.isValidUrl("ftp://invalid.com"), false);
  assert.equal(settings.isValidUrl("not-a-url"), false);
  assert.equal(settings.isValidUrl(""), false);
  assert.equal(settings.isValidUrl(null), false);
});
