# Swagger Copy to AI (Swagger 接口提取助手)

<div align="center">
  <img src="imgs/1.png" alt="Swagger Copy to AI Screenshot" width="600" style="box-shadow: 0 4px 8px rgba(0,0,0,0.1); border-radius: 8px;">
  <br><br>
  
  [English](./README.md) | [简体中文](./README_CN.md)
</div>

这是一个强大的 Chrome 浏览器扩展，专为开发者设计，用于提取和复制 Swagger/OpenAPI 规范接口。它能生成精简优化后的 JSON 格式，非常适合直接投喂给 AI 编程助手（如 ChatGPT, Claude, Copilot 等），帮助你在不浪费 Token 的情况下提供准确的 API 上下文。

## ✨ 核心功能

- **多平台支持**：完美支持标准 Swagger UI (V2, V3)、SpringDoc 以及 Knife4j 接口文档。
- **现代化双语界面**：
  - **全新 UI**：采用现代化设计，界面更加美观、精致，交互体验流畅。
  - **智能双语**：自动检测网页语言环境（中文/英文），即时切换扩展语言显示。
- **AI 专属优化**：
  - **精简输出**：仅复制核心的 `paths`、`components` 和 `definitions`。自动移除 `info`、`openapi` 版本号等冗余元数据，大幅节省 AI 上下文窗口。
  - **智能引用**：保留必要的 `$ref` 定义，确保生成的 Schema 结构完整有效。
- **智能 Popup 面板**：
  - **自动发现**：自动识别页面中的 `swagger-config`，支持多分组/多版本切换。
  - **即时搜索**：支持通过路径或描述快速筛选接口。
  - **智能排序**：优先展示 "登录 (Auth/Login)" 相关分组，其他分组按中文拼音/字母顺序排列。
  - **极速加载**：本地缓存配置信息，再次打开秒开。
- **批量操作**：
  - **分组复制**：支持一键复制整个 Controller/Tag 下的所有接口，自动合并为一个 JSON。
- **页面无缝集成**：
  - 在 Swagger UI 页面中自动注入 "Copy" 按钮（支持单个接口、整个分组、以及全量包）。
  - 深度集成 Knife4j，支持 "复制OpenAPI" 功能。

## 🚀 安装指南

1. **下载或克隆** 本项目到本地目录。
2. 打开 Chrome 浏览器（或 Edge/Brave），在地址栏输入 `chrome://extensions/` 进入扩展管理页。
3. 打开右上角的 **"开发者模式" (Developer mode)** 开关。
4. 点击左上角的 **"加载已解压的扩展程序" (Load unpacked)**。
5. 选择本项目所在的文件夹即可安装。

## 📖 使用说明

### 方法 1：使用 Popup 面板（推荐）
1. 打开任意 Swagger UI 文档页面。
2. 点击浏览器工具栏中的 **Swagger Copy to AI** 图标。
3. 如果有多个分组，使用下拉菜单进行切换。
4. 在搜索框输入关键字查找接口。
5. 点击接口旁的 **Copy** 按钮获取 AI 提示词 JSON。
6. 点击分组标题栏上的 **Copy Group** 按钮复制该组所有接口。

### 方法 2：使用页面注入按钮
扩展会自动在页面中添加便捷按钮：
- **Copy Interface**：位于每个接口的摘要旁。
- **Copy Group**：位于每个 Controller/Tag 分组的标题栏。
- **Copy Package Specs**：位于文档顶部信息区（复制完整文档）。

## 🛠 技术细节

- **Manifest V3**：基于最新的 Chrome 扩展标准构建。
- **连接增强**：内置自动注入和重试机制，即使在扩展更新或重载后未刷新页面，也能自动恢复连接，无需频繁刷新。
- **权限说明**：仅申请必要的权限 (`activeTab`, `scripting`, `clipboardWrite`)，安全无忧。

## 📄 许可证

MIT License
