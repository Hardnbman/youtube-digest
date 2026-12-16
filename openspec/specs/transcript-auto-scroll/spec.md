# Transcript Auto-Scroll Bug Analysis

## Problem Statement
字幕自动滚动在播放过程中停止跟随视频进度。

## Current Implementation

### Core Components

1. **playbackTrackingTick()** - 每 500ms 轮询视频时间
   - 获取 `currentTime` 和 `isPaused`
   - 调用 `highlightActiveEntry(currentTime, isSeeking, isPaused)`

2. **highlightActiveEntry()** - 高亮并滚动到当前条目
   ```javascript
   if ((autoScrollEnabled || forceScroll) && !isPaused) {
     lastAutoScrollTime = Date.now();
     activeEntry.scrollIntoView({ behavior: "instant", block: "center" });
   }
   ```

3. **onContentAreaScroll()** - 检测手动滚动
   ```javascript
   if (Date.now() - lastAutoScrollTime < 1000) return; // 忽略程序化滚动
   if (autoScrollEnabled && autoScrollInterval) {
     autoScrollEnabled = false; // 禁用自动滚动
   }
   ```

## Failure Scenarios

### Scenario 1: 元素已在视图中
**触发条件：** 视频在同一 30 秒区间内播放
- `scrollIntoView()` 被调用但元素已居中
- 无实际滚动发生
- 无 scroll 事件触发
- `lastAutoScrollTime` 被更新
- **结果：** 正常，无问题

### Scenario 2: 过渡到新条目
**触发条件：** 视频进入新的 30 秒区间
- 新条目需要滚动到视图中
- `scrollIntoView()` 被调用
- scroll 事件触发
- `Date.now() - lastAutoScrollTime < 1000`
- **结果：** 应该正常...

### Scenario 3: 潜在的竞态条件
**假设：** scroll 事件可能在 `lastAutoScrollTime` 更新后延迟触发
- 使用 `behavior: "instant"` 应该是同步的
- 但如果浏览器异步处理 scroll 事件？
- **风险等级：** 低，但需要验证

### Scenario 4: 微小的用户滚动
**触发条件：** 用户不小心轻微滚动
- 滚动距离很小，但触发了 scroll 事件
- 如果此时 `Date.now() - lastAutoScrollTime > 1000`
- `autoScrollEnabled` 被设为 false
- **问题：** 为什么 `lastAutoScrollTime` 会过期？

## Root Cause Analysis

### 关键问题：`lastAutoScrollTime` 更新时机

当前代码：
```javascript
if ((autoScrollEnabled || forceScroll) && !isPaused) {
  lastAutoScrollTime = Date.now();  // 先更新时间戳
  activeEntry.scrollIntoView({ behavior: "instant", block: "center" });
}
```

**潜在问题：**
1. 当 `isAlreadyHighlighted` 为 true 且元素已在视图中时，`scrollIntoView()` 不执行实际滚动
2. 但 `lastAutoScrollTime` 仍然被更新
3. 这意味着时间戳在更新，但没有实际的 scroll 事件
4. 如果后续有 scroll 事件（来自其他原因），它可能被误判

### 更深层的问题

**观察：** `scrollIntoView()` 每 500ms 被调用一次，即使元素已在视图中
**影响：**
- 不必要的 DOM 操作
- `lastAutoScrollTime` 频繁更新
- 但没有实际的 scroll 事件

**假设的失败场景：**
1. 视频播放中，在同一 30 秒区间
2. `scrollIntoView()` 每 500ms 调用，但无实际滚动
3. 用户轻微触摸滚动条或页面
4. scroll 事件触发
5. 如果此时 `Date.now() - lastAutoScrollTime > 1000`（可能吗？）
6. `autoScrollEnabled` 被设为 false

**关键问题：** 为什么 `lastAutoScrollTime` 会超过 1 秒未更新？

### 可能的答案

**情况 A：视频暂停**
- `isPaused` 为 true
- `scrollIntoView()` 不被调用
- `lastAutoScrollTime` 不更新
- 用户滚动 → 误判为手动滚动
- **已修复：** 添加 `!isPaused` 条件

**情况 B：消息传递延迟**
- `chrome.runtime.sendMessage()` 可能延迟
- 如果延迟超过 1 秒？
- `playbackTrackingTick()` 异步执行
- 两次调用之间间隔可能超过 1 秒
- **风险等级：** 中等

**情况 C：entry 切换时的时序问题**
- 视频从 30 秒区间 A 进入区间 B
- `highlightActiveEntry()` 被调用
- 如果此时 `autoScrollEnabled` 已经为 false？
- 不会滚动，除非 `forceScroll` 为 true
- **问题：** `autoScrollEnabled` 何时变为 false？

## Proposed Solutions

### Solution 1: 优化 scrollIntoView 调用
**改进：** 只在需要时调用 `scrollIntoView()`
```javascript
const isAlreadyHighlighted = activeEntry.classList.contains("active-playback");

if (!isAlreadyHighlighted) {
  // 更新高亮
  entries.forEach((e) => e.classList.remove("active-playback"));
  activeEntry.classList.add("active-playback");
  
  // 只在高亮变化时滚动
  if ((autoScrollEnabled || forceScroll) && !isPaused) {
    lastAutoScrollTime = Date.now();
    activeEntry.scrollIntoView({ behavior: "instant", block: "center" });
  }
}
```

**优点：**
- 减少不必要的 DOM 操作
- `lastAutoScrollTime` 只在实际滚动时更新
- 更清晰的语义

**缺点：**
- 如果用户手动滚动偏离，不会自动纠正

### Solution 2: 增加宽容期
**改进：** 将 1 秒宽容期延长到 2-3 秒
```javascript
if (Date.now() - lastAutoScrollTime < 2000) return; // 2 秒
```

**优点：**
- 更好地处理异步 scroll 事件
- 减少误判

**缺点：**
- 用户手动滚动后，自动滚动恢复更慢

### Solution 3: 使用标志位区分程序化滚动
**改进：** 添加 `isProgrammaticScrolling` 标志
```javascript
let isProgrammaticScrolling = false;

// 在 scrollIntoView 前后设置标志
isProgrammaticScrolling = true;
activeEntry.scrollIntoView({ behavior: "instant", block: "center" });
requestAnimationFrame(() => {
  isProgrammaticScrolling = false;
});

// 在 onContentAreaScroll 中检查
function onContentAreaScroll() {
  if (isProgrammaticScrolling) return;
  // ... 其余逻辑
}
```

**优点：**
- 明确区分程序化和手动滚动
- 不依赖时间戳

**缺点：**
- 需要处理标志位的生命周期
- 可能更复杂

### Solution 4: 检测视频播放状态
**改进：** 只在视频播放时启用自动滚动检测
```javascript
function onContentAreaScroll() {
  // 如果视频暂停，不改变 autoScrollEnabled
  if (isVideoPaused) return;
  
  // ... 其余逻辑
}
```

**优点：**
- 暂停期间的滚动不会影响自动滚动状态

**缺点：**
- 需要跟踪视频暂停状态

## Recommended Solution

**组合方案：Solution 1 + Solution 4**

1. 只在高亮变化时调用 `scrollIntoView()`
2. 视频暂停时不改变 `autoScrollEnabled` 状态

**实现：**
```javascript
function highlightActiveEntry(currentSeconds, forceScroll = false, isPaused = false) {
  // ... 查找 activeEntry ...
  
  const isAlreadyHighlighted = activeEntry.classList.contains("active-playback");

  if (!isAlreadyHighlighted) {
    // 更新高亮
    entries.forEach((e) => e.classList.remove("active-playback"));
    activeEntry.classList.add("active-playback");
    
    // 只在高亮变化时滚动
    if ((autoScrollEnabled || forceScroll) && !isPaused) {
      lastAutoScrollTime = Date.now();
      activeEntry.scrollIntoView({ behavior: "instant", block: "center" });
    }
  }
}

function onContentAreaScroll() {
  scheduleTranscriptViewStateSave();

  // 视频暂停时不改变自动滚动状态
  if (isVideoPaused) return;

  if (Date.now() - lastAutoScrollTime < 1000) return;

  if (autoScrollEnabled && autoScrollInterval) {
    autoScrollEnabled = false;
    document.getElementById("followPlaybackBtn").style.display = "block";
  }
}
```

## Test Cases

1. **正常播放：** 视频播放，字幕应该跟随
2. **暂停后恢复：** 暂停视频，恢复后字幕应该继续跟随
3. **手动滚动：** 播放时手动滚动，应该显示"跟随播放"按钮
4. **暂停时滚动：** 暂停时滚动，不应影响自动滚动状态
5. **Seek 操作：** 拖动进度条，字幕应该跳转
6. **长时间播放：** 播放 10+ 分钟，字幕应该持续跟随

## Implementation Status

- [x] 分析问题
- [x] 识别潜在原因
- [x] 设计解决方案
- [ ] 实现修复
- [ ] 测试验证
