console.log('Swagger Copy to AI: Content script loaded.');

// Prevent duplicate injection
if (window.hasRunSwaggerCopyToAI) {
    console.log('Swagger Copy to AI: Already loaded, skipping.');
    // We don't stop execution completely because we might want to ensure listeners are active,
    // but usually listeners persist. Let's just return to be safe against duplicate listeners.
    // However, executeScript might re-run top level code.
    // Chrome event listeners (chrome.runtime.onMessage) might be duplicated if we are not careful.
    // The best way is to check a global flag.
} else {
    window.hasRunSwaggerCopyToAI = true;
    initContentScript();
}

function initContentScript() {
    let swaggerSpec = null;

    // 1. Inject the script to access window.ui
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('injected.js');
    script.onload = function() {
        this.remove();
    };
    (document.head || document.documentElement).appendChild(script);

    // 2. Listen for the spec
    window.addEventListener('message', (event) => {
        if (event.source !== window || !event.data || event.data.type !== 'SWAGGER_COPY_DATA') {
            return;
        }
        swaggerSpec = event.data.payload;
        console.log('Swagger Copy to AI: Spec received', swaggerSpec);
        
        // Start observing the DOM to inject buttons
        startObserver();
    });

    // 3. Observer to handle dynamic rendering
    let domObserver = null;
    function startObserver() {
        // Cleanup existing observer if any
        if (domObserver) {
            domObserver.disconnect();
            domObserver = null;
        }

        // Initial render
        handleDomUpdate();

        domObserver = new MutationObserver((mutations) => {
            // Debounce or just run? Swagger UI can be chatty.
            // For now, let's just check if we need to inject buttons that aren't there.
            let shouldUpdate = false;
            for (const mutation of mutations) {
                if (mutation.addedNodes.length > 0) {
                    shouldUpdate = true;
                    break;
                }
            }
            if (shouldUpdate) {
                handleDomUpdate();
            }
        });

        const container = document.querySelector('.swagger-ui') || document.body;
        domObserver.observe(container, {
            childList: true,
            subtree: true
        });
    }

    // 4. Listen for requests from Popup
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        if (request.type === 'GET_SWAGGER_CONFIG') {
            // Return config groups found
            console.log('Swagger Copy: Received GET_SWAGGER_CONFIG request');
            discoverConfig().then(config => {
                console.log('Swagger Copy: Config discovered', config);
                sendResponse({ 
                    config: config,
                    cachedSpec: swaggerSpec,
                    lang: detectLanguage()
                });
            }).catch(err => {
                console.error('Swagger Copy: Error discovering config', err);
                sendResponse({ error: err.toString() });
            });
            return true; 
        }
        
        if (request.type === 'GET_SPEC_BY_URL') {
            console.log('Swagger Copy: Fetching spec by URL', request.url);
            fetchSpec(request.url).then(spec => {
                 sendResponse({ spec });
            }).catch(err => {
                 console.error('Swagger Copy: Error fetching spec', err);
                 sendResponse({ error: err.toString() });
            });
            return true;
        }
    });

    async function discoverConfig() {
        const origin = window.location.origin;
        console.log('Swagger Copy: Discovering config from origin', origin);
        const groups = [];
        
        // 1. Try SpringDoc /v3/api-docs/swagger-config
        try {
            const configUrl = `${origin}/v3/api-docs/swagger-config`;
            console.log('Swagger Copy: Fetching config from', configUrl);
            const resp = await fetch(configUrl);
            if (resp.ok) {
                const config = await resp.json();
                console.log('Swagger Copy: Config fetch successful', config);
                if (Array.isArray(config)) {
                    // Handle Array format (e.g. SpringDoc)
                    for (const entry of config) {
                        const url = entry.url.startsWith('http') ? entry.url : `${origin}${entry.url}`;
                        groups.push({ name: entry.name, url: url });
                    }
                } else if (config.urls) {
                    // Found groups
                    for (const entry of config.urls) {
                        // URL can be relative or absolute
                        const url = entry.url.startsWith('http') ? entry.url : `${origin}${entry.url}`;
                        groups.push({ name: entry.name, url: url });
                    }
                } else if (config.url) {
                     // Single URL config
                     const url = config.url.startsWith('http') ? config.url : `${origin}${config.url}`;
                     groups.push({ name: 'Default', url: url });
                }
            }
        } catch (e) {
            // Ignore config fetch errors
        }
        
        // 2. Fallbacks if no config found
        if (groups.length === 0) {
            const defaults = [
                '/v3/api-docs',
                '/v2/api-docs',
                '/swagger/v1/swagger.json'
            ];
            for (const path of defaults) {
                try {
                    const url = `${origin}${path}`;
                    // Head check to see if exists? Or just assume user can try.
                    // Let's verify existence to avoid broken options.
                    const r = await fetch(url, { method: 'HEAD' });
                    if (r.ok) {
                         groups.push({ name: 'Default', url: url });
                         break;
                    }
                } catch (e) {}
            }
        }

        return groups;
    }

    async function fetchSpec(url) {
        try {
            const r = await fetch(url);
            if (r.ok) {
                return await r.json();
            }
        } catch (e) {
            console.error('Fetch spec error', e);
        }
        return null;
    }

    function handleDomUpdate() {
        if (!swaggerSpec) return;
        injectPackageButton();
        injectGroupButtons();
        injectInterfaceButtons();
    }

    // --- Injection Logic ---

    // Helper: Create a Copy Button
    function createCopyButton(text, onClick, className = 'btn try-out__btn') {
        const btn = document.createElement('button');
        btn.innerText = text;
        btn.className = className; // Re-use Swagger UI style class if possible, or custom
        btn.style.cssText = 'margin-left: 10px; font-size: 12px; padding: 4px 8px; line-height: normal;';
        btn.onclick = (e) => {
            e.stopPropagation();
            e.preventDefault();
            onClick();
        };
        return btn;
    }


    function findOperationByIdentifier(identifier) {
        if (!swaggerSpec.paths) return {};
        
        for (const [path, methods] of Object.entries(swaggerSpec.paths)) {
            for (const [method, op] of Object.entries(methods)) {
                // Check operationId
                if (op.operationId === identifier) {
                    return { path, method, operation: op };
                }
                // Check summary (less reliable but possible)
                if (op.summary === identifier) {
                    return { path, method, operation: op };
                }
            }
        }
        return {};
    }

    function copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(() => {
            alert('Copied to clipboard!');
        }).catch(err => {
            console.error('Failed to copy:', err);
            alert('Failed to copy to clipboard.');
        });
    }

    // Feature 3: Copy Package
    function injectPackageButton() {
        const infoContainer = document.querySelector('.swagger-ui .info .main');
        if (infoContainer && !infoContainer.querySelector('.swagger-copy-package-btn')) {
            const btn = createCopyButton('Copy Package Specs', () => {
                // Copy the entire spec
                // We might want to filter or format it? For now, raw JSON/YAML.
                // Let's copy as JSON string.
                copyToClipboard(JSON.stringify(swaggerSpec, null, 2));
            });
            btn.classList.add('swagger-copy-package-btn');
            infoContainer.appendChild(btn);
        }
    }

    // Feature 2: Copy Group
    function injectGroupButtons() {
        // Groups are usually .opblock-tag-section
        const sections = document.querySelectorAll('.opblock-tag-section');
        sections.forEach(section => {
            const header = section.querySelector('.opblock-tag');
            if (header && !header.querySelector('.swagger-copy-group-btn')) {
                // Identify the tag
                const tagId = header.getAttribute('data-tag'); 
                // usually data-tag attribute exists or we get text
                const tagName = tagId || header.querySelector('a.nostyle span')?.innerText;
                
                if (tagName) {
                    const btn = createCopyButton('Copy Group', () => {
                        const groupSpec = getGroupSpec(tagName);
                        copyToClipboard(JSON.stringify(groupSpec, null, 2));
                    });
                    btn.classList.add('swagger-copy-group-btn');
                    // Append to header
                    header.appendChild(btn);
                }
            }
        });
    }

    // Feature 1: Copy Single Interface
    function injectInterfaceButtons() {
        // Operations are .opblock
        const operations = document.querySelectorAll('.opblock');
        operations.forEach(op => {
            const summary = op.querySelector('.opblock-summary');
            if (summary && !summary.querySelector('.swagger-copy-op-btn')) {
                // We need to find the method and path
                // Usually visible in .opblock-summary-method and .opblock-summary-path
                const methodEl = summary.querySelector('.opblock-summary-method');
                const pathEl = summary.querySelector('.opblock-summary-path');
                
                if (methodEl && pathEl) {
                    const method = methodEl.innerText.toLowerCase();
                    const path = pathEl.getAttribute('data-path') || pathEl.innerText.trim(); // data-path is reliable
                    
                    const btn = createCopyButton('Copy Interface', () => {
                        const opSpec = getOperationSpec(path, method);
                        copyToClipboard(JSON.stringify(opSpec, null, 2));
                    });
                    btn.classList.add('swagger-copy-op-btn');
                    // Append to the control area (right side usually) or next to path
                    const controlDiv = summary.querySelector('.opblock-summary-control') || summary;
                    controlDiv.appendChild(btn); 
                }
            }
        });
    }

    // --- Data Extraction Logic ---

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

    function getGroupSpec(tagName) {
        // Filter paths that have this tag
        const paths = {};
        if (swaggerSpec.paths) {
            for (const [path, methods] of Object.entries(swaggerSpec.paths)) {
                for (const [method, op] of Object.entries(methods)) {
                    if (op.tags && op.tags.includes(tagName)) {
                        if (!paths[path]) paths[path] = {};
                        paths[path][method] = op;
                    }
                }
            }
        }
        // Construct a mini spec with just these paths
        return {
            openapi: swaggerSpec.openapi || swaggerSpec.swagger,
            info: swaggerSpec.info,
            tags: swaggerSpec.tags ? swaggerSpec.tags.filter(t => t.name === tagName) : [],
            paths: paths,
            ...getCommonFields(swaggerSpec)
        };
    }

    function getOperationSpec(path, method) {
        if (swaggerSpec.paths && swaggerSpec.paths[path] && swaggerSpec.paths[path][method]) {
            const op = swaggerSpec.paths[path][method];
            return {
                openapi: swaggerSpec.openapi || swaggerSpec.swagger,
                info: swaggerSpec.info,
                paths: {
                    [path]: {
                        [method]: op
                    }
                },
                ...getCommonFields(swaggerSpec)
            };
        }
        return { error: 'Operation not found' };
    }

    function detectLanguage() {
        // 1. Check HTML lang attribute
        const htmlLang = document.documentElement.lang;
        if (htmlLang && htmlLang.toLowerCase().includes('zh')) {
            return 'zh';
        }
        
        // 2. Check for Chinese characters in body (first 1000 chars)
        const text = document.body.innerText.slice(0, 1000);
        if (/[\u4e00-\u9fa5]/.test(text)) {
            return 'zh';
        }
        
        return 'en';
    }
}
