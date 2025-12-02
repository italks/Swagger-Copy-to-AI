document.addEventListener('DOMContentLoaded', () => {
    const resultsContainer = document.getElementById('results-container');
    const statusMsg = document.getElementById('status-msg');
    const searchContainer = document.getElementById('search-container');
    const searchInput = document.getElementById('search-input');
    const specSelect = document.getElementById('spec-select');

    // Internationalization Dictionary
    const i18n = {
        zh: {
            searchPlaceholder: "搜索接口...",
            loading: "正在加载配置...",
            selectSpec: "请选择一个规范组。",
            error: "错误: ",
            noSpecs: "未找到 Swagger 规范。",
            noPaths: "规范中未找到接口路径。",
            copyGroup: "复制分组",
            copy: "复制",
            copied: "已复制!",
            groupCopied: "分组已复制!",
            connectionFailed: "连接失败，请刷新 Swagger 页面。",
            scriptInjectionFailed: "脚本注入失败: ",
            timeout: "请求超时，请检查控制台。",
            loadedCached: "已加载缓存的规范。",
            fetching: "正在获取 ",
            loaded: "已加载 ",
            failedLoad: "加载失败 ",
            waiting: "等待数据..."
        },
        en: {
            searchPlaceholder: "Search interfaces...",
            loading: "Loading Config...",
            selectSpec: "Select a spec group.",
            error: "Error: ",
            noSpecs: "No specs found.",
            noPaths: "No paths found in specs.",
            copyGroup: "Copy Group",
            copy: "Copy",
            copied: "Copied!",
            groupCopied: "Group Copied!",
            connectionFailed: "Connection failed. Please refresh the Swagger page.",
            scriptInjectionFailed: "Script injection failed: ",
            timeout: "Request timed out. Check console.",
            loadedCached: "Loaded cached spec.",
            fetching: "Fetching ",
            loaded: "Loaded ",
            failedLoad: "Failed to load ",
            waiting: "Waiting for data..."
        }
    };

    let currentLang = localStorage.getItem('swagger_copy_lang') || 'en';
    let currentSpec = null;
    let allInterfaces = [];

    // Helper to get active tab reliably
    async function getActiveTabId() {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs.length === 0) {
            throw new Error('No active tab found.');
        }
        return tabs[0].id;
    }

    async function ensureContentScript(tabId) {
        try {
            await chrome.scripting.executeScript({
                target: { tabId: tabId },
                files: ['content.js']
            });
        } catch (e) {
            console.error('Failed to inject content script:', e);
            throw e;
        }
    }

    function sendMessageWithRetry(tabId, message, callback) {
        chrome.tabs.sendMessage(tabId, message, (response) => {
            if (chrome.runtime.lastError) {
                console.log('First attempt failed, injecting script...', chrome.runtime.lastError.message);
                // Retry after injection
                ensureContentScript(tabId).then(() => {
                    // Give it a small delay to init
                    setTimeout(() => {
                        chrome.tabs.sendMessage(tabId, message, (response2) => {
                            if (chrome.runtime.lastError) {
                                console.error('Second attempt failed:', chrome.runtime.lastError);
                                callback({ error: i18n[currentLang].connectionFailed });
                            } else {
                                callback(response2);
                            }
                        });
                    }, 100);
                }).catch(err => {
                    callback({ error: i18n[currentLang].scriptInjectionFailed + err.message });
                });
            } else {
                callback(response);
            }
        });
    }

    // Initialize automatically on open
    init();

    async function init() {
        updateStaticText();
        statusMsg.textContent = i18n[currentLang].loading;
        
        // 1. Check Local Storage for cached config
        const cachedConfig = localStorage.getItem('swagger_config_cache');
        if (cachedConfig) {
            try {
                const config = JSON.parse(cachedConfig);
                populateDropdown(config);
                specSelect.classList.remove('hidden');
            } catch (e) { console.error('Cache parse error', e); }
        }

        try {
            const tabId = await getActiveTabId();

            // Timeout to prevent hanging
            const timeoutId = setTimeout(() => {
                statusMsg.textContent = i18n[currentLang].timeout;
            }, 5000);

            sendMessageWithRetry(tabId, { type: 'GET_SWAGGER_CONFIG' }, (response) => {
                clearTimeout(timeoutId);
                
                // Detect Language
                if (response && response.lang) {
                    currentLang = response.lang;
                    localStorage.setItem('swagger_copy_lang', currentLang);
                    updateStaticText();
                }

                if (response && response.error) {
                    statusMsg.textContent = i18n[currentLang].error + response.error;
                    return;
                }

                if (response && response.config && response.config.length > 0) {
                    // Cache the config
                    localStorage.setItem('swagger_config_cache', JSON.stringify(response.config));

                    // Populate dropdown
                    populateDropdown(response.config);
                    specSelect.classList.remove('hidden');
                    statusMsg.textContent = i18n[currentLang].selectSpec;
                    
                    // Auto-select first
                    specSelect.selectedIndex = 0;
                    loadSpec(specSelect.value, response.config[0].name);
                } else if (response && response.cachedSpec) {
                    // Fallback to single cached spec
                    specSelect.style.display = 'none'; 
                    renderInterfaces([{ name: 'Current', spec: response.cachedSpec }]);
                    statusMsg.textContent = i18n[currentLang].loadedCached;
                    searchContainer.classList.remove('hidden');
                } else {
                    statusMsg.textContent = i18n[currentLang].noSpecs;
                }
            });
        } catch (e) {
            statusMsg.textContent = i18n[currentLang].error + e.message;
        }
    }

    function updateStaticText() {
        const t = i18n[currentLang];
        searchInput.placeholder = t.searchPlaceholder;
        
        // Update initial empty state if it exists
        const emptyStateSpan = document.querySelector('.empty-state span');
        if (emptyStateSpan && emptyStateSpan.innerText === 'Waiting for data...') {
             emptyStateSpan.innerText = t.waiting;
        } else if (emptyStateSpan && emptyStateSpan.innerText === '等待数据...') {
             // Keep consistent if already translated or check if we need to update
             emptyStateSpan.innerText = t.waiting;
        }
    }

    specSelect.addEventListener('change', () => {
        const url = specSelect.value;
        const name = specSelect.options[specSelect.selectedIndex].text;
        loadSpec(url, name);
    });

    function populateDropdown(config) {
        specSelect.innerHTML = '';
        config.forEach(item => {
            const option = document.createElement('option');
            option.value = item.url;
            option.text = item.name;
            specSelect.appendChild(option);
        });
    }

    function loadSpec(url, name) {
        statusMsg.textContent = `${i18n[currentLang].fetching} ${name}...`;
        resultsContainer.innerHTML = ''; // Clear previous
        
        getActiveTabId().then(tabId => {
            sendMessageWithRetry(tabId, { type: 'GET_SPEC_BY_URL', url: url }, (response) => {
                 if (response && response.spec) {
                     statusMsg.textContent = `${i18n[currentLang].loaded} ${name}!`;
                     currentSpec = [{ name: name, spec: response.spec }];
                     renderInterfaces(currentSpec);
                     searchContainer.classList.remove('hidden');
                 } else {
                     statusMsg.textContent = `${i18n[currentLang].failedLoad} ${name}. ` + (response && response.error ? response.error : '');
                 }
            });
        }).catch(e => {
            statusMsg.textContent = i18n[currentLang].error + e.message;
        });
    }

    searchInput.addEventListener('input', (e) => {
        const term = e.target.value.toLowerCase();
        filterInterfaces(term);
    });

    function renderInterfaces(specs) {
        resultsContainer.innerHTML = '';
        allInterfaces = []; // Reset for search

        if (!specs || specs.length === 0) {
             resultsContainer.innerHTML = `<div class="empty-state">${i18n[currentLang].noSpecs}</div>`;
             return;
        }

        // Flatten all specs into one list of interfaces, but keep track of spec context
        const groups = {};
        const noTagKey = 'Other';

        specs.forEach(specObj => {
            const specName = specObj.name;
            const spec = specObj.spec;
            
            if (!spec.paths) return;

            for (const [path, methods] of Object.entries(spec.paths)) {
                for (const [method, op] of Object.entries(methods)) {
                    const item = {
                        path,
                        method,
                        summary: op.summary || op.operationId || '',
                        tags: op.tags || [noTagKey],
                        op: op,
                        spec: spec, // Reference to full spec for extraction
                        specName: specName
                    };

                    item.tags.forEach(tag => {
                        // Combine Spec Name + Tag to avoid collisions if same tag exists in different specs
                        const groupKey = specs.length > 1 ? `${specName} > ${tag}` : tag;
                        
                        if (!groups[groupKey]) groups[groupKey] = [];
                        groups[groupKey].push(item);
                    });
                    
                    allInterfaces.push(item);
                }
            }
        });

        if (Object.keys(groups).length === 0) {
            resultsContainer.innerHTML = `<div class="empty-state">${i18n[currentLang].noPaths}</div>`;
            return;
        }

        // Sort groups
        // Sort Priority: 
        // 1. Contains "登录" (Login) or "Auth" -> Top
        // 2. Alphabetical
        const sortedTags = Object.keys(groups).sort((a, b) => {
            const isAuthA = /登录|Auth|Login/i.test(a);
            const isAuthB = /登录|Auth|Login/i.test(b);
            
            if (isAuthA && !isAuthB) return -1;
            if (!isAuthA && isAuthB) return 1;
            
            return a.localeCompare(b, 'zh-CN'); // Support Chinese Pinyin sort
        });

        sortedTags.forEach(tag => {
            const items = groups[tag];
            const groupEl = document.createElement('div');
            groupEl.className = 'group-item';
            
            // Header
            const header = document.createElement('div');
            header.className = 'group-header';
            header.innerHTML = `
                <div class="group-name">
                    <span>${tag}</span>
                    <span class="group-count">${items.length}</span>
                </div>
                <div style="display: flex; gap: 8px; align-items: center;">
                    <button class="btn-base copy-group-btn" title="${i18n[currentLang].copyGroup}">${i18n[currentLang].copyGroup}</button>
                    <div class="toggle-icon">
                        <svg width="10" height="6" viewBox="0 0 10 6" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M1 1L5 5L9 1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </div>
                </div>
            `;
            
            // Prevent toggle when clicking copy group
            const copyGroupBtn = header.querySelector('.copy-group-btn');
            copyGroupBtn.onclick = (e) => {
                e.stopPropagation();
                copyGroup(e.target, items);
            };
            
            // Content
            const content = document.createElement('div');
            content.className = 'group-content';

            items.forEach(item => {
                const interfaceEl = document.createElement('div');
                interfaceEl.className = 'interface-item';
                interfaceEl.innerHTML = `
                    <div class="interface-info">
                        <div class="interface-path">
                            <span class="method-badge method-${item.method}">${item.method}</span>
                            ${item.path}
                        </div>
                        <div class="interface-summary">${item.summary}</div>
                    </div>
                `;

                const copyBtn = document.createElement('button');
                copyBtn.className = 'btn-base copy-btn';
                copyBtn.innerHTML = `
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right: 4px;">
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                    </svg>
                    ${i18n[currentLang].copy}
                `;
                copyBtn.onclick = (e) => copyInterface(e.target.closest('button'), item.spec, item.path, item.method);

                interfaceEl.appendChild(copyBtn);
                content.appendChild(interfaceEl);
            });

            groupEl.appendChild(header);
            groupEl.appendChild(content);
            resultsContainer.appendChild(groupEl);

            // Toggle Logic
            header.onclick = () => {
                groupEl.classList.toggle('expanded');
            };
        });
    }

    function filterInterfaces(term) {
        // Simple DOM filtering for now to keep groups intact
        const groups = document.querySelectorAll('.group-item');
        let foundAny = false;

        groups.forEach(group => {
            const items = group.querySelectorAll('.interface-item');
            let groupVisible = false;

            items.forEach(item => {
                const text = item.innerText.toLowerCase();
                if (text.includes(term)) {
                    item.style.display = 'flex';
                    groupVisible = true;
                    foundAny = true;
                } else {
                    item.style.display = 'none';
                }
            });

            if (groupVisible) {
                group.style.display = 'block';
                group.classList.add('expanded'); // Expand to show results
            } else {
                group.style.display = 'none';
            }
        });
    }

    function copyInterface(btn, fullSpec, path, method) {
        if (!fullSpec) return;
        
        const opSpec = getOperationSpec(fullSpec, path, method);
        const text = JSON.stringify(opSpec, null, 2);
        
        writeToClipboard(btn, text, i18n[currentLang].copied);
    }

    function copyGroup(btn, items) {
        if (!items || items.length === 0) return;

        // Merge all items in the group into one spec object
        const mergedSpec = {
            paths: {},
            components: {},
            definitions: {}
        };
        
        // We assume all items in a group belong to the same spec structure usually,
        // or we merge them best effort.
        const fullSpec = items[0].spec; // Use first item's spec for components reference
        
        if (fullSpec.components) mergedSpec.components = fullSpec.components;
        if (fullSpec.definitions) mergedSpec.definitions = fullSpec.definitions;

        items.forEach(item => {
            if (!mergedSpec.paths[item.path]) {
                mergedSpec.paths[item.path] = {};
            }
            mergedSpec.paths[item.path][item.method] = item.op;
        });

        const text = JSON.stringify(mergedSpec, null, 2);
        writeToClipboard(btn, text, i18n[currentLang].groupCopied);
    }

    function writeToClipboard(btn, text, successText) {
        // Use provided successText or default based on lang
        const finalSuccessText = successText || i18n[currentLang].copied;
        
        navigator.clipboard.writeText(text).then(() => {
            // Visual feedback
            const originalContent = btn.innerHTML;
            const originalColor = btn.style.color;
            const originalBorderColor = btn.style.borderColor;
            
            btn.innerText = finalSuccessText;
            btn.style.color = '#52c41a';
            btn.style.borderColor = '#52c41a';
            
            setTimeout(() => {
                btn.innerHTML = originalContent;
                btn.style.color = originalColor;
                btn.style.borderColor = originalBorderColor;
            }, 1500);
        });
    }

    // --- Helper Logic (Duplicated from content.js for independence) ---

    function getCommonFields(spec) {
        const common = {};
        const skip = ['paths', 'tags', 'info', 'openapi', 'swagger'];
        for (const key in spec) {
            if (!skip.includes(key)) {
                common[key] = spec[key];
            }
        }
        return common;
    }

    function getOperationSpec(fullSpec, path, method) {
        if (fullSpec.paths && fullSpec.paths[path] && fullSpec.paths[path][method]) {
            const op = fullSpec.paths[path][method];
            
            // Simplified output: Only include paths and components (if needed)
            // Removing info, openapi/swagger version to save space as requested
            
            const result = {
                paths: {
                    [path]: {
                        [method]: op
                    }
                }
            };

            // Include components/definitions if they exist, as they are often referenced
            if (fullSpec.components) {
                result.components = fullSpec.components;
            }
            if (fullSpec.definitions) {
                result.definitions = fullSpec.definitions;
            }

            return result;
        }
        return { error: 'Operation not found' };
    }
});
