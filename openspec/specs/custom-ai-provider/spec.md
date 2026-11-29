# Custom AI Provider Configuration

## Summary
Allow users to configure custom AI provider settings (baseURL, API key, model) through the options page instead of hardcoding DeepSeek.

## Requirements

### R1: Settings Schema Extension
**Status:** [x] Required
**Entities:** `settings.js`, `chrome.storage.local`
**Test anchors:** `tests/settings.test.js`

The settings schema must support:
- `aiBaseUrl`: Custom API endpoint URL (string, default: `https://api.deepseek.com`)
- `aiModel`: Model name (string, default: `deepseek-chat`)
- `aiApiKey`: API key (string, existing field)

**Invariants:**
- Default values preserve backward compatibility with existing DeepSeek setup
- Empty/invalid values fall back to defaults
- URL validation: must be a valid HTTP/HTTPS URL

### R2: Options Page UI
**Status:** [x] Required
**Entities:** `options.html`, `options.js`, `options.css`
**Test anchors:** `tests/options-language.test.js`

The options page must provide:
- Text input for `aiBaseUrl` (with placeholder showing default)
- Text input for `aiModel` (with placeholder showing default)
- Existing `aiApiKey` field (already exists)
- Labels and help text in both English and Chinese
- Input validation before save

**Invariants:**
- UI must be fully bilingual (en, zh-CN)
- Invalid input shows error, does not save
- Saved values persist across browser restarts

### R3: Runtime Usage
**Status:** [x] Required
**Entities:** `sidepanel.js`, `background.js`
**Test anchors:** Integration test

When making AI API calls:
- Use stored `aiBaseUrl` to construct chat completions endpoint
- Use stored `aiModel` in request body
- Use stored `aiApiKey` for authentication header

**Invariants:**
- API calls use the user-configured values
- Missing/invalid values fall back to defaults gracefully
- No secrets logged or exposed in error messages

### R4: Backward Compatibility
**Status:** [x] Required
**Entities:** `settings.js`
**Test anchors:** `tests/settings.test.js`

Migration path for existing installations:
- Existing users keep working with default DeepSeek values
- No breaking changes to storage format
- New fields added with sensible defaults

**Invariants:**
- Existing `aiApiKey` continues to work unchanged
- Old settings files load without errors
- Migration is transparent to the user

## Implementation Order

1. **settings.js** - Extend schema with new fields and validation
2. **options.html** - Add input fields with proper labels
3. **options.js** - Add save/load logic and validation
4. **options.css** - Style new fields consistently
5. **sidepanel.js/background.js** - Update API calls to use stored values
6. **Tests** - Update existing tests, add new test cases

## API Contract

### Request format (OpenAI-compatible)
```javascript
POST ${aiBaseUrl}/chat/completions
Headers:
  Authorization: Bearer ${aiApiKey}
  Content-Type: application/json
Body:
{
  "model": "${aiModel}",
  "messages": [...],
  ...
}
```

## File Changes Summary

| File | Change Type | Description |
|------|-------------|-------------|
| `settings.js` | Modify | Add `aiBaseUrl`, `aiModel` to schema and defaults |
| `options.html` | Modify | Add input fields for new settings |
| `options.js` | Modify | Add validation and save/load logic |
| `options.css` | Modify | Style new input fields |
| `sidepanel.js` | Modify | Use stored baseURL and model in API calls |
| `tests/settings.test.js` | Modify | Test new fields and validation |
| `tests/options-language.test.js` | Modify | Test new UI labels |
