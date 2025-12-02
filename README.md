# Swagger Copy to AI

<div align="center">
  <img src="imgs/1.png" alt="Swagger Copy to AI Screenshot" width="600" style="box-shadow: 0 4px 8px rgba(0,0,0,0.1); border-radius: 8px;">
  <br><br>
  
  [English](./README.md) | [简体中文](./README_CN.md)
</div>

A powerful Chrome extension designed to extract and copy Swagger/OpenAPI specifications in a simplified JSON format. Optimized for developers using AI coding assistants (ChatGPT, Claude, Copilot, etc.), it helps you quickly provide accurate API context to LLMs without wasting tokens on unnecessary metadata.

## ✨ Features

- **Multi-Platform Support**: Seamlessly works with standard Swagger UI (V2, V3), SpringDoc, and Knife4j.
- **Modern & Bilingual UI**:
  - **Refined Design**: A clean, modern popup interface with improved styling and interactions.
  - **Bilingual Support**: Automatically detects website language and switches between English and Chinese (`zh`/`en`).
- **Optimized for AI**:
  - **Simplified Output**: Copies only essential `paths`, `components`, and `definitions`. Removes verbose metadata like `info`, `openapi` versions, etc., to save context window tokens.
  - **Smart Reference Handling**: Preserves necessary `$ref` definitions to ensure valid schemas.
- **Smart Popup Interface**:
  - **Auto-Discovery**: Automatically detects multiple spec groups/versions defined in `swagger-config`.
  - **Instant Search**: Real-time filtering of interfaces by path or summary.
  - **Smart Sorting**: Prioritizes "Auth" and "Login" groups; sorts other groups alphabetically (supports Chinese Pinyin).
  - **Performance**: Caches configurations locally for instant popup loading.
- **Batch Operations**:
  - **Copy Group**: One-click button to merge and copy all interfaces within a specific tag/controller.
- **In-Page Integration**:
  - Injects unobtrusive "Copy" buttons directly into the Swagger UI (Operations, Groups, and Titles).
  - Supports Knife4j "Copy OpenAPI" integration.

## 🚀 Installation

1. **Clone or Download** this repository to your local machine.
2. Open Google Chrome (or Edge/Brave) and navigate to `chrome://extensions/`.
3. Enable **Developer mode** in the top right corner.
4. Click **Load unpacked**.
5. Select the directory where you saved this project.

## 📖 Usage

### Method 1: Using the Popup (Recommended)
1. Navigate to a Swagger UI documentation page.
2. Click the **Swagger Copy to AI** extension icon in your browser toolbar.
3. Use the dropdown to switch between spec groups (if multiple exist).
4. Type in the search bar to find specific APIs.
5. Click **Copy** on an interface to get the JSON prompt.
6. Click **Copy Group** in the group header to get all APIs in that section.

### Method 2: In-Page Buttons
The extension automatically injects helper buttons into the Swagger UI:
- **Copy Interface**: Found next to each API endpoint summary.
- **Copy Group**: Found in the header of each controller/tag section.
- **Copy Package Specs**: Found in the main info section (copies full spec).

## 🛠 Technical Details

- **Manifest V3**: Built with the latest Chrome Extension standards.
- **Robust Connection**: Features automatic content script injection and retry mechanisms to ensure it works even if the extension was reloaded without refreshing the page.
- **Permissions**: Minimal permissions required (`activeTab`, `scripting`, `clipboardWrite`).

## 📄 License

MIT License
